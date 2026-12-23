import { Vector3 } from 'three'
import { bearing, boundaryDistance, C, CABIN_KM, clamp, damp, earth, EARTH_R, forward, GROUP_CENTER, GROUP_RADIUS, LAUNCH_HDG, LY, RAD, route, sgrA, signed, smooth, UP, wrap, type Body, type Drive, type Leg } from './universe.ts'
import { boostRay, fromLocalVelocity, gravityOf, Worldline } from './spacetime.ts'
import { Encounter, elements } from './geodesic.ts'
import { Booster } from './booster.ts'
import { Track, Torch, TORCH_G, Warp } from './transit.ts'

export type Phase = 'pad' | 'countdown' | 'ascent' | 'hold' | 'align' | 'cruise' | 'pass' | 'complete' | 'lost'
export type Axes = { pitch: number, yaw: number, roll: number, throttle: number }
export const neutral = (): Axes => ({ pitch: 0, yaw: 0, roll: 0, throttle: 0 })
export type Cue = 'switch' | 'tick' | 'launch' | 'stage' | 'ready' | 'warp' | 'arrive' | 'fail' | 'win' | 'caution'
export type SendCue = (cue: Cue, message: string) => void
export const STEP = 1/120, COUNTDOWN = 5
const clearance=100

export function earthObstructs(observer:Vector3,fix:Vector3) {
  const line=fix.clone().sub(observer)
  const t=clamp(-observer.dot(line)/Math.max(1.e-20,line.lengthSq()))
  return line.multiplyScalar(t).add(observer).lengthSq() < (EARTH_R+60)**2
}

// MET sums the coordinate intervals of successive static charts, flat transfers and warp charts.
// Each interval advances one ship clock. Simulation rate only selects how much of a trajectory to visit per pilot step.
export class Mission {
  phase:Phase='pad'
  motion=new Worldline()
  rocket=new Booster(this.motion)
  heading=LAUNCH_HDG
  pitch=0
  bank=0
  throttle=1
  load=1
  maxQ=0
  peakLoad=1
  peakSpeed=0
  peakShift=0
  peakBeta=0
  countdown=COUNTDOWN
  time=0
  autoTime=true
  assisted=true
  alignOnly=false
  armed=false
  charge=0
  leg=0
  turn=new Vector3()
  trail:Vector3[]=[]
  trailTimes:number[]=[]
  reason=''
  trim={pitch:0,yaw:0,roll:0}
  courseOverride:Leg|null=null
  driveChoice:Drive|'auto'='auto'
  track:Track|null=null
  warp:Warp|null=null
  torch:Torch|null=null
  encounter:Encounter|null=null
  passTime=0
  private passGravity=0
  private passKinetic=0
  private send:SendCue
  private maxQReported=false
  private basePitch=0
  private baseYaw=LAUNCH_HDG
  private trailClock=0
  private announcedSpace=false
  private deflected=false
  private shift=new Vector3()
  constructor(send:SendCue=()=>{}) {this.send=send}

  get target(){return this.courseOverride ?? route[this.leg]}
  get driveType(){return this.driveChoice==='auto'?this.target.drive:this.driveChoice}
  get met(){return this.motion.clocks.coordinate}
  get position(){return this.motion.position}
  get focus(){return this.motion.anchor}
  get nearEarth(){return this.focus===earth}
  get altitude(){return Math.max(0,this.position.length()-EARTH_R-CABIN_KM)}
  get onPad(){return this.phase==='pad'||this.phase==='countdown'}
  get ended(){return this.phase==='complete'||this.phase==='lost'}
  get inSpace(){return !this.onPad&&!this.ended&&this.altitude>=clearance-.001}
  get active(){return this.phase!=='pad'&&!this.ended}
  get navigating(){return this.phase==='align'||this.phase==='cruise'||this.phase==='pass'}
  get waiting(){return this.armed&&!this.navigating&&this.inSpace}
  get localOrbit(){return !!this.focus&&!this.ended}
  get flightVelocity(){return this.warp?this.shift.clone():this.motion.velocity}
  get speed(){return this.onPad||this.ended?0:this.phase==='ascent'?this.rocket.speed:this.warp?this.warp.speed:this.motion.velocity.length()}
  get driveProgress(){return this.track?(this.warp?this.warp.sample(this.warp.time).traveled:this.torch?.traveled??0)/this.track.length:0}
  get aimPoint(){return this.track?.exitsGroup?this.track.destination:this.target.fix}
  get remaining(){return this.aimPoint.distanceTo(this.position)}
  get q(){return this.phase==='ascent'?this.rocket.pressure:0}
  get thrust(){return this.phase==='ascent'||this.phase==='countdown'?this.rocket.throttle:0}
  get booster(){return this.rocket.attached}
  get steeringOffset(){return this.assisted?{pitch:0,yaw:0}:{pitch:this.pitch-this.basePitch,yaw:signed(this.heading-this.baseYaw)}}
  get aim(){
    if(this.phase==='pass'&&this.encounter)return boostRay(this.motion.x.clone().normalize().negate(),this.motion.local.beta).ray
    if(this.phase==='pass')return this.target.target.position.clone().sub(this.position)
    if(this.track&&!this.deflected)return this.track.direction.clone()
    return this.aimPoint.clone().sub(this.position)
  }
  get destination(){return bearing(this.aim)}
  get error(){const aim=this.aim;return aim.lengthSq()===0?0:forward(this.heading,this.pitch).angleTo(aim)/RAD}
  get powerLimit(){return this.rocket.lit&&!this.rocket.cutoff}
  get title(){
    if(this.waiting&&this.phase==='hold')return 'Orbit wait'
    const cruise=this.torch?'Sublight':this.speed>C?'Warp cruise':'Warp transit'
    return {pad:'Prelaunch',countdown:'Countdown',ascent:'Ascent',hold:this.altitude<1000?'Coast':'Inertial',align:'Aligning',cruise,pass:this.encounter?'Flyby':'Survey',complete:'Group cleared',lost:'Terminated'}[this.phase]
  }
  get burnRate(){return this.autoTime&&this.phase==='ascent'?1+6*smooth(.015,.42,this.altitude)+6*smooth(80,148,this.altitude):1}
  get clockRate(){
    if(!this.autoTime)return 1
    if(this.encounter)return this.encounter.rate
    if(this.torch)return this.torch.rate
    if(this.waiting&&this.phase==='hold')return 120
    return this.burnRate
  }
  get timeToApproach(){
    if(this.torch)return this.torch.remaining
    if(!this.warp||!this.throttle||this.deflected)return Infinity
    return (this.warp.seconds-this.warp.time)/(this.throttle*(1-.93*smooth(5,36,this.error)))
  }
  get masked(){return earthObstructs(this.position,this.target.fix)}
  reset(){Object.assign(this,new Mission(this.send));this.send('switch','Pad ready')}
  selectDrive(option:Drive|'auto'){
    if(this.navigating||this.ended){this.send('caution','Stop drive before changing profile');return}
    this.driveChoice=option
    this.send('switch',option==='auto'?'Flight plan profiles':option==='warp'?'Alcubierre warp · One leg':'1 g sublight · One leg')
  }
  setAssist(enabled:boolean) {
    this.assisted=enabled;this.alignOnly=false
    if(enabled){
      this.trim={pitch:0,yaw:0,roll:0}
      if(this.deflected&&this.warp)this.startTransit()
    }
    this.send('switch',enabled?'Guidance coupled':'Manual control')
  }
  launch() {
    if(this.phase==='countdown'){
      this.phase='pad';this.countdown=COUNTDOWN;this.rocket.throttle=0;this.armed=false
      this.send('caution','Countdown stopped')
    }else if(this.phase==='pad'){
      if(this.throttle<.75){this.send('caution','Set at least 75% thrust');return}
      this.phase='countdown';this.countdown=COUNTDOWN;this.send('tick','Ignition sequence')
    }else if(this.phase==='ascent'){
      this.rocket.lit=!this.rocket.lit
      this.send('switch',this.rocket.lit?'Engine relit':'Engine cutoff')
    }else if(this.phase==='hold'&&this.nearEarth&&this.altitude<1500&&this.rocket.mainFuel>0){
      this.rocket.cutoff=false;this.rocket.lit=true;this.phase='ascent'
      this.setAssist(false);this.send('launch','Main engine restart')
    }else if(this.navigating)this.hold('Drive cutoff')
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
    if(this.navigating){this.hold('Drive disengaged');return}
    if(this.ended)return
    if(!this.inSpace||this.armed){
      this.armed=!this.armed
      this.send('switch',this.armed?'Drive armed for 100 km':'Drive disarmed')
      return
    }
    this.engage()
  }
  private engage() {
    if(this.masked) {
      const parking=this.nearEarth&&this.altitude<1500&&elements(this.motion,earth).periapsis>100
      this.armed=this.phase==='ascent'||parking
      this.send(this.armed?'ready':'caution',this.armed?'Armed · Waiting for clear track':'Earth blocks path')
      return
    }
    if(this.remaining<1){this.armed=false;this.send('caution','Select a new target');return}
    this.rocket.lit=false;this.rocket.thrustN=this.rocket.throttle=0;this.armed=true
    if(this.throttle<.01)this.throttle=1
    this.phase='align'
    this.send('ready','Align · '+this.target.target.name)
  }
  selectLeg(index:number){
    if(index<0||index>=route.length)return
    if(this.navigating)this.hold('Course changed')
    this.leg=index;this.courseOverride=null
    this.send('switch','Course · '+this.target.target.name)
  }
  selectBody(body:Body) {
    const known=route.findIndex(x=>x.target===body)
    if(known>=0){this.selectLeg(known);return}
    const origin=this.position,d=body.position.clone().sub(origin),span=d.length()
    if(span<10000||body===earth){this.send('caution','Target unavailable');return}
    if(this.navigating)this.hold('Course changed')
    const radius=body.radius||(body.kind==='star'?695700:4000*LY)
    const side=d.clone().cross(UP).normalize()
    const fix=body.position.clone().addScaledVector(side,Math.min(radius*5,.37*span))
    this.courseOverride={target:body,fix,drive:'warp',seconds:clamp(14+Math.log10(span/1e6)*1.65,12,40),departureScale:clamp(8000+origin.length()*.003,8000,span*.06),arrivalScale:Math.min(8*radius,span*.06)}
    this.send('switch','Course · '+body.name)
  }

  step(dt:number,input:Axes) {
    if(this.ended)return
    if(this.onPad||this.phase==='ascent')this.rocket.regulate(dt*this.clockRate*(this.onPad?1:this.motion.local.rate))
    else if(this.rocket.relief>0||this.rocket.tankPressure!==315)this.rocket.regulate(dt*this.clockRate*this.motion.local.rate)
    this.throttle=clamp(this.throttle+input.throttle*dt*.44)
    if(this.phase==='pad')return
    this.time+=dt
    if(this.phase==='countdown'){
      const before=Math.ceil(this.countdown)
      this.countdown=Math.max(0,this.countdown-dt)
      this.rocket.throttle=smooth(2.2,.1,this.countdown)*this.throttle
      if(this.countdown<1e-6){
        if(this.throttle<.75){this.launch();return}
        this.phase='ascent';this.countdown=0;this.record(true);this.send('launch','Liftoff')
      }else if(Math.ceil(this.countdown)!==before)this.send('tick','')
      return
    }
    this.steer(dt,input)
    const delta=dt*this.clockRate
    const phase=this.phase
    if(phase==='ascent'){
      const slices=Math.ceil(delta/.0333)
      for(let i=0;i<slices&&this.phase==='ascent';i++)this.boost(delta/slices)
    }else if(phase==='hold'||phase==='align')this.coast(delta,dt)
    else if(phase==='cruise')this.transit(delta)
    else if(phase==='pass')this.pass(delta)
    this.peakSpeed=Math.max(this.peakSpeed,this.speed)
    if(this.warp)this.peakShift=Math.max(this.peakShift,this.warp.speed)
    this.peakBeta=Math.max(this.peakBeta,this.motion.local.beta.length())
    this.record(phase!==this.phase)
  }
  private steer(dt:number,input:Axes) {
    if(this.assisted&&Math.abs(input.pitch)+Math.abs(input.yaw)+Math.abs(input.roll)>.01)this.setAssist(false)
    const launch=this.phase==='ascent', rate=launch?22:42
    if(launch||(this.phase==='hold'&&this.nearEarth&&this.altitude<2000)){
      const h=this.rocket.axis.clone().cross(this.position).normalize()
      const dip=Math.acos(EARTH_R/(this.altitude+EARTH_R))/RAD
      const local=bearing(h)
      this.baseYaw=local.heading
      this.basePitch=local.pitch-.78*dip*smooth(2,115,this.altitude)
    }
    if(this.assisted){
      const aim=this.navigating||this.alignOnly?this.destination:this.altitude<2000?{heading:this.baseYaw,pitch:this.basePitch}:{heading:this.heading,pitch:this.pitch}
      const k=this.phase==='pass'?6:2.95
      this.turn.x=clamp((aim.pitch-this.pitch)*k,-rate,rate)
      this.turn.y=clamp(signed(aim.heading-this.heading)*k,-rate,rate)
      this.turn.z=clamp(-this.bank*2.9,-64,64)
    }else{
      this.turn.x=damp(this.turn.x,input.pitch*rate+this.trim.pitch,8,dt)
      this.turn.y=damp(this.turn.y,input.yaw*rate+this.trim.yaw,8,dt)
      this.turn.z=damp(this.turn.z,input.roll*70+this.trim.roll,9,dt)
    }
    this.pitch=clamp(this.pitch+this.turn.x*dt,-89.97,89.97)
    this.heading=wrap(this.heading+this.turn.y*dt)
    this.bank=signed(this.bank+this.turn.z*dt)
  }
  private boost(dt:number) {
    const rocket=this.rocket,offset=this.steeringOffset
    rocket.update(dt,this.throttle,this.assisted,offset.pitch,offset.yaw)
    this.load=rocket.load
    this.maxQ=Math.max(this.maxQ,rocket.pressure);this.peakLoad=Math.max(this.peakLoad,this.load)
    if(!this.maxQReported&&this.maxQ>10&&this.maxQ-this.q>.2){this.maxQReported=true;this.send('ready','Max Q passed')}
    if(rocket.pressure>60)return this.fail('Dynamic pressure above 60 kPa')
    if(rocket.altitude<-.005&&rocket.climb<0)return this.fail('Ground impact')
    if(rocket.attached&&rocket.firstFuel<=0)this.separate()
    if(rocket.altitude>=clearance&&!this.announcedSpace){
      this.announcedSpace=true
      this.send('ready','100 km · Drive available')
      if(this.armed){this.engage();return}
    }else if(this.armed&&rocket.altitude>=clearance&&!this.masked){
      this.engage();return
    }
    if(!rocket.attached&&(rocket.mainFuel<=0||rocket.cutoff&&rocket.throttle<.001)){
      rocket.throttle=0
      const standby=this.armed,stable=elements(this.motion,earth).periapsis>100
      this.hold(stable?'Orbit established':'Main engine cutoff')
      if(standby&&stable)this.engage()
    }
  }
  private coast(delta:number,dt:number) {
    this.motion.advance(delta)
    this.load=0
    if(this.focus&&this.motion.x.length()<=this.focus.radius||this.altitude<=0){this.fail('Surface impact');return}
    if(this.phase==='hold'&&this.armed&&!this.masked){this.engage();return}
    if(this.phase==='align'){
      if(this.altitude<99||this.masked){this.hold('Unsafe transfer path');return}
      this.charge=clamp(this.charge+dt*(this.error<5?.55:-.35))
      if(this.charge>=1)this.startTransit()
    }
  }
  private startTransit() {
    // Ideal boundary impulse from the fictional drive. Neither a launch stage nor the transfer law supplies free escape energy.
    const track=this.track=new Track(this.position,this.target)
    this.motion.set(null,track.from,new Vector3())
    this.deflected=false
    this.shift.set(0,0,0)
    if(this.driveType==='warp')this.warp=new Warp(track.length,this.target)
    else this.torch=new Torch(track.length,this.target.seconds,this.throttle)
    this.phase='cruise'
    this.send(this.warp?'warp':'ready',this.warp?'Warp bubble engaged':'Sublight · 1 g drive')
  }
  private transit(dt:number) {
    const track=this.track!,error=this.error
    if(error>38){this.hold('Course deviation · Drive cut');return}
    if(this.masked){this.hold('Earth blocks path');return}
    let finished=false,crossed=false
    if(this.warp){
      const direction=this.assisted?track.direction:forward(this.heading,this.pitch)
      const limit=this.assisted?Infinity:boundaryDistance(this.motion.x,direction)
      const leg=this.warp.advance(dt,this.throttle,error,limit)
      crossed=leg.crossed
      this.shift.copy(direction).multiplyScalar(leg.speed)
      if(!this.assisted){
        this.deflected=true
        this.motion.x.addScaledVector(direction,leg.step)
      }else this.motion.x.copy(track.at(leg.traveled,leg.left))
      this.motion.clocks.advance(leg.elapsed)
      finished=leg.finished
    }else if(this.torch){
      const leg=this.torch.advance(dt,this.throttle)
      this.motion.x.copy(track.at(leg.traveled,leg.left))
      this.motion.w.copy(track.direction).multiplyScalar(leg.q)
      this.motion.clocks.advance(leg.elapsed,0,leg.lag)
      this.load=Math.abs(leg.acceleration)/TORCH_G
      finished=leg.finished
    }
    const atLimit=finished&&track.exitsGroup&&(!this.deflected||this.position.distanceTo(GROUP_CENTER)>=GROUP_RADIUS*(1-8*Number.EPSILON))
    if(crossed||atLimit){
      this.stop()
      this.phase='complete'
      this.send('win','Local Group cleared')
    }else if(finished){
      if(this.deflected||this.target.target.kind==='waypoint'){this.hold('Track ended · Reacquire course');return}
      this.enterOrbit(track)
    }
  }
  private enterOrbit(track:Track) {
    const {target,fix}=this.target
    this.stop()
    this.phase='pass'
    this.passTime=this.passGravity=this.passKinetic=0
    if(gravityOf(target)>0){
      const aim=fix.clone().sub(target.position)
      if(Math.min(aim.length(),track.entry.length()*.985)<=target.radius){this.hold('Unsafe approach');return}
      const arc=this.encounter=new Encounter(target,track.entry,aim)
      const {x,w}=arc.state(0)
      this.motion.set(target,x,w)
      this.send('arrive',target.name+' flyby')
    }else this.send('arrive',target.name+' station keeping')
  }
  private pass(dt:number) {
    const arc=this.encounter
    if(arc){
      const previous=this.passTime*arc.duration
      const t=arc.duration-previous<=dt+1e-10*dt?arc.duration:previous+dt
      const state=arc.state(t)
      this.passTime=t/arc.duration
      this.motion.set(arc.body,state.x,state.w)
      this.motion.clocks.advance(t-previous,state.grav-this.passGravity,state.kinetic-this.passKinetic)
      this.passGravity=state.grav;this.passKinetic=state.kinetic
      if(previous<arc.closestTime&&t>=arc.closestTime)this.send('ready',arc.body.name+' periapsis')
    }else{
      const before=this.passTime
      this.passTime=1-before<=dt/8.8+1e-12?1:before+dt/8.8
      this.motion.clocks.advance((this.passTime-before)*8.8)
      if(before<.5&&this.passTime>=.5)this.send('ready',this.target.target.name+' survey')
    }
    if(this.passTime>=1){
      this.driveChoice='auto'
      if(this.courseOverride){this.courseOverride=null;this.hold('Flyby complete');return}
      this.leg++;this.encounter=null
      this.armed=true;this.phase='align'
      this.send('switch','Next · '+this.target.target.name)
    }
  }
  private stop() {
    // An aborted sublight burn preserves local momentum. A warp centre has zero peculiar momentum.
    if(this.track){
      const position=this.position
      for(const body of [this.target.target,earth,sgrA]){
        const offset=position.clone().sub(body.position),r=offset.length()
        if(!gravityOf(body)||r<=body.radius||r>Math.max(100*body.radius,body===earth?1e6:0))continue
        this.motion.set(body,offset,fromLocalVelocity(offset,this.motion.velocity,gravityOf(body)))
        break
      }
    }
    this.track=null;this.warp=null;this.torch=null;this.encounter=null
    this.load=this.charge=0;this.armed=false
  }
  private fail(reason:string) {
    this.stop();this.phase='lost';this.reason=reason;this.rocket.throttle=0
    this.send('fail',reason)
  }
  private hold(message:string) {
    this.stop();this.phase='hold';this.send('ready',message)
  }
  private record(force=false) {
    if(!force&&this.met-this.trailClock<.66)return
    this.trailClock=this.met
    this.trail.push(this.position)
    this.trailTimes.push(this.met)
    if(this.trail.length>1800){
      this.trail=this.trail.filter((_,i)=>i>=1200||i%2===0)
      this.trailTimes=this.trailTimes.filter((_,i)=>i>=1200||i%2===0)
    }
  }
}
