import { clamp } from './universe.ts'

// Integrate the quintic explicitly. Its value, slope and curvature match both plateaus.
const rise=(u:number)=>u**3*(10+u*(-15+6*u))
function area(time:number,width:number) {
  if(time>=width)return time-width*.5
  const u=time/width
  return width*u**4*(2.5+u*(u-3))
}

// Keep the existing coordinate clock derivative when the pilot leaves a compressed orbit
// or the booster hands over to alignment. Only scheduling changes, never the orbit itself.
export class RateTaper {
  private target=1
  private excess=0
  private elapsed=0
  private width=1.35
  get rate(){return this.target+this.excess*(1-rise(clamp(this.elapsed/this.width)))}
  start(rate:number,target=1){this.target=target;this.excess=rate-target;this.elapsed=0}
  step(dt:number,automatic:boolean) {
    const a=this.elapsed,b=this.elapsed+=dt
    if(!automatic)return dt
    if(a>=this.width)return this.target*dt
    return this.target*dt+this.excess*(dt-area(b,this.width)+area(a,this.width))
  }
}

// Symmetric beta density and its normalized integral on a finite pilot-time interval.
// Evaluate the shorter tail directly even when the full duration is millions of years.
class Pulse {
  private n:number
  private factor=1
  private width:number
  constructor(width:number,n:number) {
    this.width=width;this.n=n
    for(let i=1;i<=n;i++)this.factor*=2*(2*i+1)/i
  }
  rate(t:number) {
    const u=clamp(t/this.width)
    return this.factor*(u*(1-u))**this.n/this.width
  }
  integral(t:number) {
    const u=clamp(t/this.width)
    if(u===0||u===1)return u
    const w=u>.5?1-u:u,n=this.n
    let sum=0,term=1
    for(let k=0;k<=n;k++){
      sum+=term/(n+k+1)
      term*=-w*(n-k)/(k+1)
    }
    const tail=this.factor*w**(n+1)*sum
    return u>.5?1-tail:tail
  }
}

// Convert pilot seconds to coordinate seconds. The positive rate reaches 1× at either
// handoff, except for an orbit which keeps running, and a replan which inherits the old rate.
export class Playback {
  duration:number
  budget:number
  private mode:'pass'|'orbit'|'transfer'
  private pilot=0
  private cruise:Pulse
  private final:Pulse|null=null
  private lead=0
  private span=0
  private ramp:number
  private initial:number
  private surplus:number
  private detached=false
  constructor(duration:number,seconds:number,mode:'pass'|'orbit'|'transfer',initialRate=1,approachTime=0) {
    if(!(duration>0&&seconds>0&&isFinite(duration)))throw new RangeError('Playback needs a finite positive interval')
    this.duration=duration
    this.budget=Math.min(duration,seconds)
    this.mode=mode
    this.initial=mode==='transfer'&&duration>this.budget?Math.max(0,initialRate-1):0
    this.ramp=Math.min(1.35,this.budget/4,this.initial?1.6*(duration-this.budget)/this.initial:Infinity)
    this.surplus=duration-this.budget-this.initial*this.ramp/2
    // Larger exponents resolve the first and last seconds even on a million-year coast.
    const degree=duration>1e12?9:duration>1e9?6:4
    this.cruise=new Pulse(this.budget,degree)
    // A very long burn can compress the entire visible approach into less than a second.
    // Move some of the clock integral into an overlapping, slower terminal interval.
    const lead=Math.min(6,.28*this.budget),reserve=2*(approachTime-lead)
    if(mode==='transfer'&&reserve>0&&reserve<this.surplus*.75&&this.surplus*this.cruise.integral(lead)>reserve/2){
      this.lead=lead
      this.span=reserve
      this.surplus-=reserve
      this.cruise=new Pulse(this.budget-lead,degree)
      this.final=new Pulse(2*lead,3)
    }
  }
  private get plateau(){
    return this.mode==='orbit'?this.duration/this.budget:(this.duration-this.ramp)/(this.budget-this.ramp)
  }
  get rate() {
    const t=this.pilot,T=this.budget
    if(this.mode==='transfer'){
      const terminal=this.final?this.span*this.final.rate(t-T+2*this.lead):0
      return 1+this.initial*(1-rise(clamp(t/this.ramp)))+this.surplus*this.cruise.rate(t)+terminal
    }
    const edge=this.mode==='orbit'?t:Math.min(t,T-t)
    return 1+(this.plateau-1)*rise(clamp(edge/this.ramp))
  }
  private integral(t:number,reverse=false) {
    if(this.mode==='transfer'){
      const first=reverse?0:this.initial*(t-area(t,this.ramp))
      const main=this.surplus*this.cruise.integral(reverse?t-this.lead:t)
      const terminal=this.final?this.span*this.final.integral(reverse?t:t-this.budget+2*this.lead):0
      return t+first+main+terminal
    }
    return t+(this.plateau-1)*area(t,this.ramp)
  }
  step(dt:number,elapsed:number,left:number,automatic:boolean) {
    if(!automatic){this.detached=true;return Math.min(left,dt)}
    const orbit=this.mode==='orbit',T=this.budget
    if(this.detached){
      // Invert the monotone clock after real-time flight without skipping a physical interval.
      const reverse=!orbit&&elapsed>this.integral(T/2)
      let lo=0,hi=orbit?T+elapsed/this.plateau:T/2
      for(let i=0;i<56;i++){
        const mid=(lo+hi)/2
        if(this.integral(mid,reverse)<(reverse?left:elapsed))lo=mid
        else hi=mid
      }
      this.pilot=reverse?T-hi:hi
      this.detached=false
    }
    const a=this.pilot,b=this.pilot=orbit?a+dt:Math.min(T,a+dt)
    if(!orbit&&T-b<1e-10)return left
    if(orbit||b<=T/2)return Math.max(0,this.integral(b)-elapsed)
    // Use time remaining on the second half. Subtracting two absolute epochs can lose a whole tick.
    return Math.max(0,left-this.integral(T-b,true))
  }
}
