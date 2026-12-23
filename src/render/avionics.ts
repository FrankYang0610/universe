import { observedSource } from '../flight/warpLight.ts'
import { boostRay } from '../flight/spacetime.ts'
import { elements, orbitPath } from '../flight/geodesic.ts'
import { BUBBLE_RADIUS, bubbleShape, bubbleGeometry } from '../flight/transit.ts'
import { TORCH_G, TorchPlan, momentum } from '../flight/burn.ts'
import { predict, subpoint as geo } from '../flight/prediction.ts'
import { Vector3 } from 'three'
import type { Console } from '../flight/console.ts'
import { BOOST, TANK } from '../flight/booster.ts'
import type { Mission } from '../flight/mission.ts'
import { AU, GROUP_CENTER, GROUP_RADIUS, GALACTIC_POLE, NORTH_POLE, nearby, solarBodies, attitude, bearing, C, clamp, clockText, coordinates, EARTH_R, forward, LY, magnitude, namedStars, RAD, range, route, signed } from '../flight/universe.ts'
import { displays, type Cockpit } from './cockpit.ts'
import type { Art } from './assets.ts'

const cyan='#67dafa', green='#68f1b0', ivory='#eff6ff', muted='#9aafc3', amber='#ffc375', border='#38516a', base='#040c15'
type Ctx=CanvasRenderingContext2D
function txt(c:Ctx,s:string,x:number,y:number,size=15,col=ivory,align:CanvasTextAlign='center',numeric=false) {
  c.fillStyle=col;c.textAlign=align;c.textBaseline='middle'
  c.font=(numeric?'500 ':'600 ')+size+(numeric?'px "IBM Plex Mono",monospace':'px "Barlow Condensed",sans-serif')
  c.fillText(s,x,y)
}
function box(c:Ctx,x:number,y:number,w:number,h:number,color:string) {c.fillStyle=color;c.fillRect(x,y,w,h)}
function path(c:Ctx,coords:number[],color:string,width=1.5,fill=false) {
  c.beginPath()
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
  if(fill){c.fillStyle=color;c.fill()}
  else{c.lineWidth=width;c.strokeStyle=color;c.stroke()}
}
function circle(c:Ctx,x:number,y:number,r:number,color:string,width=1.5) {
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
}
function header(c:Ctx,width:number,title:string,mode:string,color=green) {
  box(c,0,0,width,312,base);box(c,0,0,width,31,'#0f2030')
  txt(c,title,12,15,17,cyan,'left');txt(c,mode,width-12,15,16,color,'right')
  path(c,[0,31,width,31],border)
}
function row(c:Ctx,y:number,name:string,value:string,width=320,color=ivory) {
  txt(c,name,14,y,17,muted,'left');txt(c,value,width-14,y,17,color,'right',true)
  path(c,[14,y+17,width-14,y+17],'#263847',1)
}
function foot(c:Ctx,w:number,actions:string[]) {
  const step=w/actions.length
  actions.forEach((label,i)=>{
    box(c,i*step+3,276,step-6,32,'#152838')
    path(c,[i*step+3,276,(i+1)*step-3,276],'#466079')
    txt(c,label,(i+.5)*step,292,16,label.includes('ON')||label.includes('ARMED') ? green:cyan)
  })
}
const speedText=(v:number):string=>v<0?'−'+speedText(-v):v>C*.02?magnitude(v/C,2)+' c':v>=1?v.toFixed(v>=100?0:2)+' km/s':Math.round(v*1000)+' m/s'
const small=(v:number)=>Math.abs(v)>1e5?v.toExponential(2):v.toFixed(2)
const mark=(n:number)=>Math.abs(n)<.05?'0.0°':(n>0?'+':'')+n.toFixed(1)+'°'
const driveMode=(f:Mission)=>f.navigating ? (f.phase==='align'?'CHARGING':f.phase==='pass'?f.encounter?'FLYBY':'SURVEY':f.inOrbit?'CAPTURED':f.phase==='release'?'RELEASE':f.approach?'APPROACH':'ENGAGED') : f.armed?'ARMED':f.inSpace?'READY':'STBY'
const thrustText=(f:Mission)=>f.phase==='complete'||f.phase==='lost'?'RESTART':f.phase==='pad'?'IGNITION':f.phase==='countdown'?'HOLD':f.phase==='ascent'?(f.powerLimit?'CUTOFF':'RELIGHT'):f.navigating?'STOP':f.altitude<1500?'RELIGHT':'HOLD'
function arcs(c:Ctx,x:number,y:number,name:string,value:number,unit:string,readout:string) {
  const start=.731*Math.PI,span=1.538*Math.PI
  const point=(t:number,r:number)=>[x+Math.cos(start+t*span)*r,y+Math.sin(start+t*span)*r]
  const arc=(a:number,b:number,color:string,thickness:number,r=58)=>{
    c.beginPath();c.arc(x,y,r,start+a*span,start+b*span);c.lineWidth=thickness;c.strokeStyle=color;c.stroke()
  }
  arc(0,1,'#293a4a',7)
  if(value>.001)arc(0,clamp(value),green,6)
  arc(0,.875,'#73d7c5',2,64);arc(.88,.96,amber,4,63);arc(.97,1,'#ed6b56',4,63)
  for(let i=0;i<=20;i++)path(c,[...point(i/20,53),...point(i/20,i%2?49:44)],i%2?muted:ivory,1.7)
  path(c,[...point(value,66),...point(value-.02,42),...point(value+.02,42)],ivory,1,true)
  txt(c,readout,x,y-5,Math.min(26,128/readout.length),green,'center',true);txt(c,unit,x,y+18,15,muted)
  txt(c,name,x,y+46,17,ivory)
}
function strip(c:Ctx,y:number,name:string,n:number,color:string) {
  txt(c,name,12,y,16,ivory,'left')
  for(let i=0;i<31;i++)box(c,68+i*5.55,y-5,4.8,11,i/31<n?color:'#233646')
  txt(c,Math.round(n*100)+'%',307,y,17,color,'right',true)
}
function lagText(seconds:number) {
  if(seconds===0)return '0.00 s'
  if(seconds<1e-6)return (seconds*1e9).toFixed(2)+' ns'
  if(seconds<.001)return (seconds*1e6).toFixed(2)+' µs'
  if(seconds<1)return (seconds*1000).toFixed(2)+' ms'
  if(seconds<600)return seconds.toFixed(3)+' s'
  return clockText(seconds)
}

function choices(c:Ctx,width:number,names:string[],active:number){
  foot(c,width,names)
  if(active>=0)box(c,4+width*active/names.length,275,width/names.length-8,3,green)
}

function relativity(c:Ctx,a:Console) {
  const f=a.f,clocks=f.motion.clocks,local=f.motion.local,beta=local.beta.length()
  const frame=f.warp?'WARP CENTER':f.torch?'SUBLIGHT':f.focus?.name.toUpperCase()??'FLAT SPACE'
  header(c,400,a.optics?'LIGHT    /    RECEIVER':'RELATIVITY    /    CLOCKS',frame)
  if(!a.optics){
    const clock=(x:number,name:string,time:number,tint:string)=>{
      txt(c,name,x,53,16,muted)
      txt(c,clockText(time),x,79,22,tint,'center',true)
    }
    clock(100,'MISSION   /   T',clocks.coordinate,ivory)
    clock(300,'SHIP   /   τ',clocks.proper,green)
    path(c,[200,45,200,94],border)
    box(c,13,104,374,35,'#112b3b')
    txt(c,'CLOCK DIFFERENCE',23,121,16,cyan,'left')
    txt(c,lagText(clocks.lag),378,121,18,amber,'right',true)
    const metric=(x:number,y:number,name:string,n:string,col:string)=>{
      txt(c,name,x,y,15,muted,'left')
      txt(c,n,x+174,y,16,col,'right',true)
    }
    metric(15,161,'LOCAL v/c',beta>0&&beta<1e-5?beta.toExponential(2):beta.toFixed(5),ivory)
    metric(211,161,'LORENTZ',local.gamma.toFixed(5),ivory)
    metric(15,194,'LAPSE',local.lapse.toFixed(5),cyan)
    metric(211,194,'dτ/dt',local.rate.toFixed(5),green)
    path(c,[15,213,385,213],border)
    txt(c,'GRAVITY DELAY',15,229,14,muted,'left')
    txt(c,'MOTION DELAY',211,229,14,muted,'left')
    txt(c,lagText(clocks.gravity),15,253,17,cyan,'left',true)
    txt(c,lagText(clocks.motion),211,253,17,green,'left',true)
  }else if(f.warp){
    const {horizon,expansion,density}=bubbleGeometry(f.warp.speed)
    row(c,54,'LOCAL DRIFT',speedText(local.velocity.length()),400,green)
    row(c,93,'SHIFT RATE',speedText(f.warp.speed),400,cyan)
    row(c,132,'FRONT NULL POINT',isFinite(horizon)?(1000*horizon).toFixed(1)+' m':'NONE',400,amber)
    row(c,171,'FRONT EXPANSION',expansion.toExponential(2)+' /s',400)
    row(c,210,'WALL ENERGY',density.toExponential(2)+' J/m³',400)
    txt(c,'FROZEN BUBBLE   /   NULL RAYS',200,251,16,amber)
  }else{
    // Source directions in the static chart. The rate includes gravitational blueshift from infinity.
    const front=local.gamma*(1+beta)/local.lapse,back=local.gamma*(1-beta)/local.lapse
    const cx=109,cy=148,r=84
    circle(c,cx,cy,r,border,1.8)
    path(c,[cx-r-7,cy,cx+r+7,cy,cx+r,cy-4,cx+r+7,cy,cx+r,cy+4],muted,1.6)
    for(let i=0;i<24;i++){
      const theta=i*2*Math.PI/24,x=Math.cos(theta),y=Math.sin(theta)
      const point=boostRay(new Vector3(x,y,0),new Vector3(beta,0,0))
      const col=point.frequency>1.01?cyan:point.frequency<.99?amber:ivory
      path(c,[cx+r*x,cy+r*y,cx+point.ray.x*(r-18),cy+point.ray.y*(r-18)],col+'70',1.1)
      circle(c,cx+point.ray.x*(r-18),cy+point.ray.y*(r-18),2,col,1.8)
    }
    txt(c,'ABERRATION',cx,49,15,muted)
    txt(c,'VELOCITY  →',cx,252,14,green)
    const info=[['AHEAD    ν / ν∞',front],['ASTERN    ν / ν∞',back],['STATIC    ν / ν∞',1/local.lapse],['SIDE RAY   /   ANGLE',Math.acos(beta)/RAD]] as const
    info.forEach(([label,n],i)=>{
      txt(c,label,218,57+55*i,15,muted,'left')
      txt(c,n.toFixed(i===3?2:5)+(i===3?'°':' ×'),218,80+55*i,18,i===0?cyan:i===1?amber:ivory,'left',true)
    })
  }
  choices(c,400,['CLOCKS','LIGHT','ATTITUDE','EVENTS'],a.optics?1:0)
}

function drivePanel(c:Ctx,a:Console){
  const f=a.f,torch=f.driveType==='torch',warping=!!f.warp
  const mode=f.ended?'SAFE':f.navigating?driveMode(f):f.armed?'ARMED':!f.inSpace?'STBY':f.masked?'MASKED':'READY'
  if(f.ended){
    header(c,320,'DRIVE RECORD',mode)
    row(c,54,'MISSION',clockText(f.met))
    row(c,93,'SHIP',clockText(f.motion.clocks.proper),320,green)
    row(c,132,'CLOCK LAG',lagText(f.motion.clocks.lag),320,amber)
    row(c,171,'PEAK LOCAL v/c',f.peakBeta.toFixed(6))
    row(c,210,'PEAK SHIFT',speedText(f.peakShift))
    row(c,249,'GRAVITY DELAY',lagText(f.motion.clocks.gravity))
    foot(c,320,['RESTART','AFT VIEW','EVENTS','MAP'])
    return
  }
  header(c,320,torch?'SUBLIGHT    /    1 G':'ALCUBIERRE    /    WARP',mode)
  const label=f.target.target.name.toUpperCase()
  txt(c,label,13,52,17,ivory,'left')
  txt(c,f.driveChoice==='auto'?'PLAN':'ONE LEG',307,52,15,cyan,'right')
  if(!f.navigating||f.phase==='align'){
    const estimate=f.previewTrack()
    const plan=torch?new TorchPlan(estimate.destination.sub(estimate.from),momentum(estimate.start.v),momentum(estimate.end.v),f.throttle):null
    const time=plan?plan.duration:f.target.seconds/f.throttle
    const proper=plan&&isFinite(time)?plan.sample(time).proper:time
    row(c,91,'COORD. TIME',isFinite(time)?clockText(time):'IDLE')
    row(c,130,'SHIP TIME',isFinite(proper)?clockText(proper):'IDLE',320,green)
    row(c,169,'CLEARANCE',!f.inSpace?'100 km':f.masked?'OCCULTED':'CLEAR',320,f.inSpace&&!f.masked?green:amber)
    row(c,208,'LOCK ERROR',mark(f.error))
    strip(c,250,'CHG',f.charge,cyan)
  }else if(warping){
    const {horizon}=bubbleGeometry(f.warp!.speed)
    const x=(u:number)=>160+u*105
    const profile=Array.from({length:211},(_,i)=>{const u=(i-105)/80;return [x(u),143-51*bubbleShape(u*BUBBLE_RADIUS)]})
    path(c,[14,143,306,143],border)
    path(c,profile.flat(),cyan,2.6)
    path(c,[149,124,156,118,156,113,171,121,156,128,156,123],green,1.5,true)
    txt(c,'AFT',14,81,13,muted,'left');txt(c,'FWD',306,81,13,muted,'right')
    if(isFinite(horizon)){const s=x(clamp(horizon/BUBBLE_RADIUS,0,1.35));path(c,[s,79,s,149],amber,2.6)}
    row(c,172,'SHIFT',speedText(f.warp!.speed),320,cyan)
    row(c,210,'NULL POINT',isFinite(horizon)?(horizon*1000).toFixed(1)+' m':'NONE',320,amber)
    row(c,249,'LOCAL DRIFT',speedText(f.motion.velocity.length()),320,green)
  }else if(f.torch){
    const accel=f.torch.acceleration/TORCH_G
    row(c,91,'MODE',accel<0?'BRAKING':accel>0?'ACCELERATING':'COAST')
    row(c,130,'PROPER ACCEL',accel.toFixed(2)+' g')
    row(c,169,'LOCAL v/c',(f.speed/C).toFixed(5),320,green)
    row(c,208,'LORENTZ',f.motion.local.gamma.toFixed(5))
    row(c,247,'REMAINING',isFinite(f.timeToApproach)?clockText(f.timeToApproach):'IDLE')
  }else{
    row(c,91,'ELAPSED',clockText(f.met))
    row(c,130,'SHIP',clockText(f.motion.clocks.proper))
    row(c,169,'LOCAL SPEED',speedText(f.speed))
    row(c,208,'LAPSE',f.motion.local.lapse.toFixed(6))
    strip(c,249,f.inOrbit?'ORBIT':'PASS',f.passTime,cyan)
  }
  choices(c,320,['PLAN','1 G','WARP',f.inOrbit?'RELEASE':f.navigating?'STOP':f.armed?'DISARM':'ARM'],['auto','torch','warp'].indexOf(f.driveChoice))
}


function propulsion(c:Ctx,a:Console) {
  const f=a.f,b=f.rocket,page=a.pages[0]
  if(page===3){drivePanel(c,a);return}
  const stage=b.attached?'S1':'S2'
  const deep=f.navigating||f.phase==='complete'||f.phase==='hold'&&f.altitude>1500
  if(page===0&&deep){
    const arc=f.encounter
    const complete=f.phase==='complete',coasting=f.phase==='hold',passing=f.phase==='pass'||f.inOrbit
    const inC=complete||f.speed>=.01*C
    const speed=inC?f.speed/C:f.speed
    const amount=f.phase==='align'?f.charge:passing?f.passTime:coasting?f.throttle:complete?1:clamp(f.driveProgress)
    const level=arc?f.speed/arc.state(arc.closestTime).velocity.length():f.torch?f.speed/C:Math.log10(1+f.speed)/19
    header(c,320,f.inOrbit?'BOUND ORBIT':arc?'GEODESIC PASS':coasting?'FREE FLIGHT':complete?'FLIGHT RECORD':passing?'SURVEY DRIFT':f.driveType==='torch'?'SUBLIGHT    /    1 G':'WARP DRIVE',complete?'SAFE':coasting?'COAST':f.phase==='align'?'CHARGING':f.survey?'INERTIAL':f.segment.toUpperCase())
    arcs(c,79,109,f.warp?'TRACK':'LOCAL',clamp(level),inC?'× c':'km/s',magnitude(speed,2))
    arcs(c,241,109,f.phase==='align'?'CHARGE':f.inOrbit?'CYCLE':passing?'PASS':coasting?'DEMAND':'LEG',amount,'%',(amount*100).toFixed(1))
    path(c,[11,174,309,174],border)
    if(complete){
      row(c,195,'PEAK SPEED',speedText(f.peakSpeed))
      row(c,236,'PEAK LOAD',f.peakLoad.toFixed(2)+' g')
    } else {
      strip(c,194,'THR',f.throttle,cyan)
      const frame=arc||coasting&&f.localOrbit
      txt(c,f.torch?'LORENTZ':f.warp?'LOCAL':frame?'FRAME':'LOCK',12,222,15,muted,'left')
      txt(c,f.torch?f.motion.local.gamma.toFixed(5):f.warp?speedText(f.motion.velocity.length()):frame?f.focus!.name.toUpperCase():f.error.toFixed(2)+'°',308,222,16,frame||f.error<5?green:amber,'right',true)
      txt(c,passing?'NEXT':'TARGET',12,252,15,muted,'left')
      const next=passing?(f.courseOverride?'INERTIAL COAST':route[f.leg+1].target.name):f.target.target.name
      txt(c,next.toUpperCase(),308,252,17,ivory,'right')
    }
    foot(c,320,complete?['RESTART','AFT VIEW','EVENTS','MAP']:[f.navigating?'PROFILE':'DRIVE','THR −','THR +',f.inOrbit?'RELEASE':f.navigating?'STOP':'ENGAGE'])
    return
  }
  header(c,320,['PROPULSION','PROPELLANT','POWER DISTRIBUTION','','SYSTEM CHECK'][page],stage+'  /  '+(f.thrust>.01?'BURN':f.onPad?'READY':'COAST'))
  if(page===0){
    arcs(c,79,109,'THRUST',f.thrust,'%',(f.thrust*100).toFixed(1))
    arcs(c,241,109,'LOAD',clamp(f.load/4.5),'G',f.load.toFixed(2))
    path(c,[11,174,309,174],border)
    strip(c,193,'STG 1',b.firstFuel/BOOST,green)
    strip(c,217,'STG 2',b.mainFuel/TANK,green)
    strip(c,241,'THR',f.throttle,cyan)
    txt(c,'DRV',14,263,15,muted,'left')
    txt(c,driveMode(f),50,263,15,f.armed?green:amber,'left')
    txt(c,'Q  '+f.q.toFixed(1)+' kPa',307,263,14,ivory,'right',true)
  } else if(page===1){
    row(c,54,'WET MASS',(b.mass/1000).toFixed(2)+' t')
    row(c,93,'STAGE 1',(b.firstFuel/1000).toFixed(2)+' t')
    row(c,132,'STAGE 2',(b.mainFuel/1000).toFixed(2)+' t')
    row(c,171,'THRUST',(b.thrustN/1e6).toFixed(2)+' MN')
    row(c,210,a.vent>0?'VENT OPEN':'TANK PRESS',b.tankPressure.toFixed(1)+' kPa',320,a.vent>0?amber:green)
    row(c,249,'ACCEL',b.acceleration.toFixed(1)+' m/s²')
  } else if(page===2){
    row(c,54,'BUS',a.knobValue('bus'))
    row(c,93,'BUS VOLTAGE',a.volts.toFixed(1)+' V',320,green)
    a.battery.forEach((on,i)=>row(c,132+i*39,'BATTERY '+(i+1),on?'ONLINE':'ISOLATED',320,on?green:amber))
    row(c,210,'AUXILIARY',a.apu?'ONLINE':'STANDBY')
    row(c,249,'DISPLAYS','3 ONLINE',320,green)
  } else {
    row(c,54,'ELECTRICAL',a.powered?'NOMINAL':'OFF',320,green)
    row(c,93,'GUIDANCE',f.assisted?'AUTO':'MANUAL',320,f.assisted?green:amber)
    row(c,132,'S1 LATCH',b.attached?'LOCKED':'FREE')
    row(c,171,'IGNITION GUARD',a.covers[1]?'LIFTED':'CLOSED')
    row(c,210,'PEAK Q',f.maxQ.toFixed(1)+' kPa')
    row(c,249,'CAUTION',a.warn?'CHECK LOG':'CLEAR',320,a.warn?amber:green)
  }
  foot(c,320,f.ended?['RESTART','AFT VIEW','EVENTS','MAP']:[f.navigating?'PROFILE':thrustText(f),'THR −','THR +',f.inOrbit?'RELEASE':f.navigating?'STOP':f.armed?'DISARM':f.inSpace?'ENGAGE':'ARM'])
}

function attitudeBall(c:Ctx,f:Mission) {
  const cx=200,cy=147,r=91
  const launch=f.onPad||f.phase==='ascent'
  const aim=launch?bearing(f.rocket.thrustAxis):{ heading:f.heading,pitch:f.pitch }
  const inverse=attitude(launch&&f.rocket.pitch>89.75?f.heading:aim.heading,aim.pitch,f.bank).invert()
  c.save();c.translate(cx,cy)
  circle(c,0,0,r+5,'#354954',2)
  circle(c,0,0,r+18,'#273544',1)
  for(let deg=0;deg<360;deg+=5){
    c.save();c.rotate((deg-f.bank)*RAD)
    const len=deg%30===0?12:deg%10===0?7:4
    path(c,[0,-r-6,0,-r-6-len],deg%30===0?ivory:muted,deg%30===0?2.3:1)
    c.restore()
  }
  path(c,[-6,-r-19,6,-r-19,0,-r-9],amber,1,true)
  c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.clip()
  const g=c.createRadialGradient(-29,-42,4,2,5,r*1.11)
  g.addColorStop(0,'#1d6594');g.addColorStop(.56,'#123e64');g.addColorStop(.88,'#071e37');g.addColorStop(1,'#020912')
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
  const point=(lon:number,lat:number)=>forward(lon,lat).applyQuaternion(inverse)
  const curve=(longitude:boolean,level:number) => {
    const main=level%30===0
    c.beginPath()
    let connected=false
    for(let j=longitude?-90:0;j<=(longitude?90:360);j+=4) {
      const v=point(longitude?level:j,longitude?j:level)
      if(v.z>.02){connected=false;continue}
      if(!connected)c.moveTo(v.x*r,-v.y*r)
      else c.lineTo(v.x*r,-v.y*r)
      connected=true
    }
    c.strokeStyle=level===0?amber:main?'#d8edfb':'#699abc'
    c.lineWidth=level===0?2:main?1.25:.68;c.stroke()
  }
  for(let d=0;d<360;d+=15)curve(true,d)
  for(let d=-75;d<90;d+=15)curve(false,d)
  for(let a=0;a<360;a+=45) {
    for(const b of [-60,0,60]) {
      const v=point(a,b)
      if(v.z>-.45)continue
      const x=v.x*r, y=-v.y*r
      box(c,x-12,y-7,24,14,'#143858')
      txt(c,String(a).padStart(3,'0'),x,y,11,ivory,'center',true)
    }
  }
  // Amber denotes thrust, green denotes velocity, and the cyan diamond denotes the loaded course.
  function indicator(vector:Vector3,shape:number,color:string) {
    const p=vector.clone().normalize().applyQuaternion(inverse)
    const k=Math.min(.92/Math.max(.0001, Math.hypot(p.x,p.y)),p.z>0?10:1)
    const x=p.x*k*r,y=-p.y*k*r
    if(shape===0){circle(c,x,y,6,color,2.2);path(c,[x-14,y,x-6,y],color,2);path(c,[x+6,y,x+14,y],color,2);path(c,[x,y-6,x,y-14],color,2)}
    if(shape===1)path(c,[x,y-9,x+8,y,x,y+9,x-8,y,x,y-9],color,2.6)
    if(shape===2){path(c,[x-9,y-9,x+9,y+9],color,2.4);path(c,[x+9,y-9,x-9,y+9],color,2.4)}
  }
  if(!f.onPad&&!f.ended&&f.speed>0)indicator(f.flightVelocity,0,green)
  indicator(f.aim,1,cyan)
  if(launch)indicator(f.rocket.thrustAxis,2,amber)
  else circle(c,0,0,3,ivory,1.5)
  c.restore()
}

function guidance(c:Ctx,a:Console) {
  const f=a.f, page=a.pages[1], r=f.rocket
  if(page===4){relativity(c,a);return}
  const origin=f.focus?.name.toUpperCase()??'ICRF'
  const centre=f.localOrbit?origin:'EARTH'
  header(c,400,['GNC    /    ATTITUDE',f.localOrbit?origin+'    /    GEODESIC':f.planned?'ARRIVAL SOLUTION':'INTERSTELLAR TRACK','ASCENT PROFILE',centre+'    /    ICRF AXES','','MISSION EVENTS'][page],f.assisted?'AUTO':'MANUAL',f.assisted?green:amber)
  if(page===0){
    attitudeBall(c,f)
    const local=f.phase==='ascent'||f.onPad
    const speed=a.inertial&&!f.ended?f.motion.velocity.length():f.speed
    const rows=[f.localOrbit&&origin!=='EARTH'?['RANGE',range(f.motion.x.length())]:f.altitude>1e5?['EARTH',range(f.position.length())]:['ALTITUDE',range(f.altitude)], [a.inertial?('LOCAL VEL'):f.warp?'TRACK':'SPEED',speedText(speed)],['THROTTLE',Math.round(f.throttle*100)+' %']]
    for(let i=0;i<3;i++) {
      const y=62+69*i
      txt(c,rows[i][0],12,y,16,muted,'left')
      const [n,...unit]=rows[i][1].split(' ')
      txt(c,n,12,y+21,n.length>6?14:19,ivory,'left',true)
      txt(c,unit.join(' '),12,y+41,14,cyan,'left')
    }
    const angles=[f.bank,local?r.pitch:f.pitch,local&&r.altitude<.1?f.heading:local?bearing(r.thrustAxis).heading:f.heading]
    ;['ROLL','PITCH','YAW'].forEach((name,i)=>{
      const y=62+i*69
      txt(c,name,388,y,16,muted,'right')
      txt(c,(i===2?angles[i].toFixed(1)+'°':mark(angles[i])),388,y+21,17,ivory,'right',true)
      const trim=[f.trim.roll,f.trim.pitch,f.trim.yaw][i]
      txt(c,'TR '+trim.toFixed(1),388,y+41,14,trim===0?cyan:amber,'right')
    })
    txt(c,'× THR',131,264,13,amber);txt(c,'○ VEL',198,264,13,green);txt(c,'◇ TGT',268,264,13,cyan)
  }else if(page===1) {
    if(f.localOrbit)orbitView(c,f)
    else if(f.planned&&!f.warp?.manual&&f.phase==='cruise') {
      const arc=f.planned
      row(c,54,arc.bound?'ORBIT INSERTION':'FLYBY',arc.body.name.toUpperCase(),400,cyan)
      row(c,93,'PERIAPSIS ALT',range(arc.periapsis-arc.body.radius),400)
      row(c,132,arc.bound?'APOAPSIS ALT':'B-PLANE OFFSET',arc.bound?range(arc.apoapsis-arc.body.radius):range(arc.impact),400)
      row(c,171,arc.bound?'RADIAL PERIOD':'EXCESS SPEED',arc.bound?clockText(arc.duration):speedText(arc.vInfinity),400)
      row(c,210,'PERIAPSIS SPEED',speedText(arc.state(arc.closestTime).velocity.length()),400)
      row(c,249,f.segment.toUpperCase(),isFinite(f.timeToApproach)?'T−'+clockText(Math.ceil(f.timeToApproach)):'—',400,green)
    }else {
      row(c,54,'COURSE',f.target.target.name.toUpperCase(),400,cyan)
      row(c,93,'FROM EARTH',range(f.position.length()),400)
      const survey=f.survey
      row(c,132,survey?'FROM FIX':'TO FIX',range(survey?.distance??f.remaining),400)
      row(c,171,'TRACK SPEED',speedText(f.speed),400)
      row(c,210,'DRIVE',f.ended?'OFF':driveMode(f),400)
      if(survey||f.releaseLeft)row(c,249,survey?'SURVEY LEFT':'RELEASE LEFT',(survey?.left??f.releaseLeft).toFixed(2)+' s',400,green)
      else row(c,249,'APPROACH',isFinite(f.timeToApproach)?'T−'+clockText(Math.ceil(f.timeToApproach)):'—',400)
    }
  } else if(page===2){
    for(let i=0;i<=5;i++){path(c,[39,70+i*29,379,70+i*29],border,.85);txt(c,String((5-i)*50),33,70+i*29,13,muted,'right')}
    for(let i=0;i<=5;i++){path(c,[39+i*68,70,39+i*68,215],border,.85);txt(c,String(i*100),39+i*68,231,12,muted)}
    txt(c,'ALT    km',14,50,15,cyan,'left');txt(c,'SPEED   0–10 km/s',385,50,15,green,'right')
    for(const series of [1,2])path(c,a.history.filter(p=>p[0]<=500).flatMap(p=>[39+p[0]*.68,215-145*clamp(p[series]/(series===1?250:10))]),series===1?cyan:green,2.8)
    txt(c,'MISSION TIME   /   s',200,254,15,muted)
  } else if(page===3){
    const position=f.localOrbit?f.motion.x:f.position
    const units=position.length()>1e10?'ly':'km'
    const factor=units==='ly'?LY:1
    position.toArray().forEach((n,i)=>row(c,54+i*39,'XYZ'[i]+'    POSITION',small(n/factor)+' '+units,400,cyan))
    f.flightVelocity.toArray().forEach((n,i)=>row(c,171+i*39,'XYZ'[i]+(f.warp?'    TRACK VEL':'    LOCAL VEL'),Math.abs(n)>1e5?speedText(n):n.toFixed(4)+' km/s',400))
  }else{
    if(!a.events.length)txt(c,'Awaiting ignition',200,136,20,muted)
    a.events.slice(0,7).forEach((entry,i)=>{
      const font=entry.length>42?13:15
      const max=font===13?48:42
      txt(c,entry.length>max?entry.slice(0,max-1)+'…':entry,12,54+32*i,font,i?ivory:green,'left',true)
    })
  }
  foot(c,400,[f.assisted?'MANUAL':'GUIDE','TRIM 0',a.inertial?'SPEED':'LOCAL VEL','EVENTS'])
}

function groundTrack(c:Ctx,a:Console,art:Art,prediction:ReturnType<typeof predict>) {
  const f=a.f
  const sub=geo(f.position,f.met),span=38,left=sub.lon-13,top=sub.lat+14
  const k=320/span
  const image=art.earth.image as HTMLImageElement
  const point=(g:{lat:number,lon:number})=>[signed(g.lon-left)*k,33+(top-g.lat)*k]
  c.save();c.beginPath();c.rect(0,33,320,189);c.clip()
  const sx=(left+180)/360*image.width, sy=(90-top)/180*image.height
  c.globalAlpha=.59
  for(const offset of [-image.width,0,image.width])c.drawImage(image,sx+offset,sy,image.width*span/360,image.width*span/360*189/320,0,33,320,189)
  c.globalAlpha=1
  box(c,0,32,320,192,'rgba(2,24,43,.25)')
  for(let i=-4;i<10;i++){
    const lon=Math.floor(left/5)*5+i*5, lat=Math.ceil(top/5)*5-i*5
    const x=point({lon,lat})[0],y=point({lon,lat})[1]
    path(c,[x,32,x,221],'#a6dff141',.95);path(c,[0,y,320,y],'#a6dff141',.95)
  }
  c.setLineDash([5,4])
  path(c,prediction.flatMap(point),amber,2.5)
  c.setLineDash([])
  path(c,f.trail.flatMap((p,i)=>p.length()<EARTH_R+1600?point(geo(p,f.trailTimes[i])):[]),green,3.2)
  const [x,y]=point(sub)
  circle(c,x,y,8,'#0b2030',4);circle(c,x,y,7,green,2);circle(c,x,y,1.9,ivory,3)
  path(c,[x-13,y+5,x-26,y+16,x-72,y+16],green,1.5)
  box(c,x-74,y+17,54,22,'#061321d4')
  txt(c,f.onPad?'39A':'SHIP',x-48,y+28,15,green)
  box(c,5,39,108,21,'#071323ca')
  txt(c,'GROUND TRACK',12,50,14,ivory,'left')
  box(c,210,191,106,23,'#071323ca')
  txt(c,'- -  PREDICTED',264,203,14,amber)
  c.restore()
  txt(c,sub.lat.toFixed(2)+'°   '+sub.lon.toFixed(2)+'°',12,237,15,ivory,'left',true)
  txt(c,range(f.altitude),308,237,15,cyan,'right',true)
  txt(c,'NEXT',12,259,15,muted,'left')
  txt(c,f.target.target.name.toUpperCase(),64,259,15,green,'left')
  txt(c,range(f.remaining),308,259,14,ivory,'right',true)
}

function trajectoryGrid(c:Ctx) {
  for(let x=0;x<322;x+=27)path(c,[x,32,x,205],x%81?'#142437':'#233a50',1)
  for(let y=43;y<=205;y+=27)path(c,[0,y,320,y],y===124?'#233a50':'#142437',1)
  path(c,[0,205,320,205],border)
}
function arrow(c:Ctx,x:number,y:number,angle:number) {
  c.save();c.translate(x,y);c.rotate(angle)
  path(c,[10,0,-6,6,-4,0,-6,-6,10,0],base,4)
  path(c,[10,0,-6,6,-4,0,-6,-6],green,1,true)
  c.restore()
}
// Orthographic view in the encounter plane. Keep the axes fixed at first periapsis
// so the spacecraft moves and relativistic apsidal advance remains visible.
function passage(c:Ctx,f:Mission) {
  const arc=f.planned!,t=f.encounter?f.arcTime:0
  const start=arc.bound?Math.floor(t/arc.duration)*arc.duration:0
  const end=start+arc.duration,pe=start+arc.closestTime
  const inbound=f.approach?f.arrivalPath():[]
  const at=(time:number)=>arc.state(time).x
  const sample=(a:number,b:number)=>Array.from({length:85},(_,i)=>at(a+(b-a)*i/84))
  const past=t>start?sample(start,t):[],future=sample(t,end)
  const plane=(p:Vector3)=>[p.dot(arc.tangent)/arc.periapsis,-p.dot(arc.radial)/arc.periapsis]
  const bounds=[...inbound,...past,...future].map(plane)
  const extent=arc.bound?2:arc.body.radius/arc.periapsis
  const minX=Math.min(-extent,...bounds.map(p=>p[0])),maxX=Math.max(extent,...bounds.map(p=>p[0]))
  const minY=Math.min(-extent,...bounds.map(p=>p[1])),maxY=Math.max(extent,...bounds.map(p=>p[1]))
  const scale=Math.min(278/(maxX-minX),114/(maxY-minY))
  const cx=160-scale*(minX+maxX)/2,cy=126-scale*(minY+maxY)/2
  const project=(p:Vector3)=>{const [x,y]=plane(p);return [cx+x*scale,cy+y*scale]}
  const r=scale*arc.body.radius/arc.periapsis
  trajectoryGrid(c)
  c.fillStyle='#123452';c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fill()
  circle(c,cx,cy,r,cyan,1.7)
  circle(c,cx,cy,r+3,'#396281',1)
  const [px,py]=project(at(pe))
  path(c,[cx,cy,px,py],muted,1)
  c.setLineDash([5,3])
  path(c,future.flatMap(project),amber,2)
  if(inbound.length)path(c,inbound.flatMap(project),cyan,2)
  c.setLineDash([])
  if(past.length)path(c,past.flatMap(project),green,2.4)
  const mark=(time:number,label:string)=>{
    const [x,y]=project(at(time))
    circle(c,x,y,3.4,ivory,1.6)
    txt(c,label,x+(x<40?16:x>280?-16:0),y+(y<cy?-11:11),13,ivory)
  }
  mark(pe,'PE')
  if(arc.bound)mark(end,'AP')
  else if(inbound.length)mark(0,'IN')
  const point=inbound[0]??f.motion.x,velocity=f.coordinateVelocity
  const [x,y]=project(point)
  arrow(c,x,y,Math.atan2(-velocity.dot(arc.radial),velocity.dot(arc.tangent)))
  txt(c,arc.body.name.toUpperCase(),12,47,17,cyan,'left')
  txt(c,f.segment.toUpperCase(),308,47,16,green,'right')
  const approaching=inbound.length>0
  const eta=approaching?f.timeToApproach:pe-t
  const alt=point.length()-arc.body.radius
  txt(c,approaching?'TO ENTRY':'ALTITUDE',12,222,15,muted,'left')
  txt(c,range(approaching?f.remaining:alt),307,222,18,ivory,'right',true)
  txt(c,approaching?(arc.bound?'INSERTION':'ENTRY'):'PERIAPSIS',12,252,15,muted,'left')
  txt(c,isFinite(eta)?(eta<0?'T+':'T−')+clockText(Math.abs(eta)):'IDLE',307,252,16,green,'right',true)
}

function targetSolution(c:Ctx,f:Mission) {
  const goal=f.target.target,delta=f.destination
  const arc=f.canCapture&&!f.ended&&!f.warp?.manual&&f.phase!=='release'?(f.planned??f.previewTrack().encounter):null
  if(arc){
    const locked=f.navigating,selected=arc.bound?1:0
    txt(c,goal.name.toUpperCase(),14,49,17,cyan,'left')
    txt(c,locked?'LOCKED':'ARRIVAL',306,49,15,locked?muted:ivory,'right')
    const key=(x:number,y:number,w:number,label:string,active:boolean,disabled=false)=>{
      box(c,x,y-17,w,34,active?'#10413f':locked?'#0b1826':'#162c42')
      path(c,[x,y+17,x+w,y+17],active?green:locked?border:'#617d93',active?2:1)
      txt(c,label,x+w/2,y,17,active?green:disabled||locked?muted:cyan)
    }
    key(9,82,148,'FLYBY',selected===0)
    key(163,82,148,'ORBIT',selected===1)
    if(!locked){
      key(9,126,56,'−',false,f.periapsisFactor===1)
      key(255,126,56,'+',false,f.periapsisFactor===3)
    }
    txt(c,'PE',75,126,16,muted,'left')
    txt(c,range(arc.periapsis-goal.radius),244,126,16,ivory,'right',true)
    path(c,[14,149,306,149],border,1)
    if(!f.assisted||f.alignOnly||f.phase==='align'){
      row(c,167,'DELTA YAW',mark(signed(delta.heading-f.heading)))
      row(c,207,'DELTA PITCH',mark(delta.pitch-f.pitch))
    }else{
      row(c,167,arc.bound?'APOAPSIS ALT':'TURN ANGLE',arc.bound?range(arc.apoapsis-goal.radius):(arc.turn/RAD).toFixed(2)+'°')
      row(c,207,'ENTRY SPEED',speedText(arc.state(0).velocity.length()))
    }
  }else{
    const eq=coordinates(goal.position.clone().sub(f.position))
    row(c,54,'TARGET',goal.name.toUpperCase(),320,cyan)
    row(c,93,'RIGHT ASC.',eq.ra);row(c,132,'DECLINATION',eq.dec)
    row(c,171,'DELTA YAW',mark(signed(delta.heading-f.heading)))
    row(c,210,'DELTA PITCH',mark(delta.pitch-f.pitch))
  }
  if(f.waiting)row(c,249,'INHIBIT',(f.blockedBy?.name.toUpperCase()??'PATH')+' IN WAY',320,amber)
  else row(c,249,'LOCK ERROR',mark(f.error),320,f.error<5?green:amber)
  foot(c,320,['ROUTE','ALIGN',f.inOrbit?'RELEASE':f.navigating?'STOP':f.armed?'DISARM':'GO'])
}

// At a galactic survey fix the pilot needs a local distance scale. Subtracting
// geocentric positions here would quantize the drift into jumps of thousands of kilometres.
function surveyTrack(c:Ctx,f:Mission,survey:NonNullable<Mission['survey']>) {
  trajectoryGrid(c)
  txt(c,f.target.target.name.toUpperCase(),12,48,17,cyan,'left')
  txt(c,'SURVEY DRIFT',308,48,16,green,'right')
  const x=35+250*f.passTime
  for(let i=0;i<=10;i++){
    const tick=35+25*i
    path(c,[tick,119,tick,i%5===0?136:129],muted,1)
  }
  c.setLineDash([5,4]);path(c,[x,124,285,124],amber,2);c.setLineDash([])
  path(c,[35,124,x,124],green,2.5)
  circle(c,35,124,4,ivory,1.5);circle(c,285,124,4,amber,1.5)
  arrow(c,x,124,0)
  txt(c,'FIX',35,101,14,ivory);txt(c,'END',285,101,14,amber)
  txt(c,speedText(f.speed),160,92,17,green,'center',true)
  txt(c,'0 km',35,153,14,muted)
  txt(c,range(survey.length),305,153,14,muted,'right')
  txt(c,'FROM FIX',12,222,15,muted,'left')
  txt(c,range(survey.distance),307,222,18,ivory,'right',true)
  txt(c,'SURVEY LEFT',12,252,15,muted,'left')
  txt(c,survey.left.toFixed(2)+' s',307,252,16,green,'right',true)
}

function encounter(c:Ctx,f:Mission) {
  if(f.encounter||f.approach){passage(c,f);return}
  const survey=f.survey
  if(survey){surveyTrack(c,f,survey);return}
  const {target}=f.target,fix=f.aimPoint,boundary=f.track?.exitsGroup
  const total=f.phase==='complete',span=Math.max(1,f.remaining)
  // Looking along the pole, with the horizontal axis close to the course. Both ship and target stay at their true projected separation.
  const galactic=span>500*LY||total, stellar=!galactic&&span>3000*AU
  const pole=galactic?GALACTIC_POLE:NORTH_POLE
  const mid=total?GROUP_CENTER:f.position.clone().lerp(fix,.5)
  const u=total?f.position.clone().sub(GROUP_CENTER).normalize():fix.clone().sub(f.position).normalize()
  const v=pole.clone().addScaledVector(u,-u.dot(pole)).normalize()
  const k=total?60/GROUP_RADIUS:221/span
  const project=(p:Vector3)=>{
    const local=p.clone().sub(mid),x=local.dot(u)*k,y=local.dot(v)*k
    return [160+.95*x-.31225*y,124-.31225*x-.95*y]
  }
  const dots=galactic?nearby:stellar?namedStars:solarBodies
  const labels:number[][]=[]
  const [x,y]=project(f.position),[fx,fy]=project(fix)
  c.save();c.beginPath();c.rect(2,33,316,172);c.clip()
  trajectoryGrid(c)
  if(total){c.setLineDash([4,4]);circle(c,160,124,60,cyan,1.3);c.setLineDash([])}
  for(const body of dots){
    if(body===target)continue
    const relative=body.position.clone().sub(mid)
    if(relative.length()*k>256)continue
    const [a,b]=project(body.position)
    if(a<6||a>315||b<60||b>195)continue
    const large=body.radius>0
    circle(c,a,b,large?2.7:.82,large?body.color:muted,large?1.3:.89)
    if(labels.length>=4||!large||Math.hypot(a-x,b-y)<25||Math.hypot(a-fx,b-fy)<30||labels.some(([j,h])=>Math.abs(a-j)<66&&Math.abs(b-h)<27))continue
    labels.push([a,b]);txt(c,body.name,clamp(a,28,285),b+13,13,muted)
  }
  const trail:number[][]=[]
  for(let i=f.trail.length-1;i>=0;i--){
    const p=project(f.trail[i])
    trail.push([clamp(p[0],-500,800),clamp(p[1],-500,800)])
    if(p[0]<-5||p[0]>325||p[1]<0||p[1]>250)break
  }
  path(c,[x,y,...trail.flat()],green,2.6)
  if(!total) {
    const [bx,by]=project(target.position)
    if(target.kind!=='waypoint'){
      const r=clamp(target.radius*k,2,38)
      if(Math.hypot(bx-fx,by-fy)>9&&Math.abs(bx-160)<340&&Math.abs(by-124)<250){
        path(c,[fx,fy,bx,by],muted,1)
        circle(c,bx,by,r,cyan,1.8);circle(c,bx,by,r+5,'#396281',1.1)
      }
    }
    c.setLineDash([5,5]);path(c,[x,y,fx,fy],amber,2);c.setLineDash([])
    circle(c,fx,fy,7,amber,1.8)
    path(c,[fx-12,fy,fx-5,fy],amber);path(c,[fx+5,fy,fx+12,fy],amber)
    txt(c,boundary?'LIMIT':f.planned?'ENTRY':'FIX',fx,fy-17,15,amber)
  }
  arrow(c,x,y,-.318)
  txt(c,'SHIP',x,y+18,14,green)
  txt(c,total?'LOCAL GROUP':target.name.toUpperCase(),12,50,17,ivory,'left')
  txt(c,total?'5 Mly LIMIT':f.phase==='cruise'?f.segment.toUpperCase():galactic?'GALACTIC':stellar?'STELLAR':'TRANSFER',308,50,14,cyan,'right')
  c.restore()
  txt(c,total?'FROM EARTH':boundary?'TO LIMIT':f.planned?'TO ENTRY':'TO FIX',12,222,15,muted,'left')
  txt(c,range(total?f.position.length():f.remaining),307,222,18,ivory,'right',true)
  if(total){txt(c,'MISSION COMPLETE',160,253,18,green);return}
  if(f.releaseLeft){
    txt(c,'RELEASE LEFT',12,251,15,muted,'left')
    txt(c,f.releaseLeft.toFixed(2)+' s',307,251,16,green,'right',true)
    return
  }
  const eta=f.timeToApproach
  txt(c,isFinite(eta)?'APPROACH':'LOCK ERROR',12,251,15,muted,'left')
  txt(c,isFinite(eta)?'T−'+clockText(Math.ceil(eta)):f.error.toFixed(2)+'°',307,251,16,green,'right',true)
}

const trackerStars=[...namedStars].sort((a,b)=>(a.magnitude??9)-(b.magnitude??9))
function navigation(c:Ctx,a:Console,art:Art,track:ReturnType<typeof predict>) {
  const f=a.f,page=a.pages[2]
  header(c,320,['TRAJECTORY','FLIGHT PLAN','TARGET SOLUTION','STAR TRACKER'][page]||'NAV',f.courseOverride?'DIRECT':'0'+(f.leg+1)+' / 0'+route.length,cyan)
  if(page===0) {
    if(f.altitude<2200&&!f.navigating)groundTrack(c,a,art,track)
    else encounter(c,f)
    foot(c,320,['ROUTE','TARGET','STAR MAP'])
  } else if(page===1) {
    route.forEach(({target,fix},i)=>{
      const y=52+i*40,selected=a.selected===i
      if(selected){box(c,5,y-19,310,38,'#14374b');box(c,5,y-19,3,38,cyan)}
      txt(c,'0'+(i+1),15,y,15,muted,'left',true)
      txt(c,target.name.toUpperCase(),46,y,17,selected?cyan:ivory,'left')
      txt(c,range(fix.distanceTo(f.position)),307,y,14,f.target.target===target?green:muted,'right',true)
    })
    foot(c,320,['PREV','NEXT','LOAD'])
  } else if(page===2){
    targetSolution(c,f)
  } else {
    const inverse=attitude(f.heading,f.pitch,f.bank).invert()
    circle(c,158,150,107,border);circle(c,158,150,54,border)
    path(c,[52,150,264,150],border,1);path(c,[158,43,158,257],border,1)
    const labelled:number[][]=[]
    const beta=f.motion.local.beta,origin=f.position,warp=(f.warp?.speed??0)/C
    const axis=f.warpAxis
    for(const body of trackerStars) {
      const source=body.position.clone().sub(origin).normalize()
      const image=observedSource(source,axis,warp,beta,art.warp.image.data as Float32Array)
      if(!image)continue
      const d=image.ray.applyQuaternion(inverse)
      if(d.z>-.30)continue
      const x=158+d.x*111,y=150-d.y*111
      circle(c,x,y,clamp((5-(body.magnitude??4))*.37,.45,2.1),body.color,1.3)
      if(labelled.length<6&&labelled.every(([u,v])=>Math.abs(u-x)>63||Math.abs(v-y)>29)) {
        txt(c,body.name,x,y+12,13,cyan);labelled.push([x,y])
      }
    }
    foot(c,320,['ROUTE','TARGET','STAR MAP'])
  }
}

export class Avionics {
  deck:Cockpit
  art:Art
  a:Console
  private last=-3
  private lastTrack=-3
  private predicted:ReturnType<typeof predict>=[]
  private signature=''
  constructor(deck:Cockpit,art:Art,console:Console) {
    this.deck=deck;this.art=art;this.a=console
  }
  update(t:number,force=false) {
    const a=this.a,f=a.f
    const state=[...a.pages,...a.brightness,a.powered,f.phase,a.selected,a.inertial,a.optics,f.driveChoice,f.capture,f.periapsisFactor,f.assisted,f.armed,f.throttle,a.lastMessage,a.covers.join(),a.held.size,a.mode,a.bus].join()
    if(!force&&this.signature===state&&t-this.last<(f.phase==='pad'?.33:.042))return
    this.signature=state;this.last=t
    if(f.altitude<2200&&!f.navigating&&!f.ended&&a.pages[2]===0&&(t-this.lastTrack>.72 || !this.predicted.length||force)){this.predicted=predict(f);this.lastTrack=t}
    if(f.ended)this.predicted=[]
    displays.forEach((name,i)=>{
      const canvas=this.deck.surfaces[name], c=canvas.getContext('2d')!
      const w=i===1?400:320
      c.setTransform(canvas.width/w,0,0,canvas.height/312,0,0)
      if(!a.powered)box(c,0,0,w,312,'#010304')
      else if(i===0)propulsion(c,a)
      else if(i===1)guidance(c,a)
      else navigation(c,a,this.art,this.predicted)
      const glass=c.createLinearGradient(0,0,w,312)
      glass.addColorStop(0,'rgba(100,151,196,.085)');glass.addColorStop(.41,'rgba(12,31,52,.01)');glass.addColorStop(1,'rgba(40,84,109,.05)')
      c.fillStyle=glass;c.fillRect(0,0,w,312)
      this.deck.panels[i].material.color.setScalar(a.brightness[i]**2)
      this.deck.textures[i].needsUpdate=true
    })
  }
}

function orbitView(c:Ctx,f:Mission) {
  const r=f.motion.x,v=f.motion.w,body=f.focus!,o=elements(f.motion,body)
  const axis=r.clone().normalize(),tangent=o.h.clone().normalize().cross(axis)
  const bound=isFinite(o.apoapsis),span=Math.max(r.length(),bound?o.apoapsis+body.radius:r.length()*1.4)
  const radius=91/span,cx=109,cy=151
  const project=(p:Vector3)=>[cx+p.dot(tangent)*radius,cy-p.dot(axis)*radius]
  c.save();c.beginPath();c.rect(4,37,209,222);c.clip()
  for(let i=-3;i<=3;i++){
    path(c,[cx+30*i,46,cx+30*i,259],'#172639',1)
    path(c,[6,cy+30*i,212,cy+30*i],'#172639',1)
  }
  const disk=radius*body.radius
  const fill=c.createRadialGradient(cx-28,cy-38,4,cx,cy,disk+5)
  fill.addColorStop(0,'#205584');fill.addColorStop(1,'#102035')
  c.fillStyle=fill;c.beginPath();c.arc(cx,cy,disk,0,2*Math.PI);c.fill()
  circle(c,cx,cy,disk,'#619ec1')
  path(c,[cx,cy,...project(r)],muted,1)
  txt(c,body.name.toUpperCase(),cx,cy+12,14,cyan)
  const coast=orbitPath(f.motion,body,256)
  if(!bound){
    const past=orbitPath(f.motion,body,256,true)
    path(c,past.flatMap(project),muted,1.6)
  }
  path(c,coast.flatMap(project),green,2.4)
  if(o.periapsis>0&&o.curve){
    for(const [apex,sign] of [[o.apoapsis,-1],[o.periapsis,1]]) {
      if(!isFinite(apex))continue
      const angle=o.curve.angle(o.chi,sign<0?Math.PI:0)
      const [u,w]=project(axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(tangent,Math.sin(angle)).multiplyScalar(body.radius+apex))
      circle(c,u,w,3.8,amber,1.8)
      txt(c,sign<0?'AP':'PE',clamp(u,18,201),w+(w<cy?-11:11),13,amber)
    }
  }
  const [x,y]=project(r)
  arrow(c,x,y,Math.atan2(-v.dot(axis),v.dot(tangent)))
  c.restore()
  const metres=(n:number)=>Math.abs(n)>1e5?range(n):n.toFixed(1)+' km'
  const rows=[['APOAPSIS',bound?metres(o.apoapsis):'ESCAPE'],['PERIAPSIS',metres(o.periapsis)],['INCLINATION',o.inclination.toFixed(2)+'°'],['ECCENTRICITY',o.curve?.e.toFixed(5)??'RADIAL'],['PERIOD',!bound?'UNBOUND':o.periapsis<0?'SUBORBITAL':clockText(o.period)]]
  rows.forEach(([key,value],i)=>{
    txt(c,key,226,51+46*i,14,muted,'left')
    txt(c,value,226,70+46*i,16,i===1&&o.periapsis<0?amber:i<2?green:ivory,'left',true)
  })
}
