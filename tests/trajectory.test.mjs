import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { C, GROUP_CENTER, GROUP_RADIUS, LY, RAD, forward, moon, route, saturn, sgrA } from '../src/flight/universe.ts'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'
import { C2, gravityOf, observer, propagate, Worldline } from '../src/flight/spacetime.ts'
import { Encounter, elements, invariants } from '../src/flight/geodesic.ts'
import { TORCH_G, TorchPlan, velocity, momentum } from '../src/flight/burn.ts'
import { Playback } from '../src/flight/playback.ts'
import { Endpoint, Track } from '../src/flight/trajectory.ts'
import { WarpDrive, LINEAR_SHARE } from '../src/flight/transit.ts'
import { observedSource, unpackWarpTable } from '../src/flight/warpLight.ts'

const bytes=readFileSync(new URL('../public/warp.bin',import.meta.url))
const rays=unpackWarpTable(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const close=(actual,expected,tol=1e-10)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} differs from ${expected} by more than ${tol}`)
const axes=neutral()
function until(f,condition,budget=350){
  for(let i=0;i<budget/STEP;i++){
    if(condition(f))return
    assert.ok(!f.ended,`Flight ended at ${f.time} s in ${f.phase} ${f.reason}`)
    f.step(STEP,axes)
  }
  assert.fail(`Timed out in ${f.phase} at ${f.target.target.name}`)
}
function launch(leg=0,capture=false,drive='auto'){
  const f=new Mission(undefined,rays)
  f.selectLeg(leg)
  if(capture)f.setArrival(true)
  f.selectDrive(drive)
  f.drive()
  f.launch()
  return f
}

test('The incoming asymptote, B-vector and conserved momentum specify the same scattering plane',()=>{
  for(const leg of route.slice(0,4)){
    const {target:body}=leg,mu=gravityOf(body)
    const arc=new Encounter(body,body.position,leg.fix.clone().sub(body.position))
    const {excess,h}=invariants(arc.state(0),mu)
    const b=arc.side.clone().multiplyScalar(arc.impact)
    close(b.dot(arc.incoming)/b.length(),0)
    close(b.cross(arc.incoming).multiplyScalar(Math.sqrt(excess)).distanceTo(h)/h.length(),0)
    close(arc.vInfinity,Math.sqrt(excess)/Math.sqrt(1+excess/C2),1e-8)
    if(body===moon){
      close(arc.turn,2*Math.asin(1/arc.orbit.e),2e-9)
      close(arc.impact/arc.periapsis,Math.sqrt((arc.orbit.e+1)/(arc.orbit.e-1)),1e-9)
    }
    if(body===sgrA)assert.ok(arc.turn>2*Math.asin(1/arc.orbit.e)+.2)
  }
})

test('Bound motion conserves energy across multiple radial periods including relativistic apsidal advance',()=>{
  for(const leg of route.slice(0,4)){
    const body=leg.target,arc=new Track(new Worldline(),leg,true,1.25).encounter
    const initial=arc.state(0),mu=gravityOf(body),{h,excess}=invariants(initial,mu)
    assert.ok(arc.bound&&excess<0)
    close(initial.x.length()/arc.periapsis,2)
    close(initial.w.clone().normalize().dot(arc.incoming),1)
    close(arc.state(arc.closestTime).x.length()/arc.periapsis,1)
    close(arc.state(arc.duration).phi-initial.phi,arc.advance)
    const first=arc.state(arc.duration)
    close(first.grav*3,arc.state(3*arc.duration).grav,1e-8)
    close(first.kinetic*3,arc.state(3*arc.duration).kinetic,1e-8)
    for(let i=0;i<=180;i++){
      const s=arc.state(arc.duration*i/60),inv=invariants(s,mu)
      close(inv.h.distanceTo(h)/h.length(),0)
      close(inv.excess/excess,1)
      assert.ok(s.x.length()>=arc.periapsis*(1-1e-12)&&s.x.length()<=arc.apoapsis*(1+1e-12))
    }
    if(body===sgrA){
      // The nonlinear correction exceeds the first post-Newtonian apsidal advance.
      assert.ok(arc.advance>6*Math.PI*arc.orbit.m/arc.orbit.P)
      const state=arc.state(0)
      for(let i=0;i<4096;i++)propagate(state,arc.duration/4096,mu)
      close(state.x.angleTo(initial.x),arc.advance,1e-10)
      close(state.x.distanceTo(first.x)/arc.apoapsis,0,1e-10)
      close(state.w.distanceTo(first.w)/first.w.length(),0,1e-10)
    }
  }
})

test('The endpoint polynomials match position, velocity and Schwarzschild acceleration on both sides',()=>{
  const track=new Track(new Worldline(),route[3])
  for(const point of [track.start,track.end]){
    const dt=.001,h=1.6
    for(const sign of [-1,1]){
      const before=point.drift(0,h),during=point.drift(.5*sign,h),after=point.drift(2*sign,h)
      close(before.offset.length(),0)
      close(before.velocity.distanceTo(point.v),0)
      close(before.field,1)
      close(after.field,0)
      close(after.velocity.length(),0)
      const derivative=point.drift(.5*sign+dt,h).offset.sub(point.drift(.5*sign-dt,h).offset).divideScalar(2*dt)
      close(derivative.distanceTo(during.velocity)/point.v.length(),0,1e-6)
    }
  }
  const initial=track.encounter.state(0),mu=gravityOf(sgrA),boundary=new Endpoint(sgrA,initial)
  propagate(initial,.01,mu)
  const next=initial.w.clone().multiplyScalar(observer(initial.x,initial.w,mu).rate)
  close(next.sub(boundary.v).divideScalar(.01).distanceTo(boundary.a)/boundary.a.length(),0,1e-5)
})

test('The warp profile stays monotone, speed bounded, and the integrated field arrives with the planned velocity',()=>{
  for(const leg of route){
    const motion=new Worldline(),track=new Track(motion,leg),drive=new WarpDrive(track,leg)
    const peakLimit=2.1875*drive.length/(LINEAR_SHARE*drive.seconds)
    let last=0,max=0,width=0
    for(let i=0;i<=500;i++){
      const sample=drive.sample(i*drive.seconds/500)
      assert.ok(sample.traveled>=last-drive.length*1e-14)
      assert.ok(sample.speed<=peakLimit)
      close((sample.traveled+sample.left)/drive.length,1,2e-13)
      last=sample.traveled
      max=Math.max(max,sample.speed)
      if(sample.speed>drive.length/drive.seconds)width++
    }
    assert.ok(width>90&&max>drive.length/drive.seconds)
    const dt=.005
    drive.update(motion,dt,1,0,null)
    close(motion.coordinateVelocity.clone().add(drive.shift).distanceTo(track.start.v),0,.002)
    drive.update(motion,drive.seconds-2*dt,1,0,null)
    const before=motion.coordinateVelocity.clone().add(drive.shift)
    assert.ok(drive.update(motion,dt,1,0,null).finished)
    close(drive.shift.length(),0)
    close(motion.coordinateVelocity.distanceTo(track.end.v),0,1e-8)
    close(motion.x.distanceTo(track.end.x),0)
    close(before.distanceTo(track.end.v),0,Math.max(.002,.00001*track.end.v.length()))
  }
})

test('Independent quadrature verifies the vector 1 g solver for sideways departure and moving arrival',()=>{
  const start=momentum(new Vector3(8,17,-4)),end=momentum(new Vector3(-64,278,99))
  for(const length of [10.33*LY,60*LY]){
    const d=new Vector3(2,-3,7).setLength(length),plan=new TorchPlan(d,start,end,.82)
    assert.ok(plan.valid)
    close(plan.residual/length,0,1e-13)
    close(plan.sample(0).q.distanceTo(start),0)
    close(plan.sample(plan.duration).q.distanceTo(end),0)
    const sum=new Vector3()
    for(const [begin,dt,g] of [[0,plan.burnTime,.82],[plan.burnTime,plan.coastTime,0],[plan.burnTime+plan.coastTime,plan.brakeTime,1]]){
      if(!dt)continue
      const n=2048
      for(let i=0;i<=n;++i){
        const sample=plan.sample(Math.min(plan.duration,begin+dt*i/n))
        sum.addScaledVector(velocity(sample.q),(i===0||i===n?1:i%2?4:2)*dt/(3*n))
      }
      const t=begin+dt*.5,h=dt*.01,q=plan.sample(t).q
      const derivative=plan.sample(t+h).q.sub(plan.sample(t-h).q).divideScalar(2*h)
      close(Math.hypot(derivative.length(),q.cross(derivative).length()/C)/TORCH_G,g,1e-10)
    }
    close(sum.distanceTo(d)/length,0,2e-11)
  }
})

test('Automatic playback preserves the incoming rate on throttle changes and reaches 1× at handoff',()=>{
  for(const [duration,budget,mode,initial] of [[20000,16,'pass',1],[3.1e8,30,'transfer',1],[2e14,18,'transfer',1],[6e7,10,'transfer',9e6]]){
    const clock=new Playback(duration,budget,mode,initial)
    close(clock.rate,initial)
    let elapsed=0,left=duration
    for(let i=0;i<budget*120;i++){
      const dt=clock.step(STEP,elapsed,left,true)
      assert.ok(dt>0&&dt<=left&&clock.rate>=1)
      elapsed+=dt
      left-=dt
      if(i===0&&initial===1)assert.ok(dt<STEP*1.01)
    }
    close(left,0)
    close(elapsed/duration,1,1e-12)
    close(clock.rate,1,1e-9)
  }
})

test('A full route carries velocity through every handoff and slows before reaching the outer limit',()=>{
  const f=launch()
  let passes=0,departures=0,previous=0
  until(f,f=>{
    if(!f.track)return false
    if(f.warp?.time===0||f.torch?.time===0){
      close(f.coordinateVelocity.distanceTo(f.track.start.v),0,1e-7)
      departures++
    }
    if(f.timeToApproach<=STEP*1.001){
      const end=f.track.end,before=f.coordinateVelocity
      previous=f.speed
      f.step(STEP,axes)
      assert.ok(!f.track)
      close(f.coordinateVelocity.distanceTo(end.v),0,1e-7)
      close(f.motion.x.distanceTo(end.x),0,.001)
      close(before.distanceTo(end.v),0,Math.max(.002,1e-5*end.v.length()))
      close(f.clockRate,1)
      if(f.phase==='pass'){
        assert.ok(f.speed>1)
        passes++
      }
    }
    return f.ended
  })
  assert.equal(passes,5)
  assert.equal(departures,6)
  assert.ok(previous<.001)
  close(f.position.distanceTo(GROUP_CENTER)/GROUP_RADIUS,1,1e-14)
})

test('Orbit selection changes the approach, stays captured across apsides, and releases to a continuous coast',()=>{
  const f=launch(0,true)
  f.setArrival(true,1.5)
  const preview=f.previewTrack()
  until(f,f=>f.approach)
  const points=f.arrivalPath(),arc=f.planned
  close(points[0].distanceTo(f.position.sub(moon.position)),0,1e-7)
  close(points.at(-1).distanceTo(arc.state(0).x),0)
  close(arc.periapsis,preview.encounter.periapsis)
  f.setArrival(false)
  assert.ok(f.capture)
  until(f,f=>f.inOrbit)
  close(f.speed,arc.state(0).velocity.length())
  until(f,f=>f.orbitNumber===3)
  const point=f.position,v=f.coordinateVelocity,rate=f.clockRate
  f.drive()
  assert.equal(f.phase,'hold')
  assert.equal(f.target.target,saturn)
  assert.equal(f.capture,false)
  close(f.clockRate,rate)
  close(f.position.distanceTo(point),0)
  close(f.coordinateVelocity.distanceTo(v),0)
  for(let i=0;i<240;i++)f.step(STEP,axes)
  assert.ok(f.position.distanceTo(point)>1)
  close(f.clockRate,1)
  close(elements(f.motion,moon).periapsis+moon.radius,arc.periapsis,1e-6)
  f.drive()
  until(f,f=>!!f.warp)
  close(f.track.start.v.distanceTo(f.coordinateVelocity),0,1e-8)
})

test('Manual takeover preserves local motion, reacquisition releases the field before replanning',()=>{
  const f=launch(1)
  until(f,f=>!!f.warp&&f.warp.time>.25)
  const velocity=f.motion.velocity
  f.setAssist(false)
  f.step(STEP,axes)
  assert.ok(f.warp.manual)
  close(f.motion.velocity.distanceTo(velocity),0,.0001)
  f.setAssist(true)
  assert.equal(f.phase,'release')
  let last=f.warp.speed
  until(f,f=>{
    if(!f.warp)return true
    assert.ok(f.warp.speed<=last)
    last=f.warp.speed
    return false
  })
  assert.equal(f.phase,'align')
  assert.ok(f.speed>1)
  until(f,f=>!!f.encounter)
  assert.equal(f.focus,saturn)
})

test('Manual departure near the Local Group wall tapers to the crossing instead of stepping over it',()=>{
  const f=launch(5)
  until(f,f=>!!f.warp&&f.driveProgress>.85)
  f.setAssist(false)
  until(f,f=>f.phase==='release'||f.ended)
  assert.equal(f.phase,'release')
  const speed=f.speed
  until(f,f=>f.ended)
  assert.ok(speed>0)
  assert.equal(f.phase,'complete')
  close(f.position.distanceTo(GROUP_CENTER)/GROUP_RADIUS,1,2e-14)
})

test('Compensated inertial motion survives translations below one galaxy-scale coordinate increment',()=>{
  const motion=new Worldline(),origin=new Vector3(4e6*LY,0,0)
  const v=new Vector3(2400,0,0)
  motion.set(null,origin,momentum(v))
  for(let i=0;i<12000;i++)motion.advance(STEP)
  close(motion.x.x-origin.x,100*v.x,4096)
})

for(const bound of [false,true])test(`Guided ${bound?'orbit insertions':'flybys'} reserve time for approach and track the apparent body`,()=>{
  for(const drive of ['torch','warp'])for(let i=0;i<4;i++){
    const f=launch(i,bound,drive)
    let approach=0,miss=0
    until(f,f=>{
      if(f.approach){
        approach+=STEP
        const center=f.target.target.position.clone().sub(f.position).normalize()
        const source=observedSource(center,f.warpAxis,(f.warp?.speed??0)/C,f.motion.local.beta,rays)
        assert.ok(source)
        miss=Math.max(miss,source.ray.angleTo(forward(f.heading,f.pitch))/RAD)
      }
      return !!f.encounter
    })
    assert.equal(f.inOrbit,bound)
    assert.ok(approach>5,`${drive} ${f.focus.name} had only ${approach} s in view`)
    assert.ok(miss<(bound?15:20),`${drive} ${f.focus.name} missed by ${miss} degrees`)
    assert.ok(f.error<.25)
    assert.ok(f.motion.x.length()>f.focus.radius)
    close(f.motion.x.length()/f.encounter.periapsis,bound?2:2.8)
    const radial=f.motion.x.clone().normalize().dot(f.motion.w.clone().normalize())
    if(bound)close(radial,0)
    else assert.ok(radial<0)
  }
})

test('The extra approach interval only redistributes pilot time, preserving position, velocities and both clocks',()=>{
  const f=launch(2,true)
  until(f,f=>!!f.torch)
  const torch=f.torch,plan=torch.plan,arc=f.planned
  const t=f.met,p=f.motion.clocks.proper
  const lead=plan.timeWithin(5*arc.periapsis)
  close(plan.sample(plan.duration,lead).toGo.length()/arc.periapsis,5,1e-10)
  const pilotStart=f.time
  until(f,f=>f.approach)
  f.autoTime=false
  const halted=f.met
  for(let i=0;i<120;i++)f.step(STEP,axes)
  close(f.met-halted,1,1e-7)
  f.autoTime=true
  until(f,f=>f.inOrbit)
  close(f.time-pilotStart,torch.seconds+1,.02)
  close(f.met-t,plan.duration,1e-7)
  close(f.motion.clocks.proper-p,plan.duration-plan.lag,.01)
  close(f.coordinateVelocity.distanceTo(velocity(plan.end)),0,1e-7)
})

test('The angular part of the warp law has the measured derivative on either side of midflight',()=>{
  for(const leg of route.slice(0,4)){
    const drive=new WarpDrive(new Track(new Worldline(),leg,true),leg)
    const h=drive.seconds*1e-6
    for(const fraction of [.05,.3,.5,.75,.9,.99]){
      const t=drive.seconds*fraction
      const before=drive.sample(t-h),after=drive.sample(t+h),sample=drive.sample(t)
      const advance=sample.left>sample.traveled?after.traveled-before.traveled:before.left-after.left
      close(advance/(2*h*sample.speed),1,2e-6)
      assert.ok(sample.speed<2.1875*drive.length/(LINEAR_SHARE*drive.seconds))
    }
  }
})

test('Cutting a departure burn inside the previous gravity well restores free fall without dropping local velocity',()=>{
  const f=launch(1)
  until(f,f=>!!f.torch&&!f.focus)
  assert.equal(f.track.start.anchor,saturn)
  assert.ok(f.position.distanceTo(saturn.position)<100*saturn.radius)
  const before=f.position,velocity=f.motion.velocity
  f.drive()
  assert.equal(f.phase,'hold')
  assert.equal(f.focus,saturn)
  close(f.motion.velocity.distanceTo(velocity),0)
  close(f.position.distanceTo(before),0,1e-6)
  const start=f.coordinateVelocity
  f.step(STEP,axes)
  assert.ok(f.coordinateVelocity.clone().sub(start).dot(f.motion.x)<0)
})

test('Survey range resolves a single tick below the precision of galactic coordinates and coasts through the fix',()=>{
  const f=launch(4)
  until(f,f=>!!f.survey)
  const initial=f.coordinateVelocity,start=f.met,proper=f.motion.clocks.proper
  close(initial.length(),2400)
  close(f.survey.distance,0)
  close(f.survey.length,21120)
  f.step(STEP,axes)
  close(f.survey.distance,20)
  close(f.survey.left+f.survey.elapsed,8.8)
  until(f,f=>!f.survey)
  close(f.met-start,8.8,1e-8)
  close(f.motion.clocks.proper-proper,8.8*Math.sqrt(1-initial.lengthSq()/C2),1e-8)
  close(f.coordinateVelocity.distanceTo(initial),0)
  assert.equal(f.leg,5)
})

test('The trajectory preview follows the actual warp solution throughout both velocity transitions',()=>{
  const f=launch()
  until(f,f=>!!f.warp)
  const track=f.track
  until(f,f=>{
    if(!f.warp)return true
    const projected=f.warp.relativeAt(f.warp.time)
    close(projected.distanceTo(f.position.sub(moon.position)),0,1e-7)
    return false
  })
  close(f.motion.x.distanceTo(track.end.x),0)
})

test('Losing sight of Saturn during departure alignment keeps the lunar orbit and resumes when clear',()=>{
  const f=launch(0,true)
  until(f,f=>f.inOrbit&&f.passTime>=.75)
  const {h,excess}=invariants(f.motion,gravityOf(moon))
  f.drive()
  f.setArrival(true)
  f.drive()
  assert.equal(f.phase,'align')
  assert.equal(f.masked,false)
  until(f,f=>f.waiting,3)
  assert.equal(f.blockedBy,moon)
  assert.equal(f.charge,0)
  const waitStart=f.time,rate=f.clockRate
  assert.ok(rate>100)
  f.step(STEP,axes)
  assert.ok(Math.abs(f.clockRate-rate)<.1)
  until(f,f=>f.phase==='align',12)
  assert.ok(f.time-waitStart>1)
  assert.equal(f.masked,false)
  const state=invariants(f.motion,gravityOf(moon))
  close(h.distanceTo(state.h),0,1e-7)
  close(excess,state.excess,1e-9)
  until(f,f=>f.inOrbit,35)
  assert.equal(f.focus,saturn)
})

test('The pilot can cancel a blocked departure and return smoothly to real time',()=>{
  const f=launch(0,true)
  until(f,f=>f.inOrbit&&f.passTime>=.75)
  f.drive()
  f.drive()
  until(f,f=>f.waiting,3)
  const rate=f.clockRate,v=f.coordinateVelocity
  f.drive()
  assert.equal(f.armed,false)
  close(f.clockRate,rate)
  close(f.coordinateVelocity.distanceTo(v),0)
  for(let i=0;i<180;i++)f.step(STEP,axes)
  close(f.clockRate,1)
  assert.equal(f.phase,'hold')
  assert.equal(f.focus,moon)
  assert.ok(elements(f.motion,moon).periapsis>0)
})
