import { Vector3 } from 'three'
import { boundaryDistance, C, clamp, GROUP_CENTER, GROUP_RADIUS, smooth, type Leg } from './universe.ts'
import { C2, G0, gammaFromBeta, gravityOf } from './spacetime.ts'

// Inter-well motion is solved on a flat background. Match to a body-centred geodesic at a finite injection point.
// Store the offset independently. Subtracting two galactic positions would lose the approach vector.
export class Track {
  from:Vector3
  direction:Vector3
  destination:Vector3
  entry:Vector3
  exitsGroup:boolean
  length:number
  constructor(start:Vector3,leg:Leg) {
    this.from=start.clone()
    this.direction=leg.fix.clone().sub(start).normalize()
    const offset=leg.fix.clone().sub(leg.target.position)
    const standOff=gravityOf(leg.target)>0?Math.min(2.6*offset.length(),leg.fix.distanceTo(start)*.65):0
    this.entry=offset.addScaledVector(this.direction,-standOff)
    this.destination=leg.target.position.clone().add(this.entry)
    // Plan the full braking maneuver for the mission limit even when a custom galaxy lies farther away.
    this.exitsGroup=leg.target.kind==='waypoint'||this.destination.distanceTo(GROUP_CENTER)>=GROUP_RADIUS
    if(this.exitsGroup&&leg.target.kind!=='waypoint') {
      this.destination=start.clone().addScaledVector(this.direction,boundaryDistance(start,this.direction))
      this.entry=this.destination.clone().sub(leg.target.position)
    }
    this.length=start.distanceTo(this.destination)
  }
  at(traveled:number,left:number) {
    return traveled<left ? this.from.clone().addScaledVector(this.direction,traveled) : this.destination.clone().addScaledVector(this.direction,-left)
  }
}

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

// The bubble centre is a unit-normal observer. Its spatial velocity relative to the shift vanishes, so dτ = dt.
// A quintic in a log distance coordinate gives zero speed and acceleration at either end of the prescribed trajectory.
export class Warp {
  length:number
  seconds:number
  A:number
  B:number
  span:number
  time=0
  speed=0
  get progress(){return this.time/this.seconds}
  constructor(length:number,leg:Leg) {
    this.length=length
    this.seconds=leg.seconds
    this.A=Math.min(leg.departureScale,length)
    this.B=Math.min(leg.arrivalScale,length)
    this.span=Math.log1p(length/this.A)+Math.log1p(length/this.B)
  }
  sample(t:number,command=1) {
    const u=clamp(t/this.seconds)
    const ease=(x:number)=>x**3*(10+x*(-15+6*x))
    const {A,B,length:L,span}=this
    const distance=(x:number,a:number,b:number)=>{
      const delta=Math.expm1(span*ease(x))
      return a*(L+b)*delta/(L+a+b+a*delta)
    }
    const traveled=u===1?L:distance(u,A,B),left=u===0?L:distance(1-u,B,A)
    const slope=30*u*u*(1-u)*(1-u)
    const speed=span*(traveled+A)*(left+B)/(L+A+B)*slope*command/this.seconds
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

// A constant proper-acceleration leg with a speed limit, coasting and automatic 1 g braking.
// q is specific momentum γv in km/s. No coordinate speed is ever clamped to fake time dilation.
export const TORCH_G=G0/1000, TORCH_LIMIT=.99
const maximumGamma=gammaFromBeta(TORCH_LIMIT)
const gamma=(q:number)=>Math.hypot(1,q/C)
const excess=(q:number)=>q*q/(C2*(gamma(q)+1))
const stoppingDistance=(q:number)=>q*q/(TORCH_G*(gamma(q)+1))
function segment(q0:number,q1:number,seconds:number) {
  const sum=gamma(q0)+gamma(q1),delta=(q1-q0)/C
  const proper=seconds*(delta===0?2/sum:2*Math.atanh(delta/sum)/delta)
  return {distance:seconds*(q1+q0)/sum,proper}
}

// Compute the delay of this interval directly. Subtracting two absolute proper times can lose an entire
// 1/120 s tick when the pilot disables time scaling millions of years into a coast.
function delay(q0:number,q1:number,seconds:number) {
  const sum=gamma(q0)+gamma(q1),x=(q1-q0)/(C*sum),x2=x*x
  // atanh(x)/x − 1 has a removable singularity. Its expansion also resolves the first few metres of a burn.
  const correction=Math.abs(x)<.001?x2*(1/3+x2*(1/5+x2/7)):Math.atanh(x)/x-1
  return seconds*(excess(q0)+excess(q1)-2*correction)/sum
}

export class TorchPlan {
  length:number
  initial:number
  thrust:number
  peak:number
  burnTime:number
  coastTime:number
  duration:number
  constructor(length:number,q:number,throttle:number) {
    this.length=length
    this.initial=q
    this.thrust=TORCH_G*throttle
    const stop=stoppingDistance(q)
    const delta=Math.min(maximumGamma-1,excess(q)+Math.max(0,length-stop)*this.thrust/((1+throttle)*C2))
    this.peak=throttle===0?q:Math.max(q,C*Math.sqrt(delta*(2+delta)))
    this.burnTime=throttle===0?0:(this.peak-q)/this.thrust
    const ramp=segment(q,this.peak,this.burnTime)
    const cruise=Math.max(0,length-ramp.distance-stoppingDistance(this.peak))
    this.coastTime=this.peak>0?cruise*gamma(this.peak)/this.peak:Infinity
    this.duration=this.burnTime+this.coastTime+this.peak/TORCH_G
  }
  // Split only at an actual change of acceleration. Each term has its own initial momentum and duration.
  motionDelay(q:number,time:number,residual:number,elapsed:number) {
    const burn=Math.min(elapsed,Math.max(0,this.burnTime-time+residual))
    const coast=Math.min(elapsed-burn,Math.max(0,this.burnTime+this.coastTime-time+residual-burn))
    const brake=elapsed-burn-coast
    const q1=q+burn*this.thrust
    const q2=coast>0?this.peak:q1
    return delay(q,q1,burn)+delay(q2,q2,coast)+delay(q2,q2-TORCH_G*brake,brake)
  }
  sample(time:number,residual=0) {
    const t=clamp(time,0,this.duration)
    if(t<this.burnTime){
      const q=this.initial+this.thrust*t,run=segment(this.initial,q,t)
      return {traveled:run.distance,left:this.length-run.distance,proper:run.proper,q,acceleration:this.thrust}
    }
    const ramp=segment(this.initial,this.peak,this.burnTime)
    if(t<this.burnTime+this.coastTime){
      const coast=segment(this.peak,this.peak,t-this.burnTime)
      const left=this.peak===0?this.length:stoppingDistance(this.peak)+(this.burnTime+this.coastTime-t+residual)*this.peak/gamma(this.peak)
      return {traveled:ramp.distance+coast.distance,left,proper:ramp.proper+coast.proper,q:this.peak,acceleration:0}
    }
    const q=Math.max(0,this.duration-t+residual)*TORCH_G,left=stoppingDistance(q)
    const brake=segment(this.peak,q,Math.max(0,t-this.burnTime-this.coastTime))
    const proper=ramp.proper+this.coastTime/gamma(this.peak)+brake.proper
    return {traveled:this.length-left,left,proper,q,acceleration:q>0?-TORCH_G:0}
  }
}

export class Torch {
  plan:TorchPlan
  rate:number
  length:number
  time=0
  traveled=0
  q=0
  acceleration=0
  private command:number
  private residual=0
  constructor(length:number,seconds:number,throttle:number) {
    this.plan=new TorchPlan(length,0,throttle)
    this.command=throttle
    this.length=length
    this.rate=new TorchPlan(length,0,1).duration/seconds
  }
  get remaining(){return this.plan.duration-this.time+this.residual}
  advance(dt:number,throttle:number) {
    if(throttle!==this.command) {
      this.command=throttle
      this.plan=new TorchPlan(this.plan.sample(this.time,this.residual).left,this.q,throttle)
      this.time=this.residual=0
    }
    const finished=this.remaining<=dt*(1+1e-12)
    const elapsed=finished?this.remaining:dt
    const lag=this.plan.motionDelay(this.q,this.time,this.residual,elapsed)
    const corrected=elapsed-this.residual
    const next=finished?this.plan.duration:this.time+corrected
    this.residual=finished?0:(next-this.time)-corrected
    this.time=next
    const now=this.plan.sample(this.time,this.residual)
    this.acceleration=now.acceleration
    this.q=now.q
    this.traveled=this.plan.length===this.length?now.traveled:this.length-now.left
    return {...now,traveled:this.traveled,elapsed,proper:elapsed-lag,lag,finished}
  }
}
