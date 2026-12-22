import { earthGM, gravityOf } from './encounter.ts'
import { Vector3 } from 'three'
import { CABIN_KM, clamp, DEG, earth, EARTH_R, forward, LAUNCH_HDG, NORTH_POLE, PAD, RAD, smooth } from './universe.ts'

// Geocentric inertial state in km and km/s. Aerodynamics and engines use SI units at the force boundary.
export const MU = earthGM, OMEGA = 7.292115e-5, G0 = 9.80665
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

// Both vectors must be relative to the same central body. Inclination is referred to the ICRF equator, and both apsides are heights above the body's reference radius.
export function orbit(position:Vector3, velocity:Vector3, body=earth) {
  const mu=gravityOf(body)
  const r=position.length(), h=new Vector3().crossVectors(position,velocity)
  const energy=.5*velocity.lengthSq()-mu/r
  const eVector=new Vector3().crossVectors(velocity,h).divideScalar(mu).addScaledVector(position,-1/r)
  const eccentricity=eVector.length(), p=h.lengthSq()/mu
  const periapsis=p/(1+eccentricity)-body.radius, apoapsis=energy>=0?Infinity:p/(1-eccentricity)-body.radius
  const inclination=Math.acos(clamp(h.z/Math.max(1.e-16,h.length()),-1,1))*DEG
  const period=energy<0?Math.PI*2*Math.sqrt((-mu/(2*energy))**3/mu):Infinity
  return { periapsis, apoapsis, inclination, eccentricity, energy, h, eVector, period, p }
}

export function ballisticPath(position:Vector3, velocity:Vector3, count=144, body=earth) {
  const {h,eVector,p,eccentricity}=orbit(position,velocity,body)
  if(h.lengthSq()<1e-12)return []
  const i=eccentricity<1.e-8?position.clone().normalize():eVector.normalize()
  const j=new Vector3().crossVectors(h.normalize(),i)
  const start=Math.atan2(position.dot(j),position.dot(i))
  const points:Vector3[]=[]
  for(let n=0;n<=count;n++) {
    const a=start+Math.PI*2*n/count, r=p/(1+eccentricity*Math.cos(a))
    if(r<=body.radius||r>position.length()*20)break
    points.push(i.clone().multiplyScalar(r*Math.cos(a)).addScaledVector(j,r*Math.sin(a)))
  }
  return points
}

export function gravitationalAcceleration(p:Vector3,mu=MU) {
  const r=p.length()
  return p.clone().multiplyScalar(-mu/(r*r*r))
}

export function coast(r:Vector3,v:Vector3,dt:number,mu=MU) {
  // Velocity Verlet is time reversible, with bounded energy error on a bound orbit.
  v.addScaledVector(gravitationalAcceleration(r,mu),dt*.5)
  r.addScaledVector(v,dt)
  v.addScaledVector(gravitationalAcceleration(r,mu),dt*.5)
}

export class Booster {
  r=PAD.clone()
  v=new Vector3().crossVectors(spin,PAD)
  normal=PAD.clone().normalize()
  horizontal=forward(LAUNCH_HDG,0)
  axis=new Vector3().crossVectors(this.normal,this.horizontal).normalize()
  demand=this.normal.clone()
  thrustAxis=this.normal.clone()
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
  get altitude(){return this.r.length()-EARTH_R-CABIN_KM}
  get propellant(){return (this.mainFuel+this.firstFuel)/(TANK+BOOST)}
  get pitch(){return Math.asin(clamp(this.thrustAxis.dot(this.normal),-1,1))*DEG}
  get apoapsis(){return orbit(this.r,this.v).apoapsis}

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
    const h=this.altitude, vr=this.v.dot(this.normal)
    const tangential=this.v.clone().addScaledVector(this.normal,-vr).length()
    const gravity=MU/this.r.lengthSq()-tangential*tangential/this.r.length()
    const available=1200/this.mass
    // Cubic terminal guidance targets zero vertical rate at the selected circularization height.
    const remaining=Math.max(32,245-(t-this.stageTime))
    const correction=6*(this.targetAltitude-h)/(remaining*remaining)-4*vr/remaining
    return Math.asin(clamp((gravity+correction)/available,-.55,.91))*DEG
  }

  update(dt:number, command:number, coupled:boolean, pitchOffset:number, yawOffset:number) {
    this.age+=dt
    this.normal.copy(this.r).normalize()
    this.horizontal.crossVectors(this.axis,this.normal).normalize()
    const alt=this.altitude, rho=density(alt)
    const relative=this.v.clone().sub(new Vector3().crossVectors(spin,this.r))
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
    if(!liftOff && coupled && this.v.length()>=Math.sqrt(MU/this.r.length()) && this.altitude>130) {
      this.cutoff=true
      demand=0
    }
    this.throttle+=(demand-this.throttle)*(1-Math.exp(-dt*6.5))
    const fuel=liftOff?this.firstFuel:this.mainFuel
    const burned=Math.min(fuel,this.throttle*maxFlow*dt)
    const mass=this.mass-burned*.5
    this.thrustN=burned*exhaust/dt
    if(liftOff)this.firstFuel-=burned
    else this.mainFuel-=burned
    const pitch=clamp(this.pitchProgram()+pitchOffset,-85,103)*RAD
    this.demand.copy(this.horizontal).applyAxisAngle(this.normal,-yawOffset*RAD).multiplyScalar(Math.cos(pitch)).addScaledVector(this.normal,Math.sin(pitch))
    this.thrustAxis.lerp(this.demand,1-Math.exp(-dt*1.64)).normalize()
    const force=this.thrustAxis.clone().multiplyScalar(this.thrustN).addScaledVector(relative.normalize(),-this.pressure*1000*dragArea)
    this.load=force.length()/mass/G0
    const thrust=force.divideScalar(mass*1000)
    const half=dt*.5
    const a=gravitationalAcceleration(this.r).add(thrust)
    this.acceleration=a.dot(this.normal)*1000
    this.v.addScaledVector(a,half)
    this.r.addScaledVector(this.v,dt)
    this.v.addScaledVector(gravitationalAcceleration(this.r).add(thrust),half)
    this.climb=this.v.dot(this.normal)*1000
    this.speed=this.v.clone().sub(new Vector3().crossVectors(spin,this.r)).length()
  }
}
