// Convert HEASARC's binary VOTable into a compact secondary sky layer. No angular positions are synthesized.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const xml = readFileSync(process.argv[2], 'utf8')
assert(xml.includes('SELECT ra,dec,radial_velocity,ks_mag_0 FROM twomassrsc WHERE radial_velocity&gt;700'))
const table = Buffer.from(xml.split('<STREAM encoding="base64">')[1].split('</STREAM>')[0], 'base64')
const count = table.length / 28
assert(Number.isInteger(count) && count > 40000 && !xml.includes('OVERFLOW'))
const result = Buffer.alloc(count * 16)
for (let i = 0; i < count; i++) {
  const row = i * 28
  const ra = table.readDoubleBE(row) * Math.PI / 180
  const dec = table.readDoubleBE(row + 8) * Math.PI / 180
  const mpc = table.readInt32BE(row + 16) / 70
  const ks = table.readDoubleBE(row + 20)
  assert(Number.isFinite(ks) && Math.abs(dec) <= Math.PI / 2 && mpc > 10)
  const point = [Math.cos(ra) * Math.cos(dec) * mpc, Math.sin(ra) * Math.cos(dec) * mpc, Math.sin(dec) * mpc, ks]
  point.forEach((value, column) => result.writeFloatLE(value, i * 16 + column * 4))
}
writeFileSync(new URL('../public/catalog/2mrs.bin', import.meta.url), result)
console.log(count, '2MRS sources')
