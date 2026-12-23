import { Vector3 } from 'three'
import { C, earth, PAD, SGR_GM, SOLAR_GM, type Body } from './universe.ts'

// Kilometres, seconds, areal Schwarzschild coordinates and a static orthonormal tetrad at the observer.
export const C2 = C * C, EARTH_GM = 398600.435507, OMEGA = 7.292115e-5, G0 = 9.80665
const masses: Record<string,number> = {
  Sun:SOLAR_GM, Mercury:22031.868551, Venus:324858.592, Earth:EARTH_GM, Moon:4902.800118, Mars:42828.375816,
  Jupiter:126712764.1, Saturn:37940584.8418, Uranus:5794556.4, Neptune:6836527.10058, Pluto:975.5,
  'Ross 248':SOLAR_GM*.13, 'Sagittarius A*':SGR_GM
}
export const gravityOf = (body:Body|null) => body ? masses[body.name] ?? 0 : 0
export const lapseAt = (r:number, mu:number) => mu ? Math.sqrt(1-2*mu/(C2*r)) : 1
export const gammaFromBeta = (beta:number) => {
  if(!(Math.abs(beta)<1))throw new RangeError('Local speeds must be timelike')
  return 1 / Math.sqrt((1-beta)*(1+beta))
}

// A source direction points from the observer to the emitter, opposite to photon propagation.
// Changing the sign of beta reverses the boost. The frequency ratio is measured in the new frame.
export function boostRay(direction:Vector3, beta:Vector3) {
  const gamma=gammaFromBeta(beta.length()), b=direction.dot(beta)
  const frequency=gamma*(1+b)
  const ray=direction.clone().addScaledVector(beta,gamma*(1+gamma*b/(1+gamma))).divideScalar(frequency)
  return { ray, frequency }
}

// Transform a physical three-velocity to the frame of the moving atmosphere.
export function relativeVelocity(velocity:Vector3, frame:Vector3) {
  const g=gammaFromBeta(frame.length()/C), dot=frame.dot(velocity)/C2
  return velocity.clone().divideScalar(g).addScaledVector(frame,g*dot/(g+1)-1).divideScalar(1-dot)
}

// Keep the two delays as independent small quantities. Subtracting nearly equal accumulated clock readings loses nanoseconds.
export class Clocks {
  coordinate=0
  proper=0
  gravity=0
  motion=0
  private residual={coordinate:0,proper:0,gravity:0,motion:0}
  get lag(){return this.gravity+this.motion}
  private accumulate(clock:keyof Clocks['residual'],increment:number){
    const adjusted=increment-this.residual[clock],next=this[clock]+adjusted
    this.residual[clock]=(next-this[clock])-adjusted
    this[clock]=next
  }
  advance(dt:number,gravity=0,motion=0) {
    this.accumulate('coordinate',dt)
    this.accumulate('proper',dt-gravity-motion)
    this.accumulate('gravity',gravity)
    this.accumulate('motion',motion)
  }
  clone(){
    const copy=Object.assign(new Clocks(),this)
    copy.residual={...this.residual}
    return copy
  }
}

export interface State { x:Vector3, w:Vector3 }
export function observer(x:Vector3,w:Vector3,mu:number) {
  const r=x.length(), n=x.clone().divideScalar(r||1)
  const compact=mu?2*mu/(r*C2):0
  const lapse=Math.sqrt(1-compact)
  if(!(lapse>0))throw new RangeError('Static observer outside the Schwarzschild chart')
  const gravity=compact/(1+lapse)
  const q=w.clone().addScaledVector(n,w.dot(n)*gravity/lapse)
  const scaled=q.lengthSq()/C2, gamma=Math.sqrt(1+scaled)
  const velocity=q.clone().divideScalar(gamma)
  const rate=lapse/gamma, motion=lapse*scaled/(gamma*(gamma+1))
  return { n, lapse, q, gamma, velocity, rate, gravity, motion, beta:velocity.clone().divideScalar(C) }
}

export function fromLocalVelocity(x:Vector3, velocity:Vector3, mu:number) {
  const n=x.clone().normalize(), lapse=lapseAt(x.length(),mu)
  return velocity.clone().addScaledVector(n,(lapse-1)*n.dot(velocity)).multiplyScalar(gammaFromBeta(velocity.length()/C))
}

// Convert a spatial coordinate derivative with the shift removed to dx/dτ in the static chart.
export function fromCoordinateVelocity(x:Vector3,v:Vector3,mu:number) {
  const n=x.clone().normalize(),lapse=lapseAt(x.length(),mu)
  const local=v.clone().addScaledVector(n,v.dot(n)*(1/lapse-1)).divideScalar(lapse)
  return v.clone().multiplyScalar(gammaFromBeta(local.length()/C)/lapse)
}

// For a geodesic, dx/dτ = w and dw/dτ is a central acceleration with the exact angular momentum term.
// A commanded proper acceleration is specified in an instantaneously comoving, rotation-free boost of the static basis.
function derivative(x:Vector3,w:Vector3,mu:number,force?:Vector3) {
  const local=observer(x,w,mu), {n,lapse,q,gamma,rate}=local
  const transverse=w.clone().cross(n).lengthSq()
  const dw=mu?n.clone().multiplyScalar(-mu/x.lengthSq()*(1+3*transverse/C2)):new Vector3()
  if(force) {
    const a=force.clone().addScaledVector(q,q.dot(force)/(C2*(gamma+1)))
    a.addScaledVector(n,(lapse-1)*n.dot(a))
    dw.add(a)
  }
  return { dx:w.clone().multiplyScalar(rate),dw:dw.multiplyScalar(rate),gravity:local.gravity,motion:local.motion }
}

// Integrate in coordinate seconds. All stages sample the same metric for motion and both clock contributions.
export function propagate(state:State,dt:number,mu:number,clocks?:Clocks,force?:Vector3) {
  const {x,w}=state
  const one=derivative(x,w,mu,force)
  const stage=(k:typeof one,h:number)=>derivative(x.clone().addScaledVector(k.dx,h),w.clone().addScaledVector(k.dw,h),mu,force)
  const two=stage(one,dt/2),three=stage(two,dt/2),four=stage(three,dt)
  const h=dt/6
  x.addScaledVector(one.dx,h).addScaledVector(two.dx,2*h).addScaledVector(three.dx,2*h).addScaledVector(four.dx,h)
  w.addScaledVector(one.dw,h).addScaledVector(two.dw,2*h).addScaledVector(three.dw,2*h).addScaledVector(four.dw,h)
  clocks?.advance(dt,h*(one.gravity+2*two.gravity+2*three.gravity+four.gravity),h*(one.motion+2*two.motion+2*three.motion+four.motion))
}

// The mutable state always uses a body-centred offset, or flat geocentric coordinates between gravity wells.
export class Worldline implements State {
  anchor:Body|null=earth
  x=PAD.clone()
  w=fromLocalVelocity(PAD,new Vector3(-PAD.y,PAD.x,0).multiplyScalar(OMEGA/lapseAt(PAD.length(),EARTH_GM)),EARTH_GM)
  clocks=new Clocks()
  field=1
  private carry=new Vector3()
  get mu(){return gravityOf(this.anchor)*this.field}
  get position(){return this.anchor?this.x.clone().add(this.anchor.position):this.x.clone()}
  get local(){return observer(this.x,this.w,this.mu)}
  get velocity(){return this.local.velocity}
  get coordinateVelocity(){return this.w.clone().multiplyScalar(this.local.rate)}
  set(anchor:Body|null,x:Vector3,w:Vector3,field=1) {
    this.field=field
    this.carry.set(0,0,0)
    this.anchor=anchor
    this.x.copy(x)
    this.w.copy(w)
  }
  clone() {
    const copy=new Worldline()
    copy.set(this.anchor,this.x,this.w,this.field)
    copy.clocks=this.clocks.clone()
    copy.carry.copy(this.carry)
    return copy
  }
  // Keep sub-ULP translations between ticks. In the Local Group an absolute coordinate
  // can have a spacing of thousands of kilometres while a pilot tick moves only metres.
  translate(delta:Vector3) {
    const step=delta.clone().sub(this.carry)
    const next=this.x.clone().add(step)
    this.carry.copy(next).sub(this.x).sub(step)
    this.x.copy(next)
  }
  advance(dt:number,force?:Vector3) {
    if(this.anchor||force)propagate(this,dt,this.mu,this.clocks,force)
    else {
      const local=this.local
      this.translate(local.velocity.multiplyScalar(dt))
      this.clocks.advance(dt,0,dt*local.motion)
    }
  }
}
