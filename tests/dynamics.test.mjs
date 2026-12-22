import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { ballisticPath, coast, density, INITIAL, MU, OMEGA, orbit } from '../src/flight/dynamics.ts'
import { Encounter, gravityOf } from '../src/flight/encounter.ts'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'
import { predict, subpoint } from '../src/flight/prediction.ts'
import { AU, bearing, C, coordinates, EARTH_R, forward, GROUP_CENTER, GROUP_RADIUS, LY, moon, PAD, route, saturn, SITE_LAT, SITE_LON, solarBodies, UP } from '../src/flight/universe.ts'

const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,'Expected '+b+' ± '+eps+', got '+a)
const run=(f,predicate,maxTime=240,axes=neutral())=>{
  for(let i=0;i<Math.ceil(maxTime/STEP);i++) {
    if(predicate(f))return
    f.step(STEP,axes)
  }
  assert.fail('Timed out at '+f.time+' in '+f.phase+' '+f.target.target.name+' '+f.reason)
}
const advance=(f,seconds,axes=neutral())=>{
  for(let i=0;i<Math.round(seconds/STEP);i++)f.step(STEP,axes)
}

test('ICRF directions, site rotation, units and navigation ranges are consistent',()=>{
  const site=subpoint(PAD,0)
  close(site.lat,SITE_LAT);close(site.lon,SITE_LON)
  close(subpoint(PAD,100).lon,SITE_LON-OMEGA*100*180/Math.PI)
  for(const h of [0,17,119,239,331])for(const p of [-88,-12,0,34,88]){
    const angles=bearing(forward(h,p))
    close(angles.heading,h);close(angles.pitch,p)
  }
  assert.equal(coordinates(new Vector3(0,1,0)).ra,'06h 00m 00s')
  assert.ok(moon.position.length()>370000&&moon.position.length()<405000)
  close(saturn.position.length()/AU,10.45,.02)
  close(route[2].target.position.length()/LY,10.33,.025)
  close(route[3].target.position.length()/LY,2.5408e6,1000)
  assert.ok(route[4].fix.distanceTo(GROUP_CENTER)>GROUP_RADIUS)
})
test('Atmosphere decreases with height and the pad rotates with Earth',()=>{
  close(density(0),1.225)
  for(let i=1;i<800;i++)assert.ok(density(i)<density(i-1))
  const f=new Mission()
  close(f.rocket.mass,INITIAL)
  close(f.rocket.v.dot(UP),0)
  close(f.rocket.v.length(),OMEGA*Math.hypot(PAD.x,PAD.y))
  assert.equal(f.speed,0)
})
test('Forecast starts at the measured launch point without advancing the flight',()=>{
  const f=new Mission(),before=f.position.clone(),vel=f.rocket.v.clone()
  const curve=predict(f)
  assert.ok(curve.length>80)
  close(curve[0].lat,SITE_LAT);close(curve[0].lon,SITE_LON)
  close(f.position.distanceTo(before),0);close(f.rocket.v.distanceTo(vel),0)
  assert.equal(f.rocket.age,0)
  f.launch()
  run(f,f=>f.met>=100)
  const actual=subpoint(f.position,f.met)
  close(actual.lat,curve[20].lat,.05);close(actual.lon,curve[20].lon,.05)
  const coupled=predict(f);f.setAssist(false);f.pitch+=18
  const deflected=predict(f)
  assert.ok(Math.abs(coupled[12].lon-deflected[12].lon)>.005)
})
test('Countdown is cancellable and thrust below the launch threshold is inhibited',()=>{
  const f=new Mission()
  f.throttle=.37;f.launch()
  assert.equal(f.phase,'pad')
  f.throttle=1;f.launch();advance(f,3.5)
  assert.equal(f.phase,'countdown');assert.ok(f.thrust>0)
  f.launch()
  assert.equal(f.phase,'pad');assert.equal(f.thrust,0)
  f.launch();advance(f,5)
  assert.equal(f.phase,'ascent');close(f.met,0)
  assert.ok(f.rocket.attached)
  f.separate();assert.ok(f.rocket.attached)
  f.launch()
  run(f,f=>f.phase==='lost',15)
  assert.match(f.reason,/impact/i)
})
test('Staging and closed loop guidance deliver a bound parking orbit with real coast velocity',()=>{
  const events=[],f=new Mission((cue,msg)=>events.push(msg))
  f.launch()
  run(f,f=>f.phase==='hold')
  assert.ok(events.includes('Max Q passed'));assert.ok(events.includes('Booster separation'))
  assert.ok(f.maxQ>25&&f.maxQ<39);assert.ok(f.peakLoad<4.1)
  assert.equal(f.booster,false);assert.equal(f.rocket.firstFuel,0);assert.ok(f.rocket.mainFuel>0)
  const o=orbit(f.position,f.rocket.v)
  close(o.periapsis,195,2);close(o.apoapsis,215,4)
  assert.ok(o.period>5200&&o.period<5400)
  const r=f.position.clone(), v=f.rocket.v.clone()
  advance(f,1)
  assert.ok(f.position.distanceTo(r)>7.5)
  close(orbit(f.position,f.rocket.v).energy,o.energy,1e-8)
  const coastPoints=ballisticPath(r,v)
  assert.equal(coastPoints.length,145)
  close(coastPoints[0].distanceTo(coastPoints.at(-1)),0)
  const initial=r.clone()
  for(let i=0;i<18000;i++)coast(r,v,o.period/18000)
  close(r.distanceTo(initial),0,.01)
  close(orbit(r,v).energy,o.energy,1e-8)
})
test('Analytic circular orbit and escape state use the same gravitational parameter',()=>{
  const radius=EARTH_R+200,r=new Vector3(radius,0,0),v=new Vector3(0,Math.sqrt(MU/radius),0)
  close(orbit(r,v).apoapsis,200);close(orbit(r,v).periapsis,200)
  assert.equal(orbit(r,v.multiplyScalar(1.42)).apoapsis,Infinity)
})
test('Changing simulation rate does not change the integrated launch within step tolerance',()=>{
  const a=new Mission(),b=new Mission()
  b.autoTime=false
  for(const f of [a,b]){f.launch();run(f,f=>f.phase==='hold',510)}
  assert.ok(b.time>a.time*5)
  close(a.altitude,b.altitude,.08)
  close(a.rocket.v.length(),b.rocket.v.length(),.004)
})
test('Hyperbolic passages preserve entry position, specific energy and angular momentum',()=>{
  for(const leg of route.slice(0,3)){
    const body=leg.target,mu=gravityOf(body),rp=leg.fix.distanceTo(body.position)
    const entry=leg.fix.clone().addScaledVector(body.position.clone().normalize(),-rp*2.6)
    const arc=new Encounter(body,entry,leg.fix)
    const p=arc.state(0)
    close(p.offset.clone().add(body.position).distanceTo(entry),0,.03)
    const energy=.5*p.v.lengthSq()-mu/p.offset.length(),moment=p.offset.clone().cross(p.v).length()
    assert.ok(energy>0)
    for(let i=0;i<=100;i++){
      const {offset,v}=arc.state(arc.duration*i/100)
      close((.5*v.lengthSq()-mu/offset.length())/energy,1)
      close(offset.clone().cross(v).length()/moment,1)
      assert.ok(offset.length()>body.radius)
    }
    close(arc.state(arc.closestTime).offset.length(),rp,.001)
  }
})
test('Armed flight visits each target, coasts through gravity assists and crosses the Local Group limit',()=>{
  const seen=new Set(),f=new Mission()
  f.launch();f.drive()
  run(f,state=>{
    if(state.navigating)assert.ok(state.altitude>=99)
    if(state.phase==='pass'){
      seen.add(state.target.target.name)
      if(state.encounter)assert.ok(state.position.distanceTo(state.focus.position)>state.focus.radius)
    }
    return state.phase==='complete'
  })
  assert.deepEqual([...seen],route.slice(0,4).map(l=>l.target.name))
  assert.ok(f.peakSpeed>C);assert.ok(f.position.distanceTo(GROUP_CENTER)>=GROUP_RADIUS)
  assert.equal(f.trail.length,f.trailTimes.length)
  assert.ok(f.trailTimes.every((s,i,t)=>!i||s>=t[i-1]))
  assert.ok(f.position.distanceTo(f.trail.at(-1))<.1)
  f.reset();assert.equal(f.phase,'pad');assert.equal(f.trail.length,0);close(f.position.distanceTo(PAD),0)
})
test('Stopping a transfer retains inertial velocity, changing destination and resuming are continuous',()=>{
  const f=new Mission()
  f.launch();f.drive()
  run(f,f=>f.phase==='cruise'&&f.altitude>15000)
  const r=f.position.clone(),v=f.rocket.v.clone()
  f.drive()
  assert.equal(f.phase,'hold')
  close(f.position.distanceTo(r),0);close(f.speed,v.length())
  advance(f,1)
  assert.ok(f.position.distanceTo(r)>1)
  f.selectLeg(1);assert.equal(f.target.target,saturn)
  f.drive();run(f,f=>f.phase==='pass')
  const prev=f.position.clone()
  f.drive();advance(f,1)
  assert.equal(f.phase,'hold');assert.equal(f.focus,saturn)
  assert.ok(f.position.distanceTo(prev)>1)
})
test('The direct catalogue accepts Mars and arrives at a safe altitude without auto-advancing the flight plan',()=>{
  const f=new Mission(),mars=solarBodies.find(b=>b.name==='Mars')
  f.selectBody(mars);f.drive();f.launch()
  run(f,f=>f.phase==='pass')
  assert.equal(f.target.target,mars)
  run(f,f=>f.phase==='hold')
  assert.equal(f.focus,mars)
  assert.ok(f.position.distanceTo(mars.position)>mars.radius)
})
test('Manual stick input uncouples guidance. Excessive course deviation cuts the field.',()=>{
  const f=new Mission();f.launch();f.drive()
  run(f,f=>f.phase==='cruise')
  advance(f,1.5,{...neutral(),yaw:1})
  assert.equal(f.assisted,false);assert.equal(f.phase,'hold');assert.equal(f.armed,false)
})

test('A masked departure remains armed until orbital motion exposes the destination, with a cancellable wait',()=>{
  const jupiter=solarBodies.find(b=>b.name==='Jupiter'),f=new Mission()
  f.selectBody(jupiter);f.drive();f.launch()
  run(f,f=>f.phase==='hold')
  assert.ok(f.waiting&&f.masked&&f.armed)
  assert.equal(f.clockRate,120)
  const initial=f.position.clone(),o=orbit(f.position,f.rocket.v)
  assert.ok(o.periapsis>100)
  f.drive();assert.equal(f.armed,false);assert.equal(f.clockRate,1)
  advance(f,2)
  assert.ok(f.position.distanceTo(initial)<16)
  f.drive();assert.ok(f.waiting)
  f.autoTime=false;assert.equal(f.clockRate,1)
  f.autoTime=true
  run(f,f=>f.phase==='align',30)
  assert.equal(f.masked,false)
  close(orbit(f.position,f.rocket.v).energy,o.energy,1e-6)
  run(f,f=>f.phase==='pass')
  assert.equal(f.focus,jupiter)
})

test('Flight controls, osculating elements and map agree on body-centred positions at each encounter',()=>{
  const f=new Mission();f.drive();f.launch()
  for(const leg of route.slice(0,3)){
    run(f,f=>f.phase==='cruise')
    assert.ok(!f.localOrbit&&f.fieldTransit)
    advance(f,1)
    close(f.flightVelocity.length()/f.speed,1)
    assert.ok(f.flightVelocity.clone().normalize().dot(f.aim.normalize())>.999)
    run(f,f=>f.phase==='pass')
    assert.ok(f.localOrbit&&!f.fieldTransit&&f.focus===leg.target)
    advance(f,3)
    const o=orbit(f.relativePosition,f.flightVelocity,f.focus)
    close(o.eccentricity,f.encounter.eccentricity,.000002)
    close(o.periapsis,f.encounter.periapsis-f.focus.radius,.1)
    assert.equal(o.apoapsis,Infinity)
    const path=ballisticPath(f.relativePosition,f.flightVelocity,256,f.focus)
    close(path[0].distanceTo(f.relativePosition),0,.00001)
    assert.ok(path.every(p=>p.length()>f.focus.radius))
    run(f,f=>f.phase==='align')
  }
})

test('An armed ground-track forecast ends at the transfer window and respects a masked target',()=>{
  const f=new Mission(),full=predict(f)
  f.drive()
  const visible=predict(f)
  assert.ok(visible.length>20&&visible.length<full.length)
  f.selectBody(solarBodies.find(b=>b.name==='Jupiter'))
  const hidden=predict(f)
  assert.ok(hidden.length>visible.length)
  f.drive()
  assert.equal(predict(f).length,full.length)
})
