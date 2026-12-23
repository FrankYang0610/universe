import { Vector3 } from 'three'
import { CABIN_KM, clamp, DEG, EARTH_R, forward, LAUNCH_HDG, NORTH_POLE, RAD, smooth, C } from './universe.ts'
import { EARTH_GM, G0, OMEGA, relativeVelocity, Worldline } from './spacetime.ts'

// Rocket and atmospheric forces in SI. Guidance estimates radial acceleration in km/s².
export const DRY = 15500, TANK = 109000, BOOST = 411000, CASING = 28000, INITIAL = DRY + TANK + BOOST + CASING
const spin = NORTH_POLE.clone().multiplyScalar(OMEGA)
const densityProfile = [[0,1.225],[5,.7361],[10,.4135],[15,.1948],[20,.08891],[25,.04008],[30,.01841],[40,.003996],[50,.001027],[60,.0003097],[70,.00008283],[80,.00001846],[90,.000003416],[100,.00000056],[120,.000000022],[150,2.08e-9],[200,2.54e-10],[300,1.92e-11],[500,5.21e-13],[800,1.17e-14]]

export function density(altitude:number) {
  const km = Math.max(0, altitude)
  for (let i=1;i<densityProfile.length;i++) {
    const [h2,rho2]=densityProfile[i]
    if(km>h2)continue
    const [h1,rho1]=densityProfile[i-1]
    return rho1*Math.pow(rho2/rho1,(km-h1)/(h2-h1))
  }
  return 0
}

export class Booster {
  motion:Worldline
  normal:Vector3
  horizontal=forward(LAUNCH_HDG,0)
  axis:Vector3
  demand:Vector3
  thrustAxis:Vector3
  constructor(motion:Worldline) {
    this.motion=motion
    this.normal=motion.x.clone().normalize()
    this.axis=this.normal.clone().cross(this.horizontal).normalize()
    this.demand=this.normal.clone()
    this.thrustAxis=this.normal.clone()
  }
  clone() {
    const copy=Object.assign(new Booster(this.motion),this)
    copy.motion=this.motion.clone()
    for(const key of ['normal','horizontal','axis','demand','thrustAxis'] as const)copy[key]=this[key].clone()
    return copy
  }
  mainFuel=TANK
  firstFuel=BOOST
  attached=true
  lit=true
  cutoff=false
  pressure=0
  tankPressure=315
  relief=0
  vented=0
  load=1
  acceleration=0
  thrustN=0
  climb=0
  speed=0
  throttle=0
  age=0
  stageTime=-1
  targetAltitude=195
  get mass(){return DRY + this.mainFuel + (this.attached ? CASING + this.firstFuel:0)}
  get altitude(){return this.motion.x.length()-EARTH_R-CABIN_KM}
  get propellant(){return (this.mainFuel+this.firstFuel)/(TANK+BOOST)}
  get pitch(){return Math.asin(clamp(this.thrustAxis.dot(this.normal),-1,1))*DEG}
  get airVelocity(){
    const {velocity,lapse}=this.motion.local
    return relativeVelocity(velocity,spin.clone().cross(this.motion.x).divideScalar(lapse))
  }

  // The regulated tank and vent are a simplified engineering model. Pressure is kPa, flow is kg/s and the valve latches for three seconds.
  regulate(dt:number) {
    if(this.relief===0&&Math.abs(this.tankPressure-315)<.001)return
    const open=Math.min(this.relief,dt),stage=this.attached?'firstFuel':'mainFuel'
    this.relief=Math.max(0,this.relief-dt)
    const initial=this.tankPressure
    this.tankPressure=160+(initial-160)*Math.exp(-open*.49)
    const loss=Math.min(this[stage],(initial-this.tankPressure)*.17)
    this[stage]-=loss;this.vented+=loss
    this.tankPressure=315+(this.tankPressure-315)*Math.exp(-(dt-open)*.18)
  }

  separate() {
    if (!this.attached) return
    this.attached=false
    this.firstFuel=0
    this.stageTime=this.age
    this.throttle=this.thrustN=0
  }

  private pitchProgram() {
    // Pitch from local horizontal. The service module keeps the cabin view near the local horizon.
    const t=this.age
    if(this.attached)return 90-3*smooth(6,16,t)-39*smooth(12,99,t)-37*smooth(62,165,t)
    const h=this.altitude, {x,w}=this.motion, {rate}=this.motion.local
    const vr=w.dot(this.normal)*rate, transverse=w.clone().cross(this.normal).length()
    const gravity=rate**2*(EARTH_GM/x.lengthSq()*(1+3*(transverse/C)**2)-transverse**2/x.length())
    const available=1200/this.mass
    // Cubic terminal guidance targets zero vertical rate at the selected circularization height.
    const remaining=Math.max(32,245-(t-this.stageTime))
    const correction=6*(this.targetAltitude-h)/(remaining*remaining)-4*vr/remaining
    return Math.asin(clamp((gravity+correction)/available,-.55,.91))*DEG
  }

  update(dt:number, command:number, coupled:boolean, pitchOffset:number, yawOffset:number) {
    const {x,local}=this.motion
    const proper=dt*local.rate
    this.age+=proper
    this.normal.copy(x).normalize()
    this.horizontal.crossVectors(this.axis,this.normal).normalize()
    const alt=this.altitude, rho=density(alt)
    const relative=this.airVelocity
    const speed=relative.length()*1000
    this.pressure=.0005*rho*speed*speed
    const mach=speed/Math.max(292,340-4*Math.min(alt,12))
    const dragArea=10.8*(.26 + .29*Math.exp(-((mach-1.08)**2)/.105)+.105*smooth(1.1,2.2,mach))
    const liftOff=this.attached
    const vacuum=1-Math.exp(-Math.max(alt,0)/7.2)
    const isp=liftOff ? 286+34*vacuum : 371
    const exhaust=G0*isp
    const maxFlow=liftOff?2830:1200000/exhaust
    const qLimit=coupled ? 1-.46*smooth(27,39,this.pressure):1
    let demand=this.lit && !this.cutoff ? Math.min(command, qLimit, 4*G0*this.mass/(exhaust*maxFlow)):0
    if(!liftOff && this.age-this.stageTime<2.5)demand=0
    if(!liftOff && coupled && local.velocity.length()>=Math.sqrt(EARTH_GM/(x.length()-2*EARTH_GM/C**2)) && this.altitude>130) {
      this.cutoff=true
      demand=0
    }
    this.throttle+=(demand-this.throttle)*(1-Math.exp(-proper*6.5))
    const fuel=liftOff?this.firstFuel:this.mainFuel
    const burned=Math.min(fuel,this.throttle*maxFlow*proper)
    const mass=this.mass-burned*.5
    this.thrustN=burned*exhaust/proper
    if(liftOff)this.firstFuel-=burned
    else this.mainFuel-=burned
    const pitch=clamp(this.pitchProgram()+pitchOffset,-85,103)*RAD
    this.demand.copy(this.horizontal).applyAxisAngle(this.normal,-yawOffset*RAD).multiplyScalar(Math.cos(pitch)).addScaledVector(this.normal,Math.sin(pitch))
    this.thrustAxis.lerp(this.demand,1-Math.exp(-proper*1.64)).normalize()
    const force=this.thrustAxis.clone().multiplyScalar(this.thrustN).addScaledVector(relative.normalize(),-this.pressure*1000*dragArea)
    this.load=force.length()/mass/G0
    const before=this.motion.coordinateVelocity
    this.motion.advance(dt,force.divideScalar(mass*1000))
    this.acceleration=this.motion.coordinateVelocity.sub(before).dot(this.normal)*1000/dt
    this.climb=this.motion.coordinateVelocity.dot(x.clone().normalize())*1000
    this.speed=this.airVelocity.length()
  }
}
