import { Vector3 } from 'three'
import { boundaryDistance, C, clamp, damp, smooth, type Leg } from './universe.ts'
import { type Worldline } from './spacetime.ts'
import { type Track } from './trajectory.ts'

// Alcubierre shift along the commanded axis in a unit-lapse, spatially flat metric.
// The prescribed geometry is hypothetical. No source of exotic stress-energy is assumed to exist.
export const BUBBLE_RADIUS=.25, WALL=22/BUBBLE_RADIUS
const edge=Math.cosh(WALL*BUBBLE_RADIUS)
export function bubbleShape(radius:number) {
  const z=Math.abs(radius)*WALL
  if(z>350)return 0
  return 1/(1+(Math.sinh(z)/edge)**2)
}

export function bubbleGradient(radius:number) {
  const z=Math.abs(radius)*WALL
  if(z>350)return 0
  return -Math.sign(radius)*2*WALL*Math.sinh(z)*Math.cosh(z)*(bubbleShape(radius)/edge)**2
}

export function bubbleGeometry(speed:number) {
  const beta=Math.abs(speed)/C
  const horizon=beta>1?Math.asinh(edge/Math.sqrt(beta-1))/WALL:Infinity
  const gradient=bubbleGradient(BUBBLE_RADIUS)
  const expansion=speed*gradient
  // Eulerian energy density on the equatorial wall in J/m³. The velocity gradient is already in s⁻¹.
  const density=-((C*1000)**2)*expansion**2/(32*Math.PI*6.67430e-11)
  return {beta,horizon,expansion,density}
}

export function axialLightSpeed(radius:number,speed:number,sign:1|-1) {
  // Evaluate 1−f directly to keep the small difference near a superluminal horizon.
  const ratio=Math.sinh(Math.min(350,Math.abs(radius)*WALL))/edge
  return sign*C-speed*(ratio*ratio/(1+ratio*ratio))
}

// Mix linear distance with logarithmic endpoint resolution. The positive linear term bounds
// cruise speed even when the handoff length is microscopic compared with the total crossing.
export const LINEAR_SHARE=.54
export class Warp {
  length:number
  seconds:number
  A:number
  B:number
  span:number
  private turnRadius:number
  private angular:number
  time=0
  speed=0
  braking=false
  get progress(){return this.time/this.seconds}
  constructor(length:number,leg:Leg,turnRadius=0) {
    this.turnRadius=turnRadius
    this.angular=turnRadius>0?.285:0
    this.length=length
    this.seconds=leg.seconds
    this.A=Math.min(leg.departureScale,length)
    this.B=Math.min(leg.arrivalScale,length)
    this.span=Math.log1p(length/this.A)+Math.log1p(length/this.B)
  }
  sample(t:number,command=1) {
    const u=clamp(t/this.seconds)
    const {A,B,length:L,span}=this
    const w=LINEAR_SHARE,back=u>.5,x=back?1-u:u
    const eta=this.angular,log=1-w-eta,R=this.turnRadius,angle=R?Math.atan(L/R):1
    // A tangential insertion pivots the line of sight by nearly a right angle. Reserve
    // progress in proportion to this angular sweep so the cockpit can follow the body.
    const angularSlope=(left:number)=>R?eta*R/(angle*(R*R+left*left)):0
    // Integrate 140 u³(1−u)³. The shift, its first derivative and its second derivative vanish at both endpoints.
    const y=x**4*(35+x*(-84+x*(70-20*x)))
    const a=back?B:A,b=back?A:B
    const distance=(q:number,a:number,b:number)=>{
      const delta=Math.expm1(span*q)
      return a*(L+b)*delta/(L+a+b+a*delta)
    }
    let lo=0,hi=Math.min(1,y/log),q=hi
    // Invert in normalized log distance. The derivative never vanishes and the bracket
    // catches Newton steps that would overshoot the steep middle of a galactic crossing.
    for(let i=0;i<64;i++){
      const d=distance(q,a,b),left=back?d:R?distance(1-q,b,a):L-d
      const turn=R?(back?Math.atan(d/R):Math.atan2(R*d,R*R+L*left))/angle:0
      const miss=log*q+w*d/L+eta*turn-y
      if(Math.abs(miss)<=y*6*Number.EPSILON)break
      if(miss>0)hi=q
      else lo=q
      const slope=log+(w/L+angularSlope(left))*span*(d+a)*(L-d+b)/(L+a+b)
      const trial=q-miss/slope
      q=i<7&&trial>lo&&trial<hi?trial:(lo+hi)/2
      if(q===lo||q===hi)break
    }
    const near=distance(q,a,b),far=q===0?L:distance(1-q,b,a)
    const traveled=back?far:near,left=back?near:far
    const derivative=w/L+log*(L+A+B)/(span*(traveled+A)*(left+B))+angularSlope(left)
    const speed=140*(u*(1-u))**3*command/(this.seconds*derivative)
    return {traveled,left,speed}
  }
  advance(dt:number,throttle:number,error:number,limit=Infinity) {
    const command=throttle*(1-.93*smooth(5,36,error))
    const before=this.sample(this.time)
    const left=this.seconds-this.time
    const finished=command>0&&left<=dt*command+1e-10
    const elapsed=finished?left/command:dt
    const end=finished?this.seconds:this.time+elapsed*command
    const now=this.sample(end,command)
    if(end>this.time)this.braking=now.speed<before.speed*command
    const distance=(sample:typeof now)=>Math.max(0,sample.traveled<sample.left?sample.traveled-before.traveled:before.left-sample.left)
    const step=distance(now)
    if(step>=limit) {
      // Manual steering can cross the sphere between ticks. Integrate only the part inside it.
      let low=this.time,high=end
      for(let i=0;i<48;i++){
        const t=(low+high)/2
        if(distance(this.sample(t))<limit)low=t
        else high=t
      }
      const interval=command?(high-this.time)/command:0
      this.time=high
      const hit=this.sample(high,command)
      this.speed=hit.speed
      return {...hit,step:limit,elapsed:interval,finished:false,crossed:true}
    }
    this.time=end
    this.speed=now.speed
    return {...now,step,elapsed,finished,crossed:false}
  }
}

// The shift vanishes at either end but the craft usually has a nonzero velocity.
// A compact polynomial carries the original velocity and tidal acceleration into and out of the field.
export class WarpDrive extends Warp {
  track:Track
  axis:Vector3
  shift=new Vector3()
  rate=1
  window:number
  distanceLeft:number
  private demand=1
  private manualAxis:Vector3|null=null
  constructor(track:Track,leg:Leg) {
    const window=Math.min(1.6,.15*leg.seconds,track.length/Math.max(1,6*(track.start.v.length()+track.end.v.length())))
    const launch=track.start.drift(window,window).offset,arrival=track.end.drift(-window,window).offset
    const path=track.destination.sub(track.from).sub(launch).add(arrival)
    // Endpoint scales depend on the encounter speed. A galactic length scale at a stationary
    // destination would hide an enormous residual shift in the last rendered frame.
    super(path.length(),{...leg,departureScale:Math.min(leg.departureScale,1200+leg.seconds*6*track.start.v.length()),
      arrivalScale:Math.min(leg.arrivalScale,64+leg.seconds*3*track.end.v.length())},track.encounter?.bound?track.encounter.apoapsis:0)
    this.window=window
    this.axis=path.normalize()
    this.track=track
    this.distanceLeft=track.length
  }
  get manual(){return !!this.manualAxis}
  // Express the commanded path in the arrival chart, including both local overlaps.
  relativeAt(t:number) {
    const {start,end}=this.track,h=this.window
    const p=end.x.clone().add(end.drift(t-this.seconds,h).offset).addScaledVector(this.axis,-this.sample(t).left)
    if(t<h)p.add(start.drift(t,h).offset).sub(start.drift(h,h).offset)
    return p
  }
  private offset(t:number) {
    const from=t<this.seconds/2
    const frame=from?this.track.start:this.track.end
    const {offset,velocity,field}=frame.drift(from?t:t-this.seconds,this.window)
    return {from,frame,offset,velocity,field}
  }
  update(motion:Worldline,dt:number,demand:number,error:number,stick:Vector3|null) {
    const old=motion.local
    const ramp=smooth(this.window,this.window+1,Math.min(this.time,this.seconds-this.time))
    this.demand=damp(this.demand,demand*(1-.93*smooth(5,36,error)),5,dt)
    if(this.demand<1e-6)this.demand=0
    this.rate=1+(this.demand-1)*ramp
    // Retain the previous tangent on takeover. Integrate translation along the midpoint
    // direction while the field slews towards the commanded attitude.
    const prior=this.manualAxis??this.axis
    const direction=stick?prior.clone().lerp(stick,damp(0,1,6,dt)).normalize():this.axis
    const tangent=stick?prior.clone().add(direction).normalize():this.axis
    const limit=stick?boundaryDistance(motion.position,tangent):Infinity
    const step=this.advance(dt,this.rate,0,limit)
    this.shift.copy(direction).multiplyScalar(step.speed)
    if(stick){
      this.manualAxis=direction
      // The pilot has left the computed trajectory. Propagate the current local momentum
      // instead of acquiring the velocity of a remote body that the pilot could miss.
      motion.advance(step.elapsed)
      motion.translate(tangent.multiplyScalar(step.step))
      this.distanceLeft=this.track.destination.distanceTo(motion.position)
    }else{
      const {from,frame,offset,velocity,field}=this.offset(this.time)
      offset.addScaledVector(this.axis,from?step.traveled:-step.left)
      frame.place(motion,offset,velocity,field)
      this.distanceLeft=from?this.track.destination.distanceTo(motion.position):offset.length()
      const now=motion.local
      motion.clocks.advance(step.elapsed,step.elapsed*(now.gravity+old.gravity)/2,step.elapsed*(now.motion+old.motion)/2)
    }
    return step
  }
}
