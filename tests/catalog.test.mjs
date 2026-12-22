import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { EPOCH, m31, namedStars, nearby, moon, PC, solarBodies, sun } from '../src/flight/universe.ts'
import { orientation } from '../src/flight/rotation.ts'
import ephemeris from '../src/data/solar.json' with { type: 'json' }

function catalogue(file, count, stride) {
  const bytes=readFileSync(new URL('../public/catalog/'+file,import.meta.url))
  assert.equal(bytes.byteLength,count*stride*4)
  const values=new Float32Array(bytes.buffer,bytes.byteOffset,count*stride)
  assert.ok(values.every(Number.isFinite))
  return values
}

test('The HYG sky contains a matching point for every named destination in the navigation frame',()=>{
  const positions=catalogue('hyg.bin',109400,5)
  assert.equal(namedStars.length,460)
  const targets=new Map(namedStars.map(b=>[b.position.clone().sub(sun.position).divideScalar(PC).toArray().map(Math.fround).join(),b.name]))
  for(let i=0;i<positions.length;i+=5) {
    const [x,y,z]=[positions[i],positions[i+1],positions[i+2]]
    const radius=Math.hypot(x,y,z)
    assert.ok(radius>0&&radius<100000)
    targets.delete([x,y,z].join())
  }
  assert.deepEqual([...targets.values()],[])
})

test('The two galaxy layers preserve local distances and the 2MRS selection threshold',()=>{
  assert.equal(nearby.length,146)
  assert.ok(Math.abs(m31.position.distanceTo(sun.position)/PC-779000)<1e-7)
  const positions=catalogue('2mrs.bin',43332,4)
  for(let i=0;i<positions.length;i+=4)assert.ok(Math.hypot(positions[i],positions[i+1],positions[i+2])>700/70)
})

test('Planet orientation preserves the pole, near side of the Moon and common epoch',()=>{
  assert.equal(Date.parse(EPOCH),Date.parse('2026-04-12T11:10:00Z'))
  assert.ok(Math.abs(ephemeris.jd-Date.parse(EPOCH)/86400000-2440587.5)<1e-8)
  for(const body of solarBodies.slice(1)){
    const {base,pole,spin}=orientation(body)
    assert.ok(Math.abs(base.length()-1)<1e-10)
    assert.ok(new Vector3(0,1,0).applyQuaternion(base).distanceTo(pole)<1e-10)
    assert.ok(Number.isFinite(spin))
  }
  const normal=new Vector3(1,0,0).applyQuaternion(orientation(moon).base)
  assert.ok(normal.dot(moon.position.clone().normalize())<-.99)
})
