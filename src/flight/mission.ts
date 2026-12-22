import { Encounter, gravityOf } from './encounter.ts'
import { Vector3 } from 'three'
import { bearing, C, CABIN_KM, clamp, damp, earth, EARTH_R, forward, GROUP_CENTER, GROUP_RADIUS, LAUNCH_HDG, LY, PAD, RAD, route, signed, smooth, UP, wrap, type Body } from './universe.ts'
import { Booster, coast, orbit } from './dynamics.ts'

export type Phase = 'pad' | 'countdown' | 'ascent' | 'hold' | 'align' | 'cruise' | 'pass' | 'complete' | 'lost'
export type Axes = { pitch: number, yaw: number, roll: number, throttle: number }
export const neutral = (): Axes => ({ pitch: 0, yaw: 0, roll: 0, throttle: 0 })
export type Cue = 'switch' | 'tick' | 'launch' | 'stage' | 'ready' | 'warp' | 'arrive' | 'fail' | 'win' | 'caution'
export type SendCue = (cue: Cue, message: string) => void
export const STEP = 1 / 120, COUNTDOWN = 5
export type Leg = typeof route[number]
const clearance=100

export function earthObstructs(observer:Vector3,fix:Vector3) {
  const line=fix.clone().sub(observer)
  const t=clamp(-observer.dot(line)/Math.max(1.e-20,line.lengthSq()))
  return line.multiplyScalar(t).add(observer).lengthSq() < (EARTH_R+60)**2
}

export class Mission {
  phase: Phase='pad'
  rocket=new Booster()
  position=this.rocket.r
  heading=LAUNCH_HDG
  pitch=0
  bank=0
  throttle=1
  speed=0
  load=1
  maxQ=0
  peakLoad=1
  peakSpeed=0
  countdown=COUNTDOWN
  met=0
  time=0
  autoTime=true
  assisted=true
  alignOnly=false
  armed=false
  charge=0
  leg=0
  legStart=PAD.clone()
  legLength=0
  encounter:Encounter|null=null
  focus:Body=earth
  passTime=0
  passStart=new Vector3()
  passLength=0
  turn=new Vector3()
  trail:Vector3[]=[]
  trailTimes:number[]=[]
  reason=''
  trim={pitch:0,yaw:0,roll:0}
  courseOverride:Leg|null=null
  private send:SendCue
  private maxQReported=false
  private speedFactor=0
  private travelled=0
  private basePitch=0
  private baseYaw=LAUNCH_HDG
  private trailClock=0
  private announcedSpace=false

  constructor(send:SendCue=()=>{}) { this.send=send }

  get target(){return this.courseOverride ?? route[this.leg]}
  get altitude(){return Math.max(0,this.position.length()-EARTH_R-CABIN_KM)}
  get onPad(){return this.phase==='pad'||this.phase==='countdown'}
  get ended(){return this.phase==='complete'||this.phase==='lost'}
  get inSpace(){return !this.onPad && this.phase!=='lost' && this.altitude>=clearance-.001}
  get active(){return this.phase!=='pad'&&!this.ended}
  get navigating(){return this.phase==='align'||this.phase==='cruise'||this.phase==='pass'}
  get waiting(){return this.armed && !this.navigating && this.inSpace}
  get fieldTransit(){return this.phase==='cruise'||this.phase==='pass'&&!this.encounter}
  get localOrbit(){return !this.fieldTransit&&!this.ended&&(this.focus!==earth||this.altitude<=1e6)}
  get relativePosition(){return this.position.clone().sub(this.focus.position)}
  get flightVelocity(){
    if(this.phase==='pass'&&!this.encounter)return this.target.fix.clone().sub(this.passStart).setLength(this.speed)
    if(this.phase==='cruise')return (this.assisted?this.aim:forward(this.heading,this.pitch)).setLength(this.speed)
    return this.ended?new Vector3():this.rocket.v.clone()
  }
  get budget(){return this.rocket.propellant}
  get remaining(){return this.target.fix.distanceTo(this.position)}
  get q(){return this.phase==='ascent'?this.rocket.pressure:0}
  get thrust(){return this.phase==='ascent'||this.phase==='countdown'?this.rocket.throttle:0}
  get booster(){return this.rocket.attached}
  get climb(){return this.onPad || this.altitude>1e6?0:this.rocket.v.dot(this.position.clone().normalize())*1000}
  get steeringOffset(){return this.assisted?{pitch:0,yaw:0}:{pitch:this.pitch-this.basePitch,yaw:signed(this.heading-this.baseYaw)}}
  get aim(){return (this.phase==='pass'?this.target.target.position:this.target.fix).clone().sub(this.position)}
  get destination(){
    return bearing(this.aim)
  }
  get error(){const aim=this.aim;return aim.lengthSq()===0?0:forward(this.heading,this.pitch).angleTo(aim)/RAD}
  get powerLimit(){return this.rocket.lit&&!this.rocket.cutoff}
  get title(){
    if(this.waiting&&this.phase==='hold')return 'Orbit wait'
    return {pad:'Prelaunch',countdown:'Countdown',ascent:'Ascent',hold:this.altitude<1000?'Coast':'Inertial',align:'Aligning',cruise:this.speed>C?'FTL cruise':'Transfer',pass:'Flyby',complete:'Group cleared',lost:'Terminated'}[this.phase]
  }
  get burnRate() {return this.autoTime && this.phase==='ascent' ? 1+6*smooth(.015,.42,this.altitude)+6*smooth(80,148,this.altitude) : 1}
  get clockRate() {
    if(this.phase==='pass'&&this.encounter)return this.encounter.rate
    if(this.autoTime&&this.waiting&&this.phase==='hold')return 120
    return this.burnRate
  }
  get distanceFlown(){return this.travelled}
  get approachRange(){
    const t=this.target
    return t.target.kind==='waypoint'?0:Math.max(t.arrival,t.fix.distanceTo(t.target.position)*2.6)
  }
  get timeToApproach(){
    // Integrate the current field speed over the increasing and decreasing parts of the along-track law.
    if(this.phase!=='cruise'||this.throttle===0)return Infinity
    const a=this.travelled+this.target.depart,b=this.remaining+this.target.approach
    const span=Math.max(0,this.remaining-this.approachRange),split=clamp((b-a)/2,0,span)
    return (Math.log1p(split/a)+Math.log((b-split)/(b-span)))/(this.speedFactor*this.throttle)
  }
  get masked(){return earthObstructs(this.position,this.target.fix)}
  reset(){Object.assign(this,new Mission(this.send));this.send('switch','Pad ready')}
  setAssist(enabled:boolean) {
    this.assisted=enabled;this.alignOnly=false
    if(enabled)this.trim={pitch:0,yaw:0,roll:0}
    this.send('switch',enabled?'Guidance coupled':'Manual control')
  }
  launch() {
    if(this.phase==='countdown') {
      this.phase='pad';this.countdown=COUNTDOWN;this.rocket.throttle=0;this.armed=false
      this.send('caution','Countdown stopped')
    } else if(this.phase==='pad') {
      if(this.throttle<.75){this.send('caution','Set at least 75% thrust');return}
      this.phase='countdown';this.countdown=COUNTDOWN;this.send('tick','Ignition sequence')
    } else if(this.phase==='ascent') {
      this.rocket.lit=!this.rocket.lit
      this.send('switch',this.rocket.lit?'Engine relit':'Engine cutoff')
    } else if(this.phase==='hold' && this.altitude<1500 && this.rocket.mainFuel>0) {
      this.rocket.cutoff=false;this.rocket.lit=true;this.phase='ascent'
      this.setAssist(false);this.send('launch','Main engine restart')
    } else if(this.navigating)this.hold('Drive cutoff')
  }
  abort() {
    if(this.onPad){if(this.phase==='countdown')this.launch();this.armed=false;return}
    if(this.navigating)this.hold('Transfer aborted')
    else if(this.active)this.fail('Crew abort')
    else this.reset()
  }
  separate() {
    if(!this.booster||this.phase!=='ascent'||this.altitude<1){this.send('caution','Separation inhibited');return}
    this.rocket.separate();this.send('stage','Booster separation')
  }
  drive() {
    if(this.navigating){this.hold('FTL disengaged');return}
    if(this.ended)return
    if(!this.inSpace||this.armed){
      this.armed=!this.armed
      this.send('switch',this.armed?'FTL armed for 100 km':'FTL disarmed')
      return
    }
    this.engage()
  }
  private engage() {
    if(this.masked) {
      // Continue the burn to a safe orbit. Moving along the orbit can expose a target below the local horizon.
      const parkingOrbit=this.focus===earth&&this.altitude<1500&&orbit(this.position,this.rocket.v).periapsis>100
      this.armed=this.phase==='ascent'||parkingOrbit
      this.send(this.armed?'ready':'caution',this.armed?'FTL armed · Waiting for clear track':'Earth blocks path')
      return
    }
    if(this.remaining<1){this.armed=false;this.send('caution','Select a new target');return}
    this.rocket.lit=false;this.rocket.thrustN=this.rocket.throttle=0;this.armed=true
    if(this.throttle<.01)this.throttle=1
    this.beginLeg()
    this.phase='align'
    this.send('ready','Align · '+this.target.target.name)
  }
  selectLeg(index:number){
    if(index<0||index>=route.length)return
    if(this.navigating)this.hold('Course changed')
    this.leg=index;this.courseOverride=null
    this.send('switch','Course · '+this.target.target.name)
  }
  selectBody(b:Body) {
    const known=route.findIndex(x=>x.target===b)
    if(known>=0){this.selectLeg(known);return}
    if(this.navigating)this.hold('Course changed')
    const origin=this.position
    const d=b.position.clone().sub(origin)
    const span=d.length()
    if(span<10000){this.send('caution','Already at target');return}
    const r=b.radius||(b.kind==='star'?695700:4000*LY)
    const side=d.clone().cross(UP).normalize()
    const fix=b.position.clone().addScaledVector(side,Math.min(r*5,.37*span))
    const depart=clamp(8000+origin.length()*.003,8000,span*.06)
    this.courseOverride={target:b,fix,arrival:r*.1,time:clamp(14+Math.log10(span/1.e6)*1.65,12,40),depart,approach:Math.min(8*r,span*.06)}
    this.send('switch','Course · '+b.name)
  }

  step(dt:number,input:Axes) {
    this.rocket.regulate(dt*this.clockRate)
    if(this.phase!=='complete'&&this.phase!=='lost')this.throttle=clamp(this.throttle+input.throttle*dt*.44)
    if(this.phase==='pad'||this.phase==='lost')return
    this.time+=dt
    if(this.phase==='countdown') {
      const before=Math.ceil(this.countdown)
      this.countdown=Math.max(0,this.countdown-dt)
      this.rocket.throttle=smooth(2.2,.1,this.countdown)*this.throttle
      if(this.countdown<1e-6){
        if(this.throttle<.75){this.launch();return}
        this.phase='ascent';this.countdown=0;this.sample();this.send('launch','Liftoff')
      } else if(Math.ceil(this.countdown)!==before)this.send('tick','')
      return
    }
    this.steer(dt,input)
    if(this.phase==='complete')return
    if(this.phase==='ascent') {
      const delta=dt*this.burnRate, slices=Math.ceil(delta/.0333)
      for(let i=0;i<slices && this.phase==='ascent';i++)this.boost(delta/slices)
      return
    }
    const delta=dt*this.clockRate
    this.met+=delta
    if(this.phase==='hold'||this.phase==='align') {
      const relative=this.relativePosition
      coast(relative,this.rocket.v,delta,gravityOf(this.focus))
      this.position.copy(this.focus.position).add(relative)
      if(relative.length()<=this.focus.radius){this.fail('Surface impact');return}
      this.speed=this.rocket.v.length()
      this.load=0
      if(this.altitude<=0){this.fail('Surface impact');return}
      if(this.phase==='hold'&&this.armed&&!this.masked){this.engage();return}
      if(this.phase==='align') {
        if(this.altitude<99||this.masked){this.hold('Unsafe transfer path');return}
        this.charge=clamp(this.charge+dt*(this.error<5?.55:-.35))
        if(this.charge>=1){this.encounter=null;this.focus=earth;this.phase='cruise';this.send('warp','Field engaged')}
      }
    } else if(this.phase==='cruise')this.transfer(dt)
    else if(this.phase==='pass')this.flyby(dt)
    this.peakSpeed=Math.max(this.peakSpeed,this.speed)
    this.record()
  }

  private newHeading(dt:number,heading:number,pitch:number,rate:number) {
    const k=this.phase==='pass'?6:2.95
    this.turn.x=clamp((pitch-this.pitch)*k,-rate,rate)
    this.turn.y=clamp(signed(heading-this.heading)*k,-rate,rate)
    this.turn.z=clamp(-signed(this.bank)*2.9,-64,64)
    this.rotate(dt)
  }
  private rotate(dt:number) {
    this.pitch=clamp(this.pitch+this.turn.x*dt,-89.97,89.97)
    this.heading=wrap(this.heading+this.turn.y*dt)
    this.bank=signed(this.bank+this.turn.z*dt)
  }
  private steer(dt:number,input:Axes) {
    if(this.assisted && Math.abs(input.pitch)+Math.abs(input.yaw)+Math.abs(input.roll)>.01)this.setAssist(false)
    const launch=this.phase==='ascent'
    const rate=launch ? 22:42
    if(launch || (this.phase==='hold'&&this.altitude<2000)) {
      const h=this.rocket.axis.clone().cross(this.position).normalize()
      const dip=Math.acos(EARTH_R/(this.altitude+EARTH_R))/RAD
      const local=bearing(h)
      this.baseYaw=local.heading
      this.basePitch=local.pitch-.78*dip*smooth(2,115,this.altitude)
    }
    if(this.assisted && this.phase!=='complete'){
      if(this.navigating||this.alignOnly){const dest=this.destination;this.newHeading(dt,dest.heading,dest.pitch,rate)}
      else if(this.altitude<2000)this.newHeading(dt,this.baseYaw,this.basePitch,rate)
      else this.newHeading(dt,this.heading,this.pitch,rate)
    } else {
      this.turn.x=damp(this.turn.x,input.pitch*rate+this.trim.pitch,8,dt)
      this.turn.y=damp(this.turn.y,input.yaw*rate+this.trim.yaw,8,dt)
      this.turn.z=damp(this.turn.z,input.roll*70+this.trim.roll,9,dt)
      this.rotate(dt)
    }
  }

  private boost(dt:number){
    this.met+=dt
    const r=this.rocket
    const offset=this.steeringOffset
    r.update(dt,this.throttle,this.assisted,offset.pitch,offset.yaw)
    this.speed=r.speed;this.load=r.load
    this.maxQ=Math.max(this.maxQ,r.pressure);this.peakSpeed=Math.max(this.peakSpeed,this.speed);this.peakLoad=Math.max(this.peakLoad,this.load)
    if(!this.maxQReported&&this.maxQ>10 && this.maxQ-this.q>.2){this.maxQReported=true;this.send('ready','Max Q passed')}
    if(r.pressure>60)return this.fail('Dynamic pressure above 60 kPa')
    if(r.altitude<-.005&&r.climb<0)return this.fail('Ground impact')
    if(r.attached && r.firstFuel<=0){r.separate();this.send('stage','Booster separation')}
    if(r.altitude>=clearance && !this.announcedSpace){
      this.announcedSpace=true
      this.send('ready','100 km · FTL available')
      if(this.armed){this.engage();return}
    }else if(this.armed&&r.altitude>=clearance&&!this.masked){
      this.engage();return
    }
    if(!r.attached&&(r.mainFuel<=0||r.cutoff&&r.throttle<.001)){
      r.throttle=0
      const standby=this.armed,stable=orbit(r.r,r.v).periapsis>100
      this.hold(stable?'Orbit established':'Main engine cutoff')
      if(standby&&stable)this.engage()
    }
    this.record()
  }

  private record() {
    if(this.met-this.trailClock<.66)return
    this.trailClock=this.met
    this.sample()
  }
  private sample() {
    this.trail.push(this.position.clone())
    this.trailTimes.push(this.met)
    if(this.trail.length>1800){
      // Preserve the beginning and end of the flight and progressively thin older cruise samples.
      this.trail=this.trail.filter((_,i)=>i>=1200||i%2===0)
      this.trailTimes=this.trailTimes.filter((_,i)=>i>=1200||i%2===0)
    }
  }
  private fail(reason:string) {
    this.phase='lost';this.reason=reason;this.speed=this.rocket.throttle=0;this.armed=false
    this.send('fail',reason)
  }
  private hold(message:string) {
    this.phase='hold';this.speed=this.rocket.v.length();this.charge=0;this.armed=false
    this.send('ready',message)
  }
  private beginLeg() {
    this.legStart.copy(this.position)
    this.sample()
    this.legLength=this.remaining;this.travelled=0
    const {depart,approach,time}=this.target
    const half=(this.legLength+depart+approach)/2
    this.speedFactor=Math.log(half**2/(depart*approach))/time
  }

  private transfer(dt:number) {
    const {fix,depart,approach,target}=this.target
    const toFix=fix.clone().sub(this.position), distance=toFix.length()
    const direction=forward(this.heading,this.pitch), error=direction.angleTo(toFix)/RAD
    if(error>38)return this.hold('Course deviation · FTL cut')
    if(this.masked)return this.hold('Earth blocks path')
    // The fictional field transports the local inertial frame. Coasting retains the pre-field inertial velocity.
    const field=Math.min(this.travelled+depart,distance+approach)
    const step=Math.min(distance,field*this.speedFactor*this.throttle*(1-.93*smooth(5,36,error))*dt)
    if(this.assisted)direction.copy(toFix).normalize()
    this.speed=step/dt
    this.position.addScaledVector(direction,step)
    this.travelled+=step
    if(this.position.distanceTo(GROUP_CENTER)>=GROUP_RADIUS){
      this.phase='complete';this.speed=this.charge=0;this.armed=false;this.sample()
      this.send('win','Local Group cleared')
      return
    }
    if(!this.courseOverride && this.leg===route.length-1)return
    if(this.remaining<=this.approachRange) {
      this.phase='pass';this.passTime=0;this.passStart.copy(this.position);this.passLength=this.remaining;this.charge=0
      if(gravityOf(target)>0 && this.position.distanceTo(target.position)>target.radius) {
        this.focus=target
        this.encounter=new Encounter(target,this.position,fix)
        this.rocket.v.copy(this.encounter.state(0).v)
        this.speed=this.rocket.v.length()
      }
      this.send('arrive',target.name+' flyby')
    }
  }

  private flyby(dt:number) {
    const arc=this.encounter
    const before=this.passTime
    if(arc) {
      this.passTime=Math.min(1,this.passTime+dt*arc.rate/arc.duration)
      const {offset,v}=arc.state(this.passTime*arc.duration)
      this.position.copy(arc.body.position).add(offset)
      this.rocket.v.copy(v)
      this.speed=v.length()
      if(before*arc.duration<arc.closestTime&&this.passTime*arc.duration>=arc.closestTime)this.send('ready',arc.body.name+' periapsis')
    } else {
      // Galaxy-wide survey passes stay under the fictional field. No point-mass approximation is made for a whole galaxy.
      this.passTime=Math.min(1,this.passTime+dt/8.8)
      const previous=this.position.clone()
      this.position.lerpVectors(this.passStart,this.target.fix,1-(1-this.passTime)**1.65)
      this.speed=this.position.distanceTo(previous)/dt
      if(before<.66&&this.passTime>=.66)this.send('ready',this.target.target.name+' survey')
    }
    if(this.passTime>=1){
      if(this.courseOverride){this.courseOverride=null;this.hold('Flyby complete');return}
      this.leg++;this.beginLeg();this.phase='align';this.send('switch','Next · '+this.target.target.name)
    }
  }
}
