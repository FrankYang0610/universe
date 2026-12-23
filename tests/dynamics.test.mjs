import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { density, INITIAL } from '../src/flight/booster.ts'
import { EARTH_GM as MU, gravityOf, OMEGA, propagate } from '../src/flight/spacetime.ts'
import { Encounter, elements, invariants, orbitPath } from '../src/flight/geodesic.ts'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'
import { predict, subpoint } from '../src/flight/prediction.ts'
import { AU, bearing, C, coordinates, earth, EARTH_R, forward, GROUP_CENTER, GROUP_RADIUS, LY, moon, PAD, route, saturn, SITE_LAT, SITE_LON, solarBodies, UP } from '../src/flight/universe.ts'

const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,'Expected '+b+' ± '+eps+', got '+a)
const run=(f,predicate,maxTime=310,axes=neutral())=>{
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
  close(route[3].target.position.length()/LY,26673,30)
  close(route[4].target.position.length()/LY,2.5408e6,1000)
  close(route[5].fix.distanceTo(GROUP_CENTER)/GROUP_RADIUS,1,1e-15)
})
test('Atmosphere decreases with height and the pad rotates with Earth',()=>{
  close(density(0),1.225)
  for(let i=1;i<800;i++)assert.ok(density(i)<density(i-1))
  const f=new Mission()
  close(f.rocket.mass,INITIAL)
  close(f.motion.velocity.dot(UP),0)
  close(f.motion.velocity.length(),OMEGA*Math.hypot(PAD.x,PAD.y))
  assert.equal(f.speed,0)
})
test('Forecast starts at the measured launch point without advancing the flight',()=>{
  const f=new Mission(),before=f.position.clone(),vel=f.motion.velocity.clone()
  const curve=predict(f)
  assert.ok(curve.length>80)
  close(curve[0].lat,SITE_LAT);close(curve[0].lon,SITE_LON)
  close(f.position.distanceTo(before),0);close(f.motion.velocity.distanceTo(vel),0)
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
  const o=elements(f.motion,earth)
  close(o.periapsis,195,2);close(o.apoapsis,215,4)
  assert.ok(o.period>5200&&o.period<5400)
  const initialState=f.motion.clone(),r=initialState.x
  advance(f,1)
  assert.ok(f.position.distanceTo(r)>7.5)
  close(elements(f.motion,earth).excess,o.excess,1e-8)
  const coastPoints=orbitPath(initialState,earth)
  assert.equal(coastPoints.length,145)
  const precession=o.curve.angle(0,2*Math.PI)-2*Math.PI
  close(coastPoints[0].distanceTo(coastPoints.at(-1)),precession*r.length(),1e-8)
  const initial=r.clone()
  for(let i=0;i<18000;i++)propagate(initialState,o.period/18000,MU)
  close(r.distanceTo(initial),r.length()*precession,1e-7)
  close(elements(initialState,earth).excess,o.excess,1e-8)
})
test('Analytic circular orbit and escape state use the same gravitational parameter',()=>{
  const radius=EARTH_R+200,x=new Vector3(radius,0,0),w=new Vector3(0,Math.sqrt(MU/(radius-3*MU/C**2)),0)
  close(elements({x,w},earth).apoapsis,200);close(elements({x,w},earth).periapsis,200)
  assert.equal(elements({x,w:w.multiplyScalar(1.42)},earth).apoapsis,Infinity)
})
test('Changing simulation rate does not change the integrated launch within step tolerance',()=>{
  const a=new Mission(),b=new Mission()
  b.autoTime=false
  for(const f of [a,b]){f.launch();run(f,f=>f.phase==='hold',510)}
  assert.ok(b.time>a.time*5)
  close(a.altitude,b.altitude,.08)
  close(a.motion.velocity.length(),b.motion.velocity.length(),.004)
})
test('Relativistic passages preserve entry, Killing energy and angular momentum in the weak and strong fields',()=>{
  for(const leg of route.slice(0,4)){
    const body=leg.target,mu=gravityOf(body),aim=leg.fix.clone().sub(body.position),rp=aim.length()
    const arc=new Encounter(body,body.position,aim)
    const p=arc.state(0)
    close(p.x.length()/rp,2.8,1e-12)
    assert.ok(p.x.dot(p.w)<0)
    close(arc.side.dot(arc.incoming),0,1e-12)
    const {excess,h}=invariants(p,mu)
    assert.ok(excess>0)
    for(let i=0;i<=100;i++){
      const state=arc.state(arc.duration*i/100)
      const inv=invariants(state,mu)
      close(inv.excess/excess,1,1e-12)
      close(inv.h.length()/h.length(),1,1e-12)
      assert.ok(state.x.length()>body.radius)
    }
    close(arc.state(arc.closestTime).x.length(),rp,.001)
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
  assert.deepEqual([...seen],route.slice(0,5).map(l=>l.target.name))
  assert.ok(f.peakSpeed>C);close(f.position.distanceTo(GROUP_CENTER)/GROUP_RADIUS,1,1e-15)
  close(f.position.distanceTo(route[5].fix),0)
  assert.equal(f.trail.length,f.trailTimes.length)
  assert.ok(f.trailTimes.every((s,i,t)=>!i||s>=t[i-1]))
  assert.ok(f.position.distanceTo(f.trail.at(-1))<.1)
  f.reset();assert.equal(f.phase,'pad');assert.equal(f.trail.length,0);close(f.position.distanceTo(PAD),0)
})
test('Warp cut ramps down the shift and a later geodesic cutoff preserves local momentum',()=>{
  const f=new Mission()
  f.launch();f.drive()
  run(f,f=>f.phase==='cruise'&&f.altitude>15000)
  const r=f.position.clone(),shift=f.warp.shift.clone()
  f.drive()
  assert.equal(f.phase,'release')
  close(f.position.distanceTo(r),0);close(f.speed,shift.length())
  run(f,f=>f.phase==='hold')
  close(f.position.sub(r).distanceTo(shift.multiplyScalar(.625)),0,1e-7)
  const before=f.position
  advance(f,1)
  assert.ok(f.position.distanceTo(before)>0&&f.position.distanceTo(before)<.001)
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
  assert.equal(f.assisted,false);assert.equal(f.phase,'release');assert.equal(f.armed,false)
  run(f,f=>f.phase==='hold',2)
})

test('A masked departure remains armed until orbital motion exposes the destination, with a cancellable wait',()=>{
  const jupiter=solarBodies.find(b=>b.name==='Jupiter'),f=new Mission()
  f.selectBody(jupiter);f.drive();f.launch()
  run(f,f=>f.phase==='hold')
  assert.ok(f.waiting&&f.masked&&f.armed)
  assert.equal(f.clockRate,120)
  const initial=f.position.clone(),o=elements(f.motion,earth)
  assert.ok(o.periapsis>100)
  f.drive();assert.equal(f.armed,false);assert.equal(f.clockRate,1)
  advance(f,2)
  assert.ok(f.position.distanceTo(initial)<16)
  f.drive();assert.ok(f.waiting)
  f.autoTime=false;assert.equal(f.clockRate,1)
  f.autoTime=true
  run(f,f=>f.phase==='align',30)
  assert.equal(f.masked,false)
  close(elements(f.motion,earth).excess,o.excess,1e-6)
  run(f,f=>f.phase==='pass')
  assert.equal(f.focus,jupiter)
})

test('Flight controls, osculating elements and map agree on body-centred positions at each encounter',()=>{
  const f=new Mission();f.drive();f.launch()
  for(const leg of route.slice(0,4)){
    run(f,f=>f.phase==='cruise')
    assert.ok(!f.localOrbit&&f.track)
    run(f,f=>f.driveProgress>.2)
    close(f.flightVelocity.length()/f.speed,1)
    assert.ok(f.flightVelocity.clone().normalize().dot(f.aim.normalize())>.999)
    run(f,f=>f.phase==='pass')
    assert.ok(f.localOrbit&&!f.track&&f.focus===leg.target)
    advance(f,3)
    const o=elements(f.motion,f.focus)
    close(o.curve.e,f.encounter.orbit.e,1e-10)
    close(o.periapsis,f.encounter.periapsis-f.focus.radius,.1)
    assert.equal(o.apoapsis,Infinity)
    const path=orbitPath(f.motion,f.focus,256)
    close(path[0].distanceTo(f.motion.x),0,.00001)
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
