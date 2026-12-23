import { Vector3 } from 'three'
import { boundaryDistance, clamp, GROUP_CENTER, GROUP_RADIUS, type Body, type Leg } from './universe.ts'
import { C2, fromCoordinateVelocity, gravityOf, observer, type State, type Worldline } from './spacetime.ts'
import { Encounter } from './geodesic.ts'

// Express each endpoint in its own body frame. One kilometre can be much smaller than
// the spacing between two representable geocentric positions near another galaxy.
export class Endpoint {
  anchor:Body|null
  x:Vector3
  v:Vector3
  a:Vector3
  constructor(anchor:Body|null,state:State) {
    this.anchor=anchor
    this.x=state.x.clone()
    const mu=gravityOf(anchor),{n,rate,lapse}=observer(this.x,state.w,mu)
    this.v=state.w.clone().multiplyScalar(rate)
    this.a=new Vector3()
    if(mu) {
      const transverse=state.w.clone().cross(n).lengthSq()
      const g=mu/this.x.lengthSq()
      this.a.copy(n).multiplyScalar(-g*(1+3*transverse/C2)*rate*rate)
      this.a.addScaledVector(this.v,2*g*n.dot(this.v)/(C2*lapse*lapse))
    }
  }
  get position(){return this.anchor?this.x.clone().add(this.anchor.position):this.x.clone()}

  // A finite interval matches the local geodesic to the translating warp frame.
  // Positive seconds point away from the start, negative seconds back from arrival.
  drift(seconds:number,window:number) {
    const u=clamp(Math.abs(seconds)/window),t=Math.sign(seconds)*window*u
    const field=(1-u)**3*(1+3*u+6*u*u)
    const offset=this.v.clone().multiplyScalar(t*(1-2.5*u**3+3*u**4-u**5)).addScaledVector(this.a,t*t*(.5-1.5*u*u+1.6*u**3-.5*u**4))
    const velocity=this.v.clone().multiplyScalar(field).addScaledVector(this.a,t*(1-u)**3*(1+3*u))
    return {offset,velocity,field}
  }
  place(motion:Worldline,offset:Vector3,velocity:Vector3,field:number) {
    const anchor=field>0?this.anchor:null
    const x=anchor?this.x.clone().add(offset):this.position.add(offset)
    motion.set(anchor,x,fromCoordinateVelocity(x,velocity,gravityOf(anchor)*field),field)
  }
}

export class Track {
  start:Endpoint
  end:Endpoint
  encounter:Encounter|null=null
  direction:Vector3
  exitsGroup:boolean
  length:number
  constructor(start:Worldline,leg:Leg,bound=false,periapsisFactor=1) {
    this.start=new Endpoint(start.anchor,start)
    const from=start.position,dir=leg.fix.clone().sub(from).normalize()
    const body=leg.target
    this.exitsGroup=body.kind==='waypoint'||leg.fix.distanceTo(GROUP_CENTER)>=GROUP_RADIUS
    if(this.exitsGroup){
      const x=body.kind==='waypoint'?leg.fix:from.clone().addScaledVector(dir,boundaryDistance(from,dir))
      this.end=new Endpoint(null,{x,w:new Vector3()})
    }else if(gravityOf(body)){
      const b=leg.fix.clone().sub(body.position).multiplyScalar(periapsisFactor)
      const arc=this.encounter=new Encounter(body,body.position.clone().sub(from),b,bound)
      this.end=new Endpoint(body,arc.state(0))
    }else{
      // The survey has no invented point-mass potential. Retain a small, finite inertial drift.
      const radial=leg.fix.clone().sub(body.position).normalize()
      const tangent=dir.clone().addScaledVector(radial,-dir.dot(radial)).normalize()
      if(tangent.lengthSq()<.5)tangent.copy(dir)
      const v=tangent.multiplyScalar(body.kind==='galaxy'?2400:60)
      this.end=new Endpoint(null,{x:leg.fix,w:fromCoordinateVelocity(leg.fix,v,0)})
    }
    const vector=this.end.position.sub(from)
    this.length=vector.length()
    this.direction=vector.normalize()
  }
  get from(){return this.start.position}
  get destination(){return this.end.position}
  get entry(){return this.end.x}
}
