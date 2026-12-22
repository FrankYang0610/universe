// Capture one geocentric ICRF snapshot, in kilometres and kilometres per second, for repeatable flights.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const epoch = '2026-04-12T11:10:00Z'
const jd = Date.parse(epoch) / 86400000 + 2440587.5
const targets = { Sun: 10, Moon: 301, Mercury: 199, Venus: 299, Mars: 499, Jupiter: 599, Saturn: 699, Uranus: 799, Neptune: 899, Pluto: 999 }
const vectors = {}
for (const [name, id] of Object.entries(targets)) {
  const params = new URLSearchParams({ format: 'text', COMMAND: id, OBJ_DATA: 'NO', EPHEM_TYPE: 'VECTORS', CENTER: '500@399', REF_PLANE: 'FRAME', REF_SYSTEM: 'ICRF', OUT_UNITS: 'KM-S', VEC_CORR: 'NONE', VEC_TABLE: 2, CSV_FORMAT: 'YES', TIME_TYPE: 'UT', TLIST: jd })
  const text = execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--retry', '3', '--max-time', '45', 'https://ssd.jpl.nasa.gov/api/horizons.api?' + params], { encoding: 'utf8' })
  const line = text.split('$$SOE')[1]?.split('$$EOE')[0].trim().split(',')
  if (!line || Math.abs(Number(line[0]) - jd) > 1e-7 || !text.includes(name + ' (' + id + ')') || !text.includes('ICRF') || !text.includes('KM-S')) throw Error('Unexpected Horizons response for ' + name + '\n' + text.slice(0, 1200))
  const xyz = line.slice(2, 8).map(Number)
  if (xyz.length !== 6 || !xyz.every(Number.isFinite)) throw Error('Invalid state for ' + name)
  vectors[name] = { id, km: xyz.slice(0, 3), kmPerSec: xyz.slice(3), source: text.match(/Target body name:.+?source:\s*([^}]+)/)?.[1] }
  console.log(name, Math.hypot(...vectors[name].km).toFixed(1), 'km')
  await wait(250)
}
writeFileSync(new URL('../src/data/solar.json', import.meta.url), JSON.stringify({ epoch, jd, vectors }, null, 2) + '\n')
