import { Vector3 } from 'three'
import { clamp, DEG, NORTH_POLE, sgrA, UP, type Body } from './universe.ts'
import { C2, gravityOf, observer, type State } from './spacetime.ts'

// Darwin's relativistic anomaly χ has regular derivatives at both turning points.
// P here is a length, unlike the dimensionless p = P / (GM/c²) used in many papers.
export class Geodesic {
  mu:number
  P:number
  e:number
  m:number
  h:number
  energy:number
  constructor(mu:number,P:number,e:number) {
    this.mu=mu
    this.P=P
    this.e=e
    this.m=mu/C2
    const denominator=P-this.m*(3+e*e)
    if(!(P>this.m*(6+2*e) && denominator>0))throw new RangeError('No exterior scattering or stable bound branch')
    this.h=P*Math.sqrt(mu/denominator)
    this.energy=Math.sqrt(1+this.m*(e*e-1)*(P-4*this.m)/(P*denominator))
  }
  radius(chi:number){return this.P/(1+this.e*Math.cos(chi))}
  azimuthRate(chi:number){return 1/Math.sqrt(1-this.m*(6+2*this.e*Math.cos(chi))/this.P)}
  rates(chi:number) {
    const r=this.radius(chi), phi=this.azimuthRate(chi), compact=2*this.m/r
    const proper=r*r*phi/this.h, time=proper*this.energy/(1-compact)
    const radial=this.h*this.e*Math.sin(chi)/(this.P*phi)
    const u2=(radial**2/(1-compact)+(this.h/r)**2)/C2
    const grav=time*compact/(1+Math.sqrt(1-compact)), kinetic=proper*u2/(1+Math.sqrt(1+u2))
    return { phi,time,grav,kinetic }
  }
  integrate(a:number,b:number) {
    const left=this.rates(a),mid=this.rates((a+b)/2),right=this.rates(b)
    const integral=(key:keyof typeof left)=>(b-a)/6*(left[key]+4*mid[key]+right[key])
    return {phi:integral('phi'),time:integral('time'),grav:integral('grav'),kinetic:integral('kinetic')}
  }
  angle(a:number,b:number) {
    const count=Math.max(1,Math.ceil(Math.abs(b-a)*12)),step=(b-a)/count
    let sum=0
    for(let i=0;i<count;i++){
      const x=a+i*step
      sum+=step/6*(this.azimuthRate(x)+4*this.azimuthRate(x+step/2)+this.azimuthRate(x+step))
    }
    return sum
  }
  point(chi:number,phi:number,radial:Vector3,tangent:Vector3) {
    const n=radial.clone().multiplyScalar(Math.cos(phi)).addScaledVector(tangent,Math.sin(phi))
    const t=tangent.clone().multiplyScalar(Math.cos(phi)).addScaledVector(radial,-Math.sin(phi))
    const r=this.radius(chi), dr=this.h*this.e*Math.sin(chi)/(this.P*this.azimuthRate(chi))
    return {x:n.clone().multiplyScalar(r), w:t.multiplyScalar(this.h/r).addScaledVector(n,dr)}
  }
}

type Integral = ReturnType<Geodesic['integrate']>
const add=(a:Integral,b:Integral)=>({phi:a.phi+b.phi,time:a.time+b.time,grav:a.grav+b.grav,kinetic:a.kinetic+b.kinetic})

// A computed encounter only fixes the injection boundary. Position, direction and clock rates then follow a timelike geodesic.
export class Encounter {
  body:Body
  orbit:Geodesic
  radial:Vector3
  tangent:Vector3
  periapsis:number
  duration:number
  closestTime:number
  rate:number
  private table:Integral[]=[{time:0,phi:0,grav:0,kinetic:0}]
  private start:number
  private step:number
  constructor(body:Body,entryOffset:Vector3,aimOffset:Vector3) {
    this.body=body
    const d=entryOffset.length(),e=body===sgrA?1.4:3.8
    const rp=this.periapsis=Math.min(aimOffset.length(),d*.985)
    if(rp<=body.radius)throw new RangeError('Periapsis below the surface')
    const curve=this.orbit=new Geodesic(gravityOf(body),rp*(1+e),e)
    this.start=-Math.acos(clamp((curve.P/d-1)/e,-1,1))
    const end=Math.acos((curve.P/(1.65*rp)-1)/e)
    const count=1024
    this.step=(end-this.start)/count
    for(let i=0;i<count;i++){
      const a=this.start+i*this.step
      this.table.push(add(this.table[i],curve.integrate(a,a+this.step)))
    }
    const k=Math.floor(-this.start/this.step)
    const peri=add(this.table[k],curve.integrate(this.start+k*this.step,0))
    this.closestTime=peri.time
    this.duration=this.table[count].time
    this.rate=this.duration/(body===sgrA?26:12.5)
    const n=entryOffset.clone().normalize()
    const t=aimOffset.clone().addScaledVector(n,-aimOffset.dot(n))
    if(t.lengthSq()<1e-12)t.crossVectors(n,Math.abs(n.z)>.9?UP:NORTH_POLE)
    t.normalize()
    this.radial=n.clone().multiplyScalar(Math.cos(peri.phi)).addScaledVector(t,Math.sin(peri.phi))
    this.tangent=t.multiplyScalar(Math.cos(peri.phi)).addScaledVector(n,-Math.sin(peri.phi))
  }
  state(seconds:number) {
    const time=clamp(seconds,0,this.duration)
    let lo=0,hi=this.table.length-1
    while(hi-lo>1) {
      const mid=(lo+hi)>>1
      if(this.table[mid].time>time)hi=mid
      else lo=mid
    }
    const a=this.start+this.step*lo,base=this.table[lo],dt=time-base.time
    let chi=a+this.step*dt/(this.table[hi].time-base.time)
    for(let k=0;k<2;k++)chi+=(dt-this.orbit.integrate(a,chi).time)/this.orbit.rates(chi).time
    const integral=add(base,this.orbit.integrate(a,chi))
    const phi=integral.phi-this.angleAtPeriapsis
    const {x,w}=this.orbit.point(chi,phi,this.radial,this.tangent)
    return {x,w,phi,chi,grav:integral.grav,kinetic:integral.kinetic,velocity:observer(x,w,this.orbit.mu).velocity}
  }
  private get angleAtPeriapsis(){
    const i=Math.floor(-this.start/this.step)
    return this.table[i].phi+this.orbit.integrate(this.start+i*this.step,0).phi
  }
}

// Recover the radial potential from a live state. H = r × dx/dτ and c²(E²−1) are computed without subtracting two rest energies.
export function invariants({x,w}:State,mu:number) {
  const r=x.length(),h=x.clone().cross(w)
  const excess=w.lengthSq()-2*mu/r*(1+h.lengthSq()/(C2*r*r))
  return {h,excess}
}

export function elements(state:State,body:Body) {
  const {x,w}=state,mu=gravityOf(body),m=mu/C2,{h,excess}=invariants(state,mu)
  const H=h.length(),r=x.length(),radial=x.clone().normalize(),tangent=h.clone().normalize().cross(radial)
  const inclination=Math.acos(clamp(h.z/Math.max(H,1e-30),-1,1))*DEG
  const base={h,excess,inclination,radial,tangent}
  const invalid={...base,curve:null,chi:0,periapsis:-body.radius,apoapsis:Infinity,period:Infinity}
  if(!(mu>0&&H>0))return invalid
  // Solve P²/(H²/μ) − P + m(3+e²) = 0. Recover e sin χ from radial velocity, even for an almost circular orbit.
  const p=H*H/mu,k=radial.dot(w)/H
  let P=p
  for(let i=0;i<16;i++){
    const factor=1-4*m/P-2*m/r
    if(factor<=0)return invalid
    const X=P/r-1,Y2=(P*k)**2/factor
    const f=P*P/p-P+m*(3+X*X+Y2)
    const slope=2*P/p-1+m*(2*X/r+Y2*(2/P-4*m/(P*P*factor)))
    if(!(slope>0))return invalid
    P-=f/slope
    if(Math.abs(f)<1e-14*P)break
  }
  const a=P/r-1,b=k*P/Math.sqrt(1-4*m/P-2*m/r),e=Math.hypot(a,b)
  if(!(P>m*(6+2*e)&&P>m*(3+e*e))||Math.abs(P*P/p-P+m*(3+e*e))>1e-10*P)return invalid
  const curve=new Geodesic(mu,P,e),chi=Math.atan2(b,a)
  const periapsis=P/(1+e)-body.radius,apoapsis=e>=1?Infinity:P/(1-e)-body.radius
  let period=Infinity
  if(e<1) {
    period=0
    const n=96,step=Math.PI/n
    for(let i=0;i<n;i++)period+=2*curve.integrate(i*step,(i+1)*step).time
  }
  return {...base,curve,chi,periapsis,apoapsis,period}
}

// Sample by anomaly, so the display resolves periapsis even on a fast escape.
export function orbitPath(state:State,body:Body,count=144,reverse=false) {
  const {curve,chi,radial,tangent}=elements(state,body)
  const points=[state.x.clone()]
  if(!curve)return points
  const step=(reverse?-1:1)*2*Math.PI/count
  let phi=0
  for(let i=1;i<=count;i++){
    const a=chi+i*step,r=curve.radius(a)
    if(r<=body.radius||r>state.x.length()*20)break
    phi+=curve.integrate(a-step,a).phi
    points.push(radial.clone().multiplyScalar(r*Math.cos(phi)).addScaledVector(tangent,r*Math.sin(phi)))
  }
  return points
}
