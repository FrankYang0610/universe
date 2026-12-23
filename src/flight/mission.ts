import { Vector3 } from 'three'
import { bearing, boundaryDistance, C, CABIN_KM, clamp, damp, earth, EARTH_R, forward, GROUP_CENTER, GROUP_RADIUS, LAUNCH_HDG, LY, RAD, route, sgrA, signed, smooth, UP, wrap, type Body, type Drive, type Leg } from './universe.ts'
import { boostRay, fromLocalVelocity, gravityOf, Worldline } from './spacetime.ts'
import { Encounter, elements } from './geodesic.ts'
import { Booster } from './booster.ts'
import { observedSource } from './warpLight.ts'
import { WarpDrive } from './transit.ts'
import { Torch, TORCH_G, flatDelayRate, momentum, velocity } from './burn.ts'
import { Track } from './trajectory.ts'
import { Playback, RateTaper } from './playback.ts'

export type Phase = 'pad' | 'countdown' | 'ascent' | 'hold' | 'align' | 'cruise' | 'pass' | 'orbit' | 'release' | 'complete' | 'lost'
export type Axes = { pitch: number, yaw: number, roll: number, throttle: number }
export const neutral = (): Axes => ({ pitch: 0, yaw: 0, roll: 0, throttle: 0 })
export type Cue = 'switch' | 'tick' | 'launch' | 'stage' | 'ready' | 'warp' | 'arrive' | 'fail' | 'win' | 'caution'
export type SendCue = (cue: Cue, message: string) => void
export const STEP = 1/120, COUNTDOWN = 5
const clearance=100, surveySeconds=8.8

function obstructed(observer:Vector3,fix:Vector3,radius:number) {
  const line=fix.clone().sub(observer)
  const t=clamp(-observer.dot(line)/Math.max(1.e-20,line.lengthSq()))
  return line.multiplyScalar(t).add(observer).lengthSq() < radius*radius
}
export function earthObstructs(observer:Vector3,fix:Vector3) {
  return obstructed(observer,fix,EARTH_R+60)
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
  capture=false
  periapsisFactor=1
  warp:WarpDrive|null=null
  private playback:Playback|null=null
  private taper=new RateTaper()
  private releaseTime=0
  private releaseAtLimit=false
  private releaseDuration=0
  private releaseShift=new Vector3()
  private rearm=false
  private surveyOrigin=new Vector3()
  private preview:Track|null=null
  private previewLeg:Leg|null=null
  private lastCruiseStage=''
  arcTime=0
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
  private rays?:Float32Array
  constructor(send:SendCue=()=>{},rays?:Float32Array){this.send=send;this.rays=rays}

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
  get navigating(){return this.phase==='align'||this.phase==='cruise'||this.phase==='pass'||this.phase==='orbit'||this.phase==='release'}
  get waiting(){return this.armed&&!this.navigating&&this.inSpace}
  get localOrbit(){return !!this.focus&&!this.track&&!this.ended}
  get flightVelocity(){return this.warp?this.motion.velocity.add(this.warp.shift):this.motion.velocity}
  get coordinateVelocity(){return this.warp?this.motion.coordinateVelocity.add(this.warp.shift):this.motion.coordinateVelocity}
  get warpAxis(){return this.warp?this.warp.shift.clone().normalize():new Vector3()}
  get canCapture(){return gravityOf(this.target.target)>0}
  get inOrbit(){return this.phase==='orbit'}
  get survey(){
    if(this.phase!=='pass'||this.encounter)return null
    const elapsed=this.passTime*surveySeconds
    return {elapsed,left:surveySeconds-elapsed,distance:this.speed*elapsed,length:this.speed*surveySeconds}
  }
  get releaseLeft(){return this.phase==='release'?this.releaseDuration-this.releaseTime:0}
  get orbitNumber(){return this.encounter?1+Math.floor(this.arcTime/this.encounter.duration):0}
  get planned(){return this.phase==='release'||this.warp?.manual?null:this.encounter??this.track?.encounter??null}
  get segment(){
    if(this.phase==='release')return 'Field release'
    if(this.inOrbit)return 'Orbit '+this.orbitNumber
    if(this.phase==='pass')return this.encounter?this.passTime<.5?'Inbound':'Outbound':'Survey drift'
    if(this.phase!=='cruise')return this.title
    if(this.approach)return this.capture?'Insertion':'Approach'
    if(this.torch)return this.torch.acceleration<0?'Braking':this.torch.acceleration>0?'Accelerating':'Coasting'
    if(this.warp?.manual)return 'Manual warp'
    if(this.warp&&this.warp.rate<.0001)return 'Field idle'
    return this.warp?.braking?'Braking':'Accelerating'
  }
  get approach(){
    const arc=this.track?.encounter
    return this.phase==='cruise'&&!!arc&&!this.warp?.manual&&this.remaining<arc.periapsis*4
  }
  // Sample the same transfer used by the integrator, in body-relative kilometres. At
  // interstellar distances subtracting two absolute positions would erase the last arc.
  arrivalPath(count=32) {
    const track=this.track,warp=this.warp,torch=this.torch
    if(!track||warp?.manual||this.phase!=='cruise')return []
    return Array.from({length:count+1},(_,i)=>{
      const left=1-i/count
      if(i===0&&this.focus===track.end.anchor)return this.motion.x.clone()
      if(warp)return warp.relativeAt(warp.seconds-(warp.seconds-warp.time)*left)
      if(torch&&isFinite(torch.remaining))return track.end.x.clone().sub(torch.plan.sample(torch.plan.duration,torch.remaining*left).toGo)
      return track.end.x.clone()
    })
  }
  previewTrack(){
    if(this.track)return this.track
    if(!this.preview||this.previewLeg!==this.target||this.position.distanceTo(this.preview.from)>Math.max(.1,1e-5*this.target.fix.distanceTo(this.position))){
      this.previewLeg=this.target
      this.preview=new Track(this.motion,this.target,this.capture,this.periapsisFactor)
    }
    return this.preview
  }
  setArrival(capture:boolean,factor=this.periapsisFactor) {
    if(!this.canCapture||this.navigating||this.ended){this.send('caution','Select arrival before engagement');return}
    this.capture=capture
    this.periapsisFactor=clamp(factor,1,3)
    this.preview=null
    this.send('switch',(capture?'Orbit insertion':'Flyby')+' · '+this.target.target.name)
  }
  get speed(){return this.onPad||this.ended?0:this.phase==='ascent'?this.rocket.speed:this.flightVelocity.length()}
  get driveProgress(){return this.track?clamp(1-this.remaining/this.track.length):0}
  get aimPoint(){
    if(this.track)return this.track.destination
    if(this.canCapture&&(this.phase==='align'||this.phase==='hold'||this.onPad))return this.previewTrack().destination
    return this.target.fix
  }
  get remaining(){return this.torch?.toGo.length()??this.warp?.distanceLeft??this.aimPoint.distanceTo(this.position)}
  get q(){return this.phase==='ascent'?this.rocket.pressure:0}
  get thrust(){return this.phase==='ascent'||this.phase==='countdown'?this.rocket.throttle:0}
  get booster(){return this.rocket.attached}
  get steeringOffset(){return this.assisted?{pitch:0,yaw:0}:{pitch:this.pitch-this.basePitch,yaw:signed(this.heading-this.baseYaw)}}
  get aim(){
    const body=this.target.target
    const relative=this.focus===body?this.motion.x.clone().negate():body.position.clone().sub(this.position)
    if(this.phase==='pass'||this.inOrbit)return boostRay(relative.normalize(),this.motion.local.beta).ray
    if(this.track&&!this.warp?.manual){
      const course=this.track.direction.clone(),arc=this.track.encounter
      const radius=arc?.periapsis??this.target.fix.distanceTo(body.position)
      const blend=radius?smooth(this.assisted&&arc?.bound?25:5,.2,this.remaining/radius):0
      if(blend===0)return course
      const source=relative.normalize(),beta=this.motion.local.beta
      // Steer towards the apparent target at the bridge, using the same optical data as the instruments.
      const look=this.warp&&this.rays?observedSource(source,this.warpAxis,this.warp.speed/C,beta,this.rays)?.ray??course:boostRay(source,beta).ray
      return course.lerp(look,blend).normalize()
    }
    return this.aimPoint.clone().sub(this.position)
  }
  get destination(){return bearing(this.aim)}
  get error(){const aim=this.aim;return aim.lengthSq()===0?0:forward(this.heading,this.pitch).angleTo(aim)/RAD}
  get powerLimit(){return this.rocket.lit&&!this.rocket.cutoff}
  get title(){
    if(this.waiting&&this.phase==='hold')return 'Orbit wait'
    const cruise=this.torch?'Sublight':this.speed>C?'Warp cruise':'Warp transit'
    return {pad:'Prelaunch',countdown:'Countdown',ascent:'Ascent',hold:this.altitude<1000?'Coast':'Inertial',align:'Aligning',cruise,pass:this.encounter?'Flyby':'Survey',orbit:'Orbit',release:'Releasing',complete:'Group cleared',lost:'Terminated'}[this.phase]
  }
  get burnRate(){return this.autoTime&&this.phase==='ascent'?1+6*smooth(.015,.42,this.altitude)+6*smooth(80,148,this.altitude):1}
  get clockRate(){
    if(!this.autoTime)return 1
    if(this.playback)return this.playback.rate
    if(this.waiting&&this.phase==='hold'&&this.nearEarth)return 120
    return this.phase==='align'||this.phase==='hold'?this.taper.rate:this.burnRate
  }
  get timeToApproach(){
    if(this.torch)return this.torch.remaining
    if(!this.warp||!this.warp.rate||this.warp.manual)return Infinity
    return (this.warp.seconds-this.warp.time)/this.warp.rate
  }
  get blockedBy(){
    const goal=this.aimPoint,body=this.focus
    if(earthObstructs(this.position,goal))return earth
    if(!body||body===earth||body===this.target.target&&this.phase==='cruise')return null
    return obstructed(this.motion.x,goal.clone().sub(body.position),body.radius*1.04)?body:null
  }
  get masked(){return !!this.blockedBy}
  reset(){Object.assign(this,new Mission(this.send,this.rays));this.send('switch','Pad ready')}
  selectDrive(option:Drive|'auto'){
    if(this.navigating||this.ended){this.send('caution','Stop drive before changing profile');return}
    this.driveChoice=option
    this.send('switch',option==='auto'?'Flight plan profiles':option==='warp'?'Alcubierre warp · One leg':'1 g sublight · One leg')
  }
  setAssist(enabled:boolean) {
    this.assisted=enabled;this.alignOnly=false
    if(enabled){
      this.trim={pitch:0,yaw:0,roll:0}
      if(this.warp?.manual){
        this.hold('Reacquiring track')
        if(this.phase==='hold')this.engage()
        else this.rearm=true
      }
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
    if(this.phase==='release'){this.rearm=false;return}
    if(this.inOrbit){
      if(!this.courseOverride)this.leg++
      this.courseOverride=null
      this.driveChoice='auto'
      this.hold('Orbit retained · Select GO to depart')
      this.resetArrival()
      return
    }
    if(this.navigating){this.hold('Drive disengaged');return}
    if(this.ended)return
    if(!this.inSpace||this.armed){
      if(this.waiting)this.taper.start(this.nearEarth?1:this.clockRate)
      this.armed=!this.armed
      this.send('switch',this.armed?'Drive armed for 100 km':'Drive disarmed')
      return
    }
    this.engage()
  }
  private waitForClearance(blocker:Body) {
    const rate=this.clockRate
    // A line of sight can close during the slew. Keep free fall and the pilot's armed
    // departure, but restart the charge once the new direction clears the limb.
    if(this.phase==='align'){this.phase='hold';this.charge=0}
    const parking=this.focus===blocker&&(blocker!==earth||this.altitude<1500&&elements(this.motion,earth).periapsis>100)
    this.armed=this.phase==='ascent'||parking
    if(this.phase==='hold'){
      let target=1
      if(parking&&!this.nearEarth){
        // dφ/dt ≤ H/r². Scale to at most 1/6 rad per pilot second even at periapsis.
        const {periapsis,h}=elements(this.motion,blocker)
        const nearest=blocker.radius+Math.max(0,periapsis)
        target=clamp(nearest**2/(6*Math.max(.001,h.length())),1,1e6)
      }
      this.taper.start(rate,target)
    }
    this.send(this.armed?'ready':'caution',this.armed?'Armed · Waiting for clear track':blocker.name+' blocks path')
  }
  private engage() {
    const blocker=this.blockedBy
    if(blocker){this.waitForClearance(blocker);return}
    if(this.remaining<1){this.armed=false;this.send('caution','Select a new target');return}
    this.taper.start(this.clockRate)
    this.rocket.lit=false;this.rocket.thrustN=this.rocket.throttle=0;this.armed=true
    if(this.throttle<.01)this.throttle=1
    this.phase='align'
    this.send('ready','Align · '+this.target.target.name)
  }
  private resetArrival() {this.capture=false;this.periapsisFactor=1;this.preview=null}
  selectLeg(index:number){
    if(index<0||index>=route.length)return
    if(this.navigating)this.hold('Course changed')
    this.resetArrival();this.leg=index;this.courseOverride=null
    this.send('switch','Course · '+this.target.target.name)
  }
  selectBody(body:Body) {
    const known=route.findIndex(x=>x.target===body)
    if(known>=0){this.selectLeg(known);return}
    const origin=this.position,d=body.position.clone().sub(origin),span=d.length()
    if(span<10000||body===earth){this.send('caution','Target unavailable');return}
    if(this.navigating)this.hold('Course changed')
    this.resetArrival()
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
    }else if(phase==='hold'||phase==='align')this.coast(this.waiting&&this.nearEarth?delta:this.taper.step(dt,this.autoTime),dt)
    else if(phase==='cruise')this.transit(dt)
    else if(phase==='release')this.release(dt)
    else if(phase==='pass'||phase==='orbit')this.pass(dt)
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
      const k=this.phase==='pass'||this.inOrbit||this.approach?6:2.95
      this.turn.x=damp(this.turn.x,clamp((aim.pitch-this.pitch)*k,-rate,rate),14,dt)
      this.turn.y=damp(this.turn.y,clamp(signed(aim.heading-this.heading)*k,-rate,rate),14,dt)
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
      if(this.altitude<99){this.hold('Unsafe transfer path');return}
      const blocker=this.blockedBy
      if(blocker){this.waitForClearance(blocker);return}
      this.charge=clamp(this.charge+dt*(this.error<5?.55:-.35))
      if(this.charge>=1)this.startTransit()
    }
  }
  private startTransit() {
    const track=new Track(this.motion,this.target,this.capture,this.periapsisFactor)
    if(track.length<1||track.encounter&&track.start.position.distanceTo(track.encounter.body.position)<track.encounter.body.radius){
      this.hold('Select another course')
      return
    }
    if(this.driveType==='warp'){
      this.warp=new WarpDrive(track,this.target)
    }else{
      const torch=new Torch(track.destination.sub(track.from),momentum(track.start.v),momentum(track.end.v),this.target.seconds,this.throttle)
      if(!torch.plan.valid){this.hold('No sublight solution · Change course');return}
      this.torch=torch
      this.playback=this.transferClock(torch,track,torch.seconds)
    }
    this.track=track
    this.phase='cruise'
    this.lastCruiseStage=this.segment
    this.send(this.warp?'warp':'ready',this.warp?'Warp bubble engaged':'Sublight · 1 g drive')
  }

  private transferClock(torch:Torch,track:Track,budget:number) {
    if(!isFinite(torch.plan.duration))return null
    const approach=track.encounter?torch.plan.timeWithin(5*track.encounter.periapsis):0
    return new Playback(torch.plan.duration,budget,'transfer',this.clockRate,approach)
  }

  private burn(dt:number) {
    const torch=this.torch!,track=this.track!,motion=this.motion
    if(torch.setThrottle(this.throttle)){
      const budget=Math.max(2,torch.seconds*(1-this.driveProgress))
      this.playback=this.transferClock(torch,track,budget)
    }
    const time=this.playback?.step(dt,torch.time,torch.remaining,this.autoTime)??dt
    const old=motion.local,oldQ=torch.q
    const sample=torch.advance(time)
    const departure=sample.offset.lengthSq()<sample.toGo.lengthSq()
    const point=departure?track.start:track.end
    const offset=departure?sample.offset:sample.toGo.clone().negate()
    // Match the same coordinate derivative at a finite-radius chart boundary. The change of
    // metric is confined to a short overlap. A distant coast uses the exact Minkowski clock.
    const field=point.anchor?1-smooth(0,Math.min(point.x.length()*.4,track.length*.2),offset.length()):0
    const v=velocity(sample.q)
    if(field)point.place(motion,offset,v,field)
    else motion.set(null,point.position.add(offset),sample.q)
    // Keep the analytic flat-space integral and add only the metric correction across
    // the endpoint overlap. Weak-field delays remain resolvable over a multi-year flight.
    const now=motion.local
    const gravity=(old.gravity+now.gravity)*sample.elapsed/2
    const correction=(old.gravity?old.motion-flatDelayRate(oldQ):0)+(now.gravity?now.motion-flatDelayRate(sample.q):0)
    motion.clocks.advance(sample.elapsed,gravity,sample.lag+sample.elapsed*correction/2)
    this.load=Math.abs(sample.acceleration)/TORCH_G
    return sample.finished
  }

  private transit(dt:number) {
    const track=this.track!
    if(!this.assisted&&this.error>38){this.hold('Course deviation · Drive cut');return}
    const blocker=this.blockedBy
    if(blocker){this.hold(blocker.name+' blocks path');return}
    let finished=false,crossed=false
    if(this.warp){
      const stick=this.assisted?null:forward(this.heading,this.pitch)
      const step=this.warp.update(this.motion,dt,this.throttle,this.assisted?0:this.error,stick)
      finished=step.finished
      crossed=step.crossed
    }else finished=this.burn(dt)
    const atLimit=finished&&track.exitsGroup&&(!this.warp?.manual||this.position.distanceTo(GROUP_CENTER)>=GROUP_RADIUS*(1-8*Number.EPSILON))
    if(crossed||atLimit){
      this.stop()
      this.phase='complete'
      this.send('win','Local Group cleared')
    }else if(this.warp?.manual&&this.warp.speed>0&&this.limitTime()<=1.25){
      this.hold('Local Group limit')
    }else if(finished){
      if(this.warp?.manual||track.exitsGroup){this.hold('Track ended · Reacquire course');return}
      this.enterOrbit(track)
    }else if(this.segment!==this.lastCruiseStage){
      this.lastCruiseStage=this.segment
      if(this.segment==='Braking'||this.approach)this.send('ready',this.segment+' · '+this.target.target.name)
    }
  }

  private enterOrbit(track:Track) {
    // The endpoint is already the initial state of the next solution. No velocity assignment here.
    this.track=null;this.warp=null;this.torch=null;this.playback=null
    this.load=this.charge=0
    this.passTime=this.arcTime=this.passGravity=this.passKinetic=0
    const arc=this.encounter=track.encounter
    this.phase=arc?.bound?'orbit':'pass'
    if(arc){
      this.playback=new Playback(arc.duration,arc.duration/arc.rate,arc.bound?'orbit':'pass')
      this.send('arrive',arc.body.name+(arc.bound?' orbit established':' flyby'))
    }else{
      this.surveyOrigin.copy(this.position)
      this.send('arrive',this.target.target.name+' survey drift')
    }
  }

  private pass(dt:number) {
    const arc=this.encounter
    if(arc){
      const previous=this.arcTime
      const step=this.playback!.step(dt,previous,arc.bound?Infinity:arc.duration-previous,this.autoTime)
      const t=this.arcTime=arc.bound?previous+step:Math.min(arc.duration,previous+step)
      const state=arc.state(t)
      const cycle=Math.floor(t/arc.duration)
      this.passTime=arc.bound?t/arc.duration-cycle:t/arc.duration
      this.motion.set(arc.body,state.x,state.w)
      this.motion.clocks.advance(t-previous,state.grav-this.passGravity,state.kinetic-this.passKinetic)
      this.passGravity=state.grav;this.passKinetic=state.kinetic
      const peri=(arc.bound?cycle:0)*arc.duration+arc.closestTime
      if(previous<peri&&t>=peri)this.send('ready',arc.body.name+' periapsis')
      if(arc.bound){
        if(cycle>Math.floor(previous/arc.duration))this.send('ready',arc.body.name+' apoapsis · Orbit '+(cycle+1))
        return
      }
    }else{
      const before=this.passTime
      this.passTime=1-before<=dt/surveySeconds+1e-12?1:before+dt/surveySeconds
      this.motion.x.copy(this.surveyOrigin).addScaledVector(this.motion.velocity,this.passTime*surveySeconds)
      this.motion.clocks.advance((this.passTime-before)*surveySeconds,0,(this.passTime-before)*surveySeconds*this.motion.local.motion)
      if(before<.5&&this.passTime>=.5)this.send('ready',this.target.target.name+' survey')
    }
    if(this.passTime>=1){
      this.driveChoice='auto'
      this.playback=null
      this.resetArrival()
      if(this.courseOverride){this.courseOverride=null;this.hold('Flyby complete');return}
      this.leg++;this.encounter=null
      this.taper.start(1)
      this.armed=true;this.phase='align'
      this.send('switch','Next · '+this.target.target.name)
    }
  }

  // During a cubic release the mean shift is half the initial value. Solve for the
  // available interval along that velocity, including any flat-space drift.
  private limitTime() {
    const v=this.motion.coordinateVelocity.addScaledVector(this.warp!.shift,.5),speed=v.length()
    return speed>0?boundaryDistance(this.position,v.normalize())/speed:Infinity
  }

  // A pilot cutoff sheds the coordinate shift over a finite distance. The geodesic drift survives.
  private release(dt:number) {
    const h=this.releaseDuration,a=this.releaseTime/h
    this.releaseTime=Math.min(h,this.releaseTime+dt)
    const b=this.releaseTime/h
    const integral=(u:number)=>u-u**3+.5*u**4
    this.motion.advance((b-a)*h)
    this.motion.translate(this.releaseShift.clone().multiplyScalar(h*(integral(b)-integral(a))))
    const warp=this.warp!
    warp.shift.copy(this.releaseShift).multiplyScalar(1-smooth(0,1,b))
    warp.speed=warp.shift.length()
    warp.distanceLeft=this.aimPoint.distanceTo(this.position)
    if(b>=1){
      this.stop()
      if(this.releaseAtLimit){
        this.phase='complete'
        this.send('win','Local Group cleared')
        return
      }
      this.phase='hold'
      this.send('ready','Field released · Coasting')
      if(this.rearm){this.rearm=false;this.engage()}
    }
  }

  private stop() {
    this.playback=null
    this.preview=null
    if(this.track&&!this.focus){
      const position=this.position
      // A cutoff can still be inside the departure body's gravity well after the flat transfer began.
      for(const body of [this.track.end.anchor,this.track.start.anchor,earth,sgrA]){
        if(!body)continue
        const offset=position.clone().sub(body.position),r=offset.length()
        if(!gravityOf(body)||r<=body.radius||r>Math.max(100*body.radius,body===earth?1e6:0))continue
        this.motion.set(body,offset,fromLocalVelocity(offset,this.motion.velocity,gravityOf(body)))
        break
      }
    }
    if(this.motion.field!==1){
      const local=this.motion.velocity
      this.motion.set(this.focus,this.motion.x,fromLocalVelocity(this.motion.x,local,gravityOf(this.focus)))
    }
    this.track=null;this.warp=null;this.torch=null;this.encounter=null
    this.load=this.charge=0;this.armed=false
  }
  private fail(reason:string) {
    this.stop();this.phase='lost';this.reason=reason;this.rocket.throttle=0
    this.send('fail',reason)
  }
  private hold(message:string) {
    if(this.phase==='release')return
    if(this.warp&&this.warp.speed>1e-6){
      this.releaseTime=0
      const limit=this.limitTime()
      this.releaseDuration=Math.min(1.25,limit,this.warp.manual?Infinity:1.5*this.remaining/this.warp.speed)
      this.releaseAtLimit=this.releaseDuration===limit
      if(this.releaseDuration>1e-6){
        this.releaseShift.copy(this.warp.shift)
        this.armed=false;this.rearm=false;this.phase='release'
        this.send('ready',message+' · Releasing field')
        return
      }
    }
    this.taper.start(this.encounter||this.phase==='ascent'||this.phase==='align'?this.clockRate:1)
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
