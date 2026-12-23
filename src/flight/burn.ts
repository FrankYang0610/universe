import { Vector3 } from 'three'
import { C, clamp } from './universe.ts'
import { C2, G0, gammaFromBeta } from './spacetime.ts'

export const TORCH_G=G0/1000, TORCH_LIMIT=.99
const cap=C*TORCH_LIMIT*gammaFromBeta(TORCH_LIMIT)
const gamma=(q:Vector3)=>Math.sqrt(1+q.lengthSq()/C2)
const excess=(q:Vector3)=>q.lengthSq()/(C2*(gamma(q)+1))
export const flatDelayRate=(q:Vector3)=>excess(q)/gamma(q)
export const momentum=(v:Vector3)=>v.clone().multiplyScalar(gammaFromBeta(v.length()/C))
export const velocity=(q:Vector3)=>q.clone().divideScalar(gamma(q))
const xyz=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)]

// Integrate dx/dt = q/γ on a straight segment in specific momentum space.
// The transverse momentum is constant. The parallel and transverse integrals differ.
function integral(a:Vector3,b:Vector3,seconds:number) {
  const axis=b.clone().sub(a),sum=gamma(a)+gamma(b)
  const z=axis.length()/(C*sum),z2=z*z
  const correction=z<.001?z2*(1/3+z2*(1/5+z2/7)):Math.atanh(z)/z-1
  axis.normalize()
  const cross=a.clone().addScaledVector(axis,-a.dot(axis))
  const x=a.clone().add(b).addScaledVector(cross,2*correction).multiplyScalar(seconds/sum)
  const lag=seconds*(excess(a)+excess(b)-2*correction)/sum
  return {x,lag}
}

class Burn {
  a:Vector3
  b:Vector3
  acceleration:number
  duration:number
  x:Vector3
  lag:number
  constructor(a:Vector3,b:Vector3,acceleration:number,coast=0) {
    this.a=a
    this.b=b
    this.acceleration=acceleration
    const dq=b.clone().sub(a)
    // |a_proper|² = |dq/dt|² + |q × dq/dt|² / c².
    this.duration=acceleration?Math.hypot(dq.length(),a.clone().cross(dq).length()/C)/Math.abs(acceleration):coast
    const step=integral(a,b,this.duration)
    this.x=step.x
    this.lag=step.lag
  }
  sample(t:number,reverse=false) {
    const a=reverse?this.b:this.a,b=reverse?this.a:this.b
    const q=a.clone().lerp(b,clamp(t/this.duration))
    return {q,...integral(a,q,t)}
  }
}

// Shoot for a vector peak momentum, including both prescribed boundary velocities.
// Beyond 0.99 c the third degree of freedom becomes coast length along the peak direction.
function solve(d:Vector3,start:Vector3,end:Vector3,thrust:number) {
  const evaluate=(trial:Vector3)=>{
    const length=trial.length(),q=trial.clone().setLength(Math.min(cap,length))
    const first=new Burn(start,q,thrust),last=new Burn(q,end,-TORCH_G)
    const coast=new Burn(q,q,0,Math.max(0,length-cap)*(1/thrust+1/TORCH_G)/TORCH_LIMIT)
    const miss=first.x.clone().add(coast.x).add(last.x).sub(d)
    return {first,coast,last,miss,q}
  }
  const scale=1/thrust+1/TORCH_G
  const g=(d.length()/C2+excess(start)/thrust+excess(end)/TORCH_G)/scale
  const limit=excess(new Vector3(cap,0,0))
  const seed=g<=limit?C*Math.sqrt(g*(2+g)):cap+C*(g-limit)
  const trial=d.clone().setLength(seed)
  const tolerance=Math.max(1e-8,d.length()*2e-15)
  let result=evaluate(trial)
  for(let iter=0;iter<30&&result.miss.length()>tolerance;iter++){
    const h=1e-6*Math.max(1,trial.length())
    const [a,b,c]=xyz.map(n=>evaluate(trial.clone().addScaledVector(n,h)).miss.sub(evaluate(trial.clone().addScaledVector(n,-h)).miss).divideScalar(2*h))
    const bc=b.clone().cross(c),ca=c.clone().cross(a),ab=a.clone().cross(b),det=a.dot(bc)
    if(Math.abs(det)<1e-20)break
    const f=result.miss,step=new Vector3(f.dot(bc),f.dot(ca),f.dot(ab)).divideScalar(det)
    let weight=1,next=evaluate(trial.clone().sub(step))
    while(next.miss.lengthSq()>=f.lengthSq()&&weight>1/128){
      weight*=.5
      next=evaluate(trial.clone().addScaledVector(step,-weight))
    }
    if(next.miss.lengthSq()>=f.lengthSq())break
    trial.addScaledVector(step,-weight)
    result=next
  }
  return result
}

export class TorchPlan {
  displacement:Vector3
  start:Vector3
  end:Vector3
  peak:number
  duration:number
  burnTime:number
  coastTime:number
  brakeTime:number
  lag:number
  residual:number
  private segments:Burn[]
  constructor(displacement:Vector3,start:Vector3,end:Vector3,throttle:number) {
    this.start=start.clone()
    this.end=end.clone()
    this.displacement=displacement.clone()
    const v=velocity(start),stationary=!throttle&&!v.lengthSq()
    const stopping=new Burn(start,end,-TORCH_G)
    // With the throttle closed the pilot can coast. Reserve the terminal braking maneuver.
    const wait=throttle||stationary?0:Math.max(0,(displacement.length()-stopping.x.length())/v.length())
    const drift=new Burn(start,start,0,wait)
    const target=displacement.clone().sub(drift.x)
    const {first,coast,last,miss,q}=solve(target,start,end,TORCH_G*(throttle||1))
    this.peak=q.length()
    this.residual=miss.length()
    this.burnTime=first.duration
    this.coastTime=wait+coast.duration
    this.brakeTime=last.duration
    this.segments=[drift,first,coast,last].filter(b=>b.duration>0)
    this.duration=stationary?Infinity:this.segments.reduce((sum,b)=>sum+b.duration,0)
    this.lag=this.segments.reduce((sum,b)=>sum+b.lag,0)
  }
  get valid(){return this.residual<=Math.max(1e-6,5e-13*this.displacement.length())}
  sample(time:number,residual=0) {
    const left=this.duration-time+residual
    if(!isFinite(this.duration)||time<=0)return {q:this.start.clone(),offset:new Vector3(),toGo:this.displacement.clone(),acceleration:this.duration===Infinity?0:this.segments[0]?.acceleration??0,proper:time/gamma(this.start)}
    if(left<=0)return {q:this.end.clone(),offset:this.displacement.clone(),toGo:new Vector3(),acceleration:0,proper:this.duration-this.lag}
    const reverse=left<time,delta=new Vector3()
    let t=reverse?left:time-residual,lag=0
    for(let k=0;k<this.segments.length;k++){
      const arc=this.segments[reverse?this.segments.length-1-k:k]
      if(t<=arc.duration){
        const step=arc.sample(t,reverse)
        delta.add(step.x)
        const other=this.displacement.clone().sub(delta)
        lag+=step.lag
        return {q:step.q,offset:reverse?other:delta,toGo:reverse?delta:other,acceleration:arc.acceleration,proper:time-(reverse?this.lag-lag:lag)}
      }
      delta.add(arc.x)
      t-=arc.duration
      lag+=arc.lag
    }
    throw new Error('No segment for the requested transfer time')
  }
  // Look backward along the approach without subtracting nearly equal absolute epochs.
  timeWithin(distance:number) {
    if(!isFinite(this.duration)||distance<=0||distance>=this.displacement.length())return 0
    let lo=0,hi=this.duration/2
    for(let i=0;i<60;i++) {
      const mid=(lo+hi)/2
      if(this.sample(this.duration,mid).toGo.length()<distance)lo=mid
      else hi=mid
    }
    return hi
  }

  // Integrate tiny delays per segment. Absolute clock differences lose precision during multi-million-year flights.
  motionDelay(time:number,residual:number,elapsed:number,q:Vector3) {
    if(!isFinite(this.duration)||!elapsed)return 0
    let left=elapsed,lag=0,start=q
    for(const b of this.segments) {
      if(time-residual>=b.duration){time-=b.duration;continue}
      const seconds=Math.min(left,b.duration-time+residual)
      const end=start.clone().addScaledVector(b.b.clone().sub(b.a),seconds/b.duration)
      lag+=integral(start,end,seconds).lag
      left-=seconds
      if(left<=0)break
      time=residual=0
      start=b.b
    }
    return lag
  }
}

// Re-solve from the exact remaining vector when the pilot changes thrust. Braking retains priority.
export class Torch {
  plan:TorchPlan
  length:number
  seconds:number
  time=0
  q:Vector3
  acceleration=0
  private command:number
  private residual=0
  private origin=new Vector3()
  offset=new Vector3()
  toGo:Vector3
  constructor(d:Vector3,start:Vector3,end:Vector3,seconds:number,throttle:number) {
    this.toGo=d.clone()
    this.q=start.clone()
    this.length=d.length()
    this.seconds=seconds
    this.plan=new TorchPlan(d,start,end,throttle)
    this.command=throttle
    this.acceleration=this.plan.sample(0).acceleration
  }
  get remaining(){return this.plan.duration-this.time+this.residual}
  get traveled(){return this.offset.length()}
  setThrottle(throttle:number) {
    if(throttle===this.command||this.acceleration<0)return false
    const plan=new TorchPlan(this.toGo,this.q,this.plan.end,throttle)
    if(!plan.valid)return false
    this.origin.copy(this.offset)
    this.command=throttle
    this.plan=plan
    this.time=this.residual=0
    return true
  }
  advance(dt:number) {
    const finished=this.remaining<=dt+Math.min(1e-8,dt*1e-12)
    const elapsed=finished?this.remaining:dt
    const lag=this.plan.motionDelay(this.time,this.residual,elapsed,this.q)
    const corrected=elapsed-this.residual
    const next=finished?this.plan.duration:this.time+corrected
    this.residual=finished?0:(next-this.time)-corrected
    this.time=next
    const now=this.plan.sample(this.time,this.residual)
    this.acceleration=now.acceleration
    this.q=now.q
    this.offset.copy(this.origin).add(now.offset)
    this.toGo.copy(now.toGo)
    return {...now,offset:this.offset,elapsed,proper:elapsed-lag,lag,finished}
  }
}
