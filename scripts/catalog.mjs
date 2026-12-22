// Run with the unmodified HYG v4.1 CSV and McConnachie January 2021 FITS files named in docs/DATA.md.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [hyg, fits] = process.argv.slice(2)
assert(hyg && fits, 'Usage: node scripts/catalog.mjs hygdata_v41.csv NearbyGalaxies_Jan2021_PUBLIC.fits')
const lines = readFileSync(hyg, 'utf8').trim().split(/\r?\n/).slice(1)
const stride = 5
const positions = Buffer.alloc(lines.length * stride * 4)
const namedStars = []
let count = 0
for (const line of lines) {
  const row = line.split(',').map(field => field.replaceAll('"', ''))
  assert.equal(row.length, 37)
  const [name, ra, dec, parsecs] = row.slice(6, 10)
  // HYG assigns 100,000 parsecs to sources without a usable distance. Sol is the coordinate origin.
  if (+parsecs <= 0 || +parsecs >= 100000) continue
  // Derive both outputs from the same angular fields. Some precomputed HYG Cartesian triples differ from the listed distances.
  const alpha = +ra * Math.PI / 12, delta = +dec * Math.PI / 180, plane = +parsecs * Math.cos(delta)
  const values = [plane * Math.cos(alpha), plane * Math.sin(alpha), +parsecs * Math.sin(delta), +row[14], row[16] === '' ? 0.65 : +row[16]]
  assert(values.every(Number.isFinite))
  for (let column = 0; column < stride; column++) positions.writeFloatLE(values[column], (count * stride + column) * 4)
  if (name) namedStars.push({ name, ra: +ra, dec: +dec, pc: +parsecs, mag: +row[13], bv: values[4], id: +row[0] })
  count++
}

// Column locations are fixed for the cited BINTABLE revision. The header assertions protect against format drift.
const file = readFileSync(fits)
const tableStart = file.indexOf("XTENSION= 'BINTABLE'")
const dataStart = Math.ceil((file.indexOf('END       ', tableStart) + 80) / 2880) * 2880
const header = file.toString('ascii', tableStart, dataStart)
assert.equal(dataStart, 20160)
assert.match(header, /NAXIS1\s*=\s*268 /)
assert.match(header, /NAXIS2\s*=\s*144 /)
assert.match(header, /TTYPE5\s*= 'dmod /)
function sexagesimal(str) {
  const [d, m, s] = str.trim().split(':').map(Number)
  return (str.trim().startsWith('-') ? -1 : 1) * (Math.abs(d) + m / 60 + s / 3600)
}
const galaxies = Array.from({ length: 144 }, (_, i) => {
  const start = dataStart + i * 268
  const name = file.toString('ascii', start, start + 16).trim()
  const ra = sexagesimal(file.toString('ascii', start + 16, start + 26))
  const dec = sexagesimal(file.toString('ascii', start + 26, start + 37))
  const dm = Number(file.readFloatBE(start + 41).toFixed(3))
  const pc = Math.round(10 ** (1 + dm / 5))
  assert(ra >= 0 && ra < 24 && Math.abs(dec) <= 90 && pc > 0 && pc < 4e6, name)
  return { name, ra: +ra.toFixed(7), dec: +dec.toFixed(7), pc, dm }
})
const save = (file, data) => writeFileSync(new URL('../' + file, import.meta.url), data)
const jsonRows = rows => '[\n' + rows.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n'
save('public/catalog/hyg.bin', positions.subarray(0, count * stride * 4))
save('src/data/stars.json', jsonRows(namedStars))
save('src/data/galaxies.json', jsonRows(galaxies))
console.log({ count, named: namedStars.length, galaxies: galaxies.length })
