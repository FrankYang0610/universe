import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { boundaryDistance, C, clockStamp, earth, GROUP_CENTER, GROUP_RADIUS, LY, nearby, route, sgrA, YEAR } from '../src/flight/universe.ts'
import { boostRay, C2, Clocks, EARTH_GM, fromLocalVelocity, gammaFromBeta, gravityOf, observer, propagate, relativeVelocity, Worldline } from '../src/flight/spacetime.ts'
import { Geodesic, elements, invariants } from '../src/flight/geodesic.ts'
import { shadowAngle, traceRay, traceSky, RAY_COLUMNS, RAY_ROWS } from '../src/flight/light.ts'
import { axialLightSpeed, bubbleGeometry, bubbleGradient, bubbleShape, BUBBLE_RADIUS, Warp } from '../src/flight/transit.ts'
import { TORCH_G, Torch, TorchPlan } from '../src/flight/burn.ts'
import { Track } from '../src/flight/trajectory.ts'
import { ANGLES, SPEEDS, projectWarpAngle, projectWarpSource, unpackWarpTable, warpRay } from '../src/flight/warpLight.ts'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'

const linear=(distance,time,throttle=1)=>new Torch(new Vector3(distance,0,0),new Vector3(),new Vector3(),time,throttle)
const close=(a,b,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<tolerance,`Expected ${b} ± ${tolerance}, got ${a}`)
const advanceTo=(f,condition,budget=360)=>{
  const axes=neutral()
  for(let i=0;i<budget/STEP;i++){
    if(condition(f))return
    if(f.ended)break
    f.step(STEP,axes)
  }
  assert.fail('Flight stopped at '+f.time+' in '+f.phase+' '+f.reason)
}
const launch=(index=0,choice='auto')=>{
  const f=new Mission()
  f.selectLeg(index)
  f.selectDrive(choice)
  f.drive()
  f.launch()
  return f
}

test('Local velocity, proper time and Lorentz boosts agree at 0.8 c',()=>{
  const v=new Vector3(.8*C,0,0),x=new Vector3(1000,0,0)
  const w=fromLocalVelocity(x,v,0)
  const local=observer(x,w,0)
  close(local.gamma,5/3)
  close(local.rate,.6)
  close(local.velocity.distanceTo(v)/C,0)
  close(relativeVelocity(v,v).length()/C,0)
  close(relativeVelocity(v,v.clone().negate()).length()/C,1.6/1.64)
  assert.throws(()=>gammaFromBeta(1),RangeError)
  assert.throws(()=>fromLocalVelocity(x,v.clone().multiplyScalar(3),0),RangeError)
  const flight=new Worldline()
  flight.set(null,x,w)
  flight.advance(100)
  close(flight.clocks.proper,60)
  close(flight.clocks.gravity,0)
  close(flight.clocks.motion,40)
  close(flight.position.sub(x).length()/C,80)
  close(boostRay(new Vector3(1,0,0),local.beta).frequency,3)
  close(boostRay(new Vector3(-1,0,0),local.beta).frequency,1/3)
  const side=boostRay(new Vector3(0,1,0),local.beta)
  close(side.ray.x,.8)
  close(side.ray.y,.6)
  const reverse=boostRay(side.ray,local.beta.negate())
  close(reverse.ray.y,1)
  close(side.frequency*reverse.frequency,1)
})

test('Differential proper thrust converges to the exact Minkowski hyperbola',()=>{
  const body={x:new Vector3(100,0,0),w:new Vector3()},clocks=new Clocks()
  const t=1.5*C/TORCH_G
  for(let j=0;j<1024;j++)propagate(body,t/1024,0,clocks,new Vector3(TORCH_G,0,0))
  close(body.w.x/C,1.5)
  close((body.x.x-100)*TORCH_G/C2,Math.hypot(1,1.5)-1)
  close(clocks.proper*TORCH_G/C,Math.asinh(1.5))
  close(clocks.gravity,0)
})

test('A static clock and circular geodesic use the exact Schwarzschild rates',()=>{
  for(const [mu,r] of [[EARTH_GM,6571],[gravityOf(sgrA),sgrA.radius*8]]){
    const x=new Vector3(r,0,0),m=mu/C2
    const stationary=observer(x,new Vector3(),mu)
    close(stationary.rate,Math.sqrt(1-2*m/r),1e-14)
    const speed=Math.sqrt(mu/(r-2*m))
    const w=fromLocalVelocity(x,new Vector3(0,speed,0),mu)
    const frame=observer(x,w,mu)
    close(frame.rate,Math.sqrt(1-3*m/r),1e-14)
    close(frame.rate+frame.motion+frame.gravity,1,1e-14)
    close(frame.rate*w.y,Math.sqrt(mu/r),1e-8)
    const radial=fromLocalVelocity(x,new Vector3(speed,0,0),mu)
    close(observer(x,radial,mu).velocity.x/speed,1)
    const dt=2*Math.PI*Math.sqrt(r**3/mu),clock=new Clocks(),state={x,w}
    for(let i=0;i<2048;i++)propagate(state,dt/2048,mu,clock)
    close(x.length()/r,1)
    close(x.y/r,0)
    close(clock.proper/dt,frame.rate)
  }
  assert.throws(()=>observer(new Vector3(1,0,0),new Vector3(),C2),RangeError)
})

test('Apsidal advance has the analytic weak-field limit and the exact circular radial period',()=>{
  const m=EARTH_GM/C2,curve=new Geodesic(EARTH_GM,6600,.002)
  close(curve.angle(0,Math.PI*2)-Math.PI*2,6*Math.PI*m/6600,2e-14)
  const radius=8*sgrA.radius,mu=gravityOf(sgrA),circular=new Geodesic(mu,radius,0)
  const radialPeriod=2*Math.PI*Math.sqrt(radius**3/mu)/Math.sqrt(1-6*mu/(radius*C2))
  close(circular.integrate(0,2*Math.PI).time,radialPeriod,1e-8)
  assert.throws(()=>new Geodesic(mu,sgrA.radius*3,.7),RangeError)
})

test('Independent RK4 propagation and the anomaly integral agree on all four gravitational encounters',()=>{
  for(let i=0;i<4;i++){
    const leg=route[i],body=leg.target,ship=new Worldline()
    if(i)ship.set(null,route[i-1].fix,new Vector3())
    const arc=new Track(ship,leg).encounter
    const initial=arc.state(0),end=arc.state(arc.duration),clock=new Clocks()
    const mu=gravityOf(body)
    const initialEnergy=invariants(initial,mu).excess
    for(let k=0;k<4096;k++)propagate(initial,arc.duration/4096,mu,clock)
    close(initial.x.distanceTo(end.x)/end.x.length(),0,4e-11)
    close(initial.w.distanceTo(end.w)/end.w.length(),0,4e-11)
    close(clock.gravity,end.grav,3e-9)
    close(clock.motion,end.kinetic,3e-9)
    close(invariants(initial,mu).excess/initialEnergy,1,1e-10)
    const fit=elements(initial,body)
    close(fit.curve.P/arc.orbit.P,1)
    close(fit.curve.e,arc.orbit.e)
  }
})

test('Null propagation resolves both sides of the photon sphere and the weak-field bending angle',()=>{
  for(const r of [5,16,40,1000]){
    const edge=shadowAngle(r)
    close(r*Math.sin(edge)/Math.sqrt(1-2/r),Math.sqrt(27))
    assert.equal(traceRay(r,edge*.99),-1)
    assert.ok(traceRay(r,edge*1.01)>Math.PI)
    close(traceRay(r,Math.PI),0)
  }
  close(2*(traceRay(10000,Math.PI/2)-Math.PI/2),4/10000,3e-7)
  const table=new Float32Array(RAY_ROWS*RAY_COLUMNS)
  traceSky(16,table)
  assert.ok(table.every(Number.isFinite))
  assert.equal(table[0],-1)
  assert.ok(table[RAY_COLUMNS-1]<1e-6)
})

test('A 1 g profile has continuous momentum, causal speed, symmetric braking and a 0.99 c coasting limit',()=>{
  for(const distance of [400000,10.33*LY,50*LY]){
    const leg=new TorchPlan(new Vector3(distance,0,0),new Vector3(),new Vector3(),1),end=leg.sample(leg.duration)
    close(end.toGo.length(),0)
    close(end.q.length(),0)
    close(leg.sample(leg.duration*.5).offset.x/distance,.5)
    close(leg.sample(leg.burnTime).q.x,leg.peak,1e-8)
    assert.ok(end.proper<leg.duration&&leg.duration>distance/C)
    if(distance>30*LY){
      assert.ok(leg.coastTime>0)
      close(leg.peak/Math.hypot(C,leg.peak),.99)
    }else{
      const expected=2*C/TORCH_G*Math.acosh(1+TORCH_G*distance/(2*C2))
      close(end.proper/expected,1,1e-8)
    }
  }
  const torch=linear(10.33*LY,30)
  const t=torch.advance(2*YEAR),position=t.offset.clone()
  assert.ok(torch.setThrottle(0))
  const coast=torch.advance(YEAR)
  close(coast.q.distanceTo(t.q),0)
  assert.ok(coast.offset.x>position.x)
  const braking=torch.advance(torch.remaining-.001*YEAR)
  assert.equal(braking.acceleration,-TORCH_G)
  assert.equal(torch.advance(YEAR).finished,true)
  close(torch.q.length(),0)
})

test('A warp centre is timelike at every shift. Front null points come from the metric, including at extreme factors',()=>{
  close(bubbleShape(0),1)
  close(bubbleShape(BUBBLE_RADIUS),.5)
  close(bubbleGradient(.22),-bubbleGradient(-.22))
  close(bubbleGradient(.22),(bubbleShape(.2200001)-bubbleShape(.2199999))/2e-7,1e-7)
  for(const beta of [0,.7,1,1.0001,3,333,1e6,2e13]){
    const speed=beta*C,field=bubbleGeometry(speed)
    close(axialLightSpeed(0,speed,1),C)
    close(axialLightSpeed(0,speed,-1),-C)
    assert.ok(field.density<=0&&field.expansion<=0)
    if(beta<=1)assert.equal(field.horizon,Infinity)
    else{
      close(axialLightSpeed(field.horizon,speed,1)/C,0,1e-12)
      assert.ok(axialLightSpeed(field.horizon*.98,speed,1)>0)
      assert.ok(axialLightSpeed(field.horizon*1.02,speed,1)<0)
    }
  }
})

test('Warp schedules stop at both ends, match the analytic derivative and scale with throttle',()=>{
  for(const leg of route){
    const transfer=new Warp(leg.fix.length(),leg)
    const t=leg.seconds*.41,h=leg.seconds*1e-6
    const r=transfer.sample(t)
    close((r.left+r.traveled)/transfer.length,1)
    close((transfer.sample(t+h).traveled-transfer.sample(t-h).traveled)/(2*h*r.speed),1,1e-6)
    close(transfer.sample(0).speed,0)
    close(transfer.sample(leg.seconds).speed,0)
    const half=transfer.advance(t*2,.5,0)
    close(half.traveled/r.traveled,1)
    close(half.speed/r.speed,.5)
    assert.equal(transfer.advance(leg.seconds,0,0).step,0)
    const end=transfer.advance(leg.seconds,1,0)
    assert.ok(end.finished)
    close(end.left,0)
  }
})

test('Frozen warp null rays respect symmetry and the shipped inverse map matches the direct integrator',()=>{
  const bytes=readFileSync(new URL('../public/warp.bin',import.meta.url))
  const table=unpackWarpTable(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
  assert.equal(table.length,(ANGLES+1)*(SPEEDS+1)*4)
  const axis=new Vector3(0,1,0)
  const front=projectWarpSource(axis,axis,2,table),side=projectWarpSource(new Vector3(1,0,0),axis,2,table)
  close(front.frequency,3)
  close(front.ray.dot(axis),1,1e-6)
  close(side.frequency,1)
  close(side.ray.x,1,1e-6)
  assert.equal(projectWarpSource(new Vector3(0,-1,0),axis,2,table),null)
  const visible=projectWarpSource(new Vector3(1,1,0).normalize(),axis,2,table)
  close(visible.ray.length(),1)
  close(visible.frequency,1+Math.SQRT2)
  for(const beta of [.3,1,2,8,30,333,1000,1e4,1e6,1e12,1.8e13]){
    close(warpRay(0,beta).ratio,1+beta)
    close(warpRay(Math.PI,beta).ratio,Math.max(0,1-beta))
    close(warpRay(Math.PI/2,beta).ratio,1)
    for(let i=0;i<=100;i++){
      const bridge=Math.PI*i/200,ray=warpRay(bridge,beta,.08)
      close(projectWarpAngle(table,ray.angle,beta),bridge,.1*Math.PI/180)
      assert.ok(ray.ratio>=1-1e-8)
    }
  }
})

test('Flight clocks integrate exactly once per step and separate local velocity from superluminal shift',()=>{
  const f=launch()
  let peak=0,arcCount=0
  const phases=new Set()
  advanceTo(f,state=>{
    if(state.warp&&Math.min(state.warp.time,state.warp.seconds-state.warp.time)>=state.warp.window){
      close(state.motion.local.rate,1)
      close(state.motion.velocity.length(),0)
      if(state.speed>C)phases.add('warp')
    }
    if(state.torch){
      peak=Math.max(peak,state.motion.local.beta.length())
      if(state.motion.local.gamma>6)phases.add('torch')
    }
    if(state.focus===sgrA&&state.motion.local.rate<.87)phases.add('compact')
    if(state.encounter&&state.passTime===0)arcCount++
    assert.ok(state.motion.local.beta.length()<1)
    assert.ok(state.motion.clocks.proper<=state.met+1e-8)
    return state.ended
  })
  assert.equal(f.phase,'complete')
  assert.deepEqual([...phases],['warp','torch','compact'])
  assert.equal(arcCount,4)
  close(peak,.98745715,2e-6)
  close(f.met/YEAR,12.12118,.00002)
  close(f.motion.clocks.proper/YEAR,4.91029,.00002)
  close(f.motion.clocks.lag,f.met-f.motion.clocks.proper,2e-7)
  const snapshot=f.met
  f.step(STEP,neutral())
  close(f.met,snapshot)
  f.reset()
  close(f.met+f.motion.clocks.proper+f.motion.clocks.lag,0)
  assert.equal(clockStamp(YEAR+86403),'1y 001d 00:00:03')
})

test('Profile selection affects one leg, an interrupted torch coasts freely, and auto timing can be disabled',()=>{
  const f=launch(0,'torch')
  advanceTo(f,f=>!!f.torch)
  const first=f.met
  f.autoTime=false
  f.step(STEP,neutral())
  close(f.met-first,STEP)
  f.autoTime=true
  advanceTo(f,f=>f.driveProgress>.55)
  assert.ok(f.motion.velocity.length()>1)
  const before=f.motion.velocity,point=f.position
  f.drive()
  assert.equal(f.phase,'hold')
  close(f.motion.velocity.distanceTo(before),0,1e-7)
  f.step(STEP,neutral())
  assert.ok(f.position.distanceTo(point)>.01)
  const g=launch(0,'torch')
  advanceTo(g,g=>g.leg===1)
  assert.equal(g.driveChoice,'auto')
  assert.equal(g.driveType,'warp')
  const h=launch(2,'warp')
  advanceTo(h,h=>!!h.warp)
  h.selectDrive('torch')
  assert.equal(h.driveChoice,'warp')
  assert.ok(h.warp)
  assert.equal(gravityOf(earth),EARTH_GM)
})


test('Clock increments survive the switch to real time late in a multi-million-year flight',()=>{
  const leg=linear(6e6*LY,18)
  leg.advance(leg.plan.duration*17/18)
  const start=leg.time,left=leg.plan.sample(leg.time).toGo.x
  const rate=Math.sqrt(1-.99**2)
  let proper=0,last
  for(let i=0;i<1200;i++){
    last=leg.advance(STEP)
    assert.equal(last.acceleration,0)
    close(last.proper,STEP*rate,1e-16)
    close(last.elapsed,last.proper+last.lag,1e-16)
    proper+=last.proper
  }
  close(leg.time-start,10,1e-8)
  close(proper,10*rate,1e-12)
  // The remaining distance is still about 330,000 ly. One binary64 spacing here is 512 km.
  const spacing=2**(Math.floor(Math.log2(left))-52)
  close(left-last.toGo.x,9.9*C,spacing)
  const first=linear(400000,16).advance(STEP)
  const leading=TORCH_G**2*STEP**3/(6*C2)
  close(first.lag/leading,1,1e-12)
})

test('The sum of piecewise clock delays matches the analytic end of a burn, coast and brake',()=>{
  for(const length of [4e5,10.33*LY,60*LY,6.25e6*LY]){
    const leg=linear(length,30,.63)
    const plan=leg.plan,truth=plan.sample(plan.duration)
    const clocks=new Clocks()
    for(const part of [.17,.27,.39,.28]){
      const a=leg.advance(plan.duration*part)
      assert.ok(a.proper>0&&a.proper<=a.elapsed)
      clocks.advance(a.elapsed,0,a.lag)
    }
    close(clocks.proper/truth.proper,1,1e-12)
    close(clocks.coordinate/plan.duration,1,1e-14)
    assert.equal(leg.remaining,0)
  }
  const bubble=new Warp(route[0].fix.length(),route[0])
  const first=bubble.advance(31.999,.5,0),last=bubble.advance(STEP,.5,0)
  assert.ok(last.finished)
  close(first.elapsed+last.elapsed,32)
  close(last.speed,0)
  close(last.left,0)
})

test('A relativistic drive cut preserves local velocity and free motion accumulates the right proper time',()=>{
  const f=launch(2)
  advanceTo(f,f=>!!f.torch&&f.motion.local.gamma>5)
  const velocity=f.motion.velocity,point=f.position,local=f.motion.local
  const start=f.met,clock=f.motion.clocks.proper
  f.drive()
  assert.equal(f.phase,'hold')
  assert.equal(f.focus,null)
  assert.equal(f.armed,false)
  for(let i=0;i<120;i++)f.step(STEP,neutral())
  close(f.met-start,1,1e-7)
  close(f.motion.clocks.proper-clock,1/local.gamma,1e-7)
  close(f.motion.velocity.distanceTo(velocity),0)
  close(f.position.sub(point).distanceTo(velocity)/C,0,3e-6)
  f.selectDrive('warp')
  f.drive()
  advanceTo(f,f=>!!f.warp&&f.warp.speed>C&&f.warp.time>f.warp.window)
  close(f.motion.local.gamma,1)
  f.drive()
  assert.equal(f.phase,'release')
  advanceTo(f,f=>f.phase==='hold')
  close(f.speed,0)
  assert.equal(f.focus,null)
})

test('Disabling encounter playback scaling preserves the same Schwarzschild path and clock rates',()=>{
  const f=launch(3)
  advanceTo(f,f=>f.focus===sgrA&&f.phase==='pass')
  const t=f.met,proper=f.motion.clocks.proper,arc=f.encounter
  assert.ok(arc&&arc.rate>200)
  close(f.clockRate,1)
  f.autoTime=false
  for(let i=0;i<120;i++)f.step(STEP,neutral())
  const reference=arc.state(1)
  close(f.motion.x.distanceTo(reference.x),0,1e-6)
  close(f.met-t,1)
  close(f.motion.clocks.proper-proper,1-reference.grav-reference.kinetic,1e-9)
  f.autoTime=true
  advanceTo(f,f=>f.phase==='align')
  const end=arc.state(arc.duration)
  close(f.met-t,arc.duration,1e-8)
  close(f.motion.clocks.proper-proper,arc.duration-end.grav-end.kinetic,1e-8)
})

test('Flat-space origin has a regular inertial solution and cloned clocks retain independent compensation',()=>{
  const ship=new Worldline()
  ship.set(null,new Vector3(),new Vector3(.75*C,0,0))
  const clone=ship.clone()
  propagate(clone,5,0,clone.clocks)
  close(clone.x.x/C,3)
  close(clone.clocks.proper,4)
  close(clone.clocks.gravity,0)
  close(ship.position.length()+ship.clocks.proper,0)
  ship.clocks.advance(6e6*YEAR)
  const years=ship.clone()
  for(let i=0;i<120;i++)years.clocks.advance(STEP,1e-12,1e-9)
  close(years.clocks.coordinate-ship.clocks.coordinate,1)
  close(years.clocks.gravity,1.2e-10,1e-23)
  close(ship.clocks.lag,0)
})

test('The Local Group intercept is the forward intersection, including for nearly tangential and very short approaches',()=>{
  const n=new Vector3(1,0,0),r=GROUP_RADIUS
  for(const fraction of [0,.9,1-1e-10]){
    const from=GROUP_CENTER.clone().addScaledVector(n,fraction*r)
    for(const direction of [n,n.clone().negate(),new Vector3(0,1,0)]){
      const d=boundaryDistance(from,direction)
      assert.ok(d>0)
      close(from.clone().addScaledVector(direction,d).distanceTo(GROUP_CENTER)/r,1,1e-15)
      if(direction===n)close(d/(r-from.distanceTo(GROUP_CENTER)),1,1e-15)
    }
  }
})

test('Warp and 1 g guidance both reach rest on the mission sphere, including for a distant custom fix',()=>{
  for(const mode of ['warp','torch'])for(const custom of [false,true]){
    const f=new Mission()
    if(custom)f.selectBody(nearby.find(b=>b.name==='DDO113'))
    else f.selectLeg(5)
    f.selectDrive(mode);f.drive();f.launch()
    advanceTo(f,f=>f.phase==='cruise')
    const {track,warp,torch}=f
    assert.equal(track.exitsGroup,true)
    if(custom)assert.ok(track.length<f.target.fix.distanceTo(track.from))
    close(track.destination.distanceTo(GROUP_CENTER)/GROUP_RADIUS,1,1e-15)
    advanceTo(f,f=>f.ended)
    assert.equal(f.phase,'complete')
    close(f.position.distanceTo(track.destination),0)
    close(f.motion.velocity.length(),0)
    if(warp){close(warp.time,warp.seconds);close(warp.speed,0)}
    else {close(torch.remaining,0);close(torch.q.length(),0)}
  }
})

test('A manually steered warp segment stops its clock at the actual wall crossing inside a pilot tick',()=>{
  const w=new Warp(3.4e6*LY,route[5]),elapsed=STEP*.37,command=.61
  w.advance(8,1,0)
  const expected=w.sample(w.time+elapsed*command),before=w.sample(w.time)
  const distance=expected.traveled-before.traveled
  const result=w.advance(STEP,command,0,distance)
  assert.ok(result.crossed)
  close(result.elapsed,elapsed,1e-12)
  close(result.step,distance)
  close(w.time,8+elapsed*command,1e-12)
  close(result.speed/(expected.speed*command),1,1e-13)
})
