import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { buildWarpTable } from '../src/flight/warpLight.ts'

const file=new URL('../public/warp.bin',import.meta.url)
const bytes=buildWarpTable()
if(process.argv.includes('--check')){
  assert.deepEqual(new Uint8Array(readFileSync(file)),bytes)
  console.log('Warp transfer table verified.')
}else{
  writeFileSync(file,bytes)
  console.log('Wrote',bytes.byteLength,'bytes to public/warp.bin')
}
