import { clamp, clockStamp, route } from './universe.ts'
import type { Axes, Mission } from './mission.ts'

export const gauges = ['roll', 'pitch', 'yaw', 'bus', 'mode'] as const
export type Knob = typeof gauges[number]
export type Action = 'map'|'pause'|'view'|'rate'|'mute'|'help'|'restart'|'aft'|'full'|'forward'
export type Key = { id:string, label:string, help:string, x:number, y:number, display:number, page?:number }
const groups = [
  {
    left: ['IGN:Open the engine guard or toggle ignition','T+:Increase throttle','T−:Decrease throttle','MAX:Full thrust','MIN:Cut thrust','SEP:Separate first stage above 1 km'],
    right: ['ARM:Arm or cut the selected drive','VNT:Vent propellant tank pressure','APU:Toggle auxiliary power','TST:Test annunciator lamps','B+:Increase display brightness','B−:Decrease display brightness'],
    pages:['ENG:Engine telemetry','TKN:Propellant and mass','PWR:Electrical buses','DRV:Select 1 g sublight or warp','SYS:System checks']
  },{
    left: ['GDE:Couple or disconnect guidance','P+:Pitch up','P−:Pitch down','Y−:Yaw left','Y+:Yaw right','ZRO:Zero trim and level roll'],
    right: ['R−:Roll left','R+:Roll right','VEL:Switch velocity reference','LOG:Open flight log','B+:Increase display brightness','B−:Decrease display brightness'],
    pages:['ATT:Inertial attitude','ORB:Orbital elements','ASC:Ascent history','VEC:State vectors','REL:Proper time and relativity instruments']
  },{
    left: ['MAP:Open the 3D star map','PRV:Select previous course','NXT:Select next course','SET:Load selected course','DIR:Align to the loaded course','GO:Engage, cut drive or release orbit'],
    right: ['CAM:Cycle camera','AFT:Toggle aft view','SIM:Cycle time rate','II:Pause flight','B+:Increase display brightness','B−:Decrease display brightness'],
    pages:['NAV:Live trajectory','RTE:Select destination','TGT:Target solution and arrival orbit','SKY:Star tracker','MAP:Full star map']
  }
]
const keyLayout = [
  { l:[279,658,-1.7,40.2], r:[590,658,-.45,40.2], b:[330,908,50] },
  { l:[646,646,-.45,40.5], r:[1028,646,.3,40.7], b:[708,911,52] },
  { l:[1083,658,.55,40.3], r:[1395,658,1.65,40.2], b:[1146,908,49] }
]
export const keys:Key[]=[]
groups.forEach((g,display)=>{
  const layout=keyLayout[display]
  for(const side of ['l','r','b'] as const) {
    const labels=side==='b'?g.pages:side==='l'?g.left:g.right
    labels.forEach((spec,i)=>{
      const [label,help]=spec.split(':'),[x,y,dx,dy]=layout[side]
      keys.push({id:display+side+i,label,help,x:x+dx*i,y:side==='b'?y:y+dy*i,display,page:side==='b'?i:undefined})
    })
  }
})
export const knobLayout: [Knob,number,number,number][] = [['roll',1487,767,21.3],['pitch',1556,767,21.3],['yaw',1623,767,21.3],['bus',78,901,24.5],['mode',1610,901,23.5]]
export const guarded = [[195,795],[1491,895]]
export const annunciators = [
  ['PWR',96,671],['HEAT',154,671],['APU',96,701],['ALERT',154,701],['HYD',1505,670],['PRESS',1571,670]
] as const
export const axesKeys:Record<string,[keyof Axes,number]> = {
  '0l1':['throttle',1], '0l2':['throttle',-1], '1l1':['pitch',1], '1l2':['pitch',-1], '1l3':['yaw',-1], '1l4':['yaw',1], '1r0':['roll',-1], '1r1':['roll',1]
}

export class Console {
  f: Mission
  action: (action:Action)=>void
  pages=[0,0,0]
  brightness=[1,1,1]
  battery=[true,true]
  bus=2
  apu=false
  mode=1
  covers=[false,false]
  switches=[false,false]
  selected=0
  inertial=false
  optics=false
  lightTest=0
  get vent(){return this.f.rocket.relief}
  lastLamp=-1
  lampTime=0
  warn=false
  lastMessage=''
  messageTime=0
  events:string[]=[]
  history:[number,number,number][]=[]
  held=new Set<string>()
  clickTone:(kind:'down'|'up'|'rotary'|'lever')=>void
  private wasPowered=true
  private prevPhase='pad'
  constructor(f:Mission,action:Console['action'],click:Console['clickTone']) {this.f=f;this.action=action;this.clickTone=click}
  get powered(){return this.apu || (this.bus===1&&this.battery[0]) || (this.bus===2&&this.battery.some(Boolean)) || (this.bus===3&&this.battery[1])}
  get inhibited(){return !this.powered||this.switches[0]}
  get volts(){return this.powered?(this.apu?28.6:28.1-.22*this.f.thrust):0}
  get lamps() {
    const f=this.f
    return [this.powered,f.q>32,this.apu,this.warn||this.switches[0],f.active,this.vent>0||f.q>36].map(l=>this.powered&&(this.lightTest>0||l))
  }
  notify(message:string,log=true) {
    if(!message)return
    this.lastMessage=message;this.messageTime=3.2
    if(log){this.events.unshift(clockStamp(this.f.met)+' '+message);this.events.length=Math.min(24,this.events.length)}
  }
  reset() {
    this.f.reset()
    Object.assign(this,new Console(this.f,this.action,this.clickTone))
  }
  update(dt:number) {
    const f=this.f
    this.lampTime=Math.max(0,this.lampTime-dt)
    this.lightTest=Math.max(0,this.lightTest-dt)
    this.messageTime=Math.max(0,this.messageTime-dt)
    if(this.wasPowered!==this.powered) {
      this.wasPowered=this.powered
      if(!this.powered) {
        if(f.phase==='countdown')f.launch()
        if(f.navigating)f.drive()
        f.armed=false;this.mode=0
        if(f.phase==='ascent')f.rocket.lit=false
        this.notify('Bus offline')
      }else this.notify('Avionics online')
    }
    if(this.prevPhase!==f.phase) {
      if(f.phase==='hold'||f.phase==='complete'||f.phase==='lost')this.mode=f.waiting?2:1
      if(f.navigating)this.mode=2
      if(f.phase==='align'||f.phase==='pass'||f.inOrbit||this.prevPhase==='orbit')this.selected=f.leg
      if(f.phase==='align'&&this.pages[2]===2)this.pages[2]=0
      if(f.inOrbit&&this.pages[1]===0)this.pages[1]=1
      if((f.torch||f.focus?.kind==='black hole'&&f.phase==='pass'||f.phase==='complete')&&this.pages[1]===0){
        this.optics=false
        this.pages[1]=4
      }
      this.prevPhase=f.phase
    }
    this.switches[1]=f.phase==='countdown'||f.phase==='ascent'&&f.powerLimit||f.navigating
    if(this.mode===2 && !f.armed&&!f.navigating)this.mode=1
    if(f.phase==='ascent'&&(!this.history.length || f.met>=this.history[this.history.length-1][0]+1)) {
      this.history.push([f.met,f.altitude,f.rocket.speed])
      if(this.history.length>900)this.history.shift()
    }
  }
  knobValue(id:Knob) {
    if(id==='bus')return ['OFF','BAT 1','AUTO','BAT 2'][this.bus]
    if(id==='mode')return ['OFF','STBY','ON'][this.mode]
    return (this.f.trim[id]>0?'+':'')+this.f.trim[id].toFixed(1)+'°/s'
  }
  knobAngle(id:Knob) {
    if(id==='bus')return [-88,-43,0,44][this.bus]
    if(id==='mode')return [-48,0,48][this.mode]
    return this.f.trim[id]*9.5
  }
  dial(id:Knob,steps:number,center=false) {
    const f=this.f
    if(id==='bus'){
      const value=center?2:clamp(this.bus+steps,0,3)
      if(value===this.bus)return
      this.bus=value
      this.pages[0]=2
    } else if(id==='mode'){
      if(this.inhibited){this.notify(this.powered?'Reset abort switch':'Bus offline',false);return}
      const value=center?1:clamp(this.mode+steps,0,2)
      if(value===this.mode)return
      if((value===2)!==(f.armed||f.navigating))f.drive()
      this.mode=value===2&&!f.armed&&!f.navigating?1:value
    } else {
      if(!this.powered)return
      const value=center?0:clamp(f.trim[id]+steps*.5,-9,9)
      if(value===f.trim[id])return
      f.trim[id]=value
      if(f.assisted)f.setAssist(false)
      this.pages[1]=0
    }
    this.clickTone('rotary')
    this.notify((id==='mode'?'DRIVE MODE':id.toUpperCase())+'  '+this.knobValue(id),false)
    this.update(0)
  }
  toggleDrive() {
    if(this.inhibited){this.notify(this.powered?'Reset abort switch':'Bus offline',false);return}
    this.f.drive()
    this.mode=this.f.navigating||this.f.armed?2:1
  }
  engine(primary=false){
    const f=this.f
    if(!this.powered){this.warn=true;return}
    if(f.phase==='lost'||f.phase==='complete'){this.action('restart');return}
    if(this.switches[0]){this.notify('Reset abort switch',false);return}
    if(f.phase==='hold'&&f.altitude>=1500){this.toggleDrive();return}
    if(primary && !this.covers[1]){this.cover(1);return}
    this.covers[1]=true
    f.launch()
    this.clickTone('lever')
  }
  cover(index:number) {
    this.covers[index]=!this.covers[index]
    this.clickTone('lever')
    if(this.covers[index])this.notify(index?'Ignition exposed':'Abort exposed',false)
  }
  lever(index:number) {
    if(!this.covers[index])return this.cover(index)
    if(index===1)this.engine()
    else {
      this.clickTone('lever')
      this.switches[0]=!this.switches[0]
      if(this.switches[0]){this.f.abort();this.mode=1;this.notify('Abort switch set')}
      else this.notify('Abort reset')
    }
  }
  power(index:number) {
    this.battery[index]=!this.battery[index]
    this.clickTone('lever')
    this.pages[0]=2
    this.notify('Battery '+(index+1)+(this.battery[index]?' on':' off'))
    this.update(0)
  }
  relief(){
    this.f.rocket.relief=3
    this.pages[0]=1
    this.notify('Tank vent open')
    this.clickTone('down')
  }
  lamp(index:number){
    this.lastLamp=index;this.lampTime=.18
    this.clickTone('down')
    if(index===2){this.apu=!this.apu;this.notify(this.apu?'Aux power on':'Aux power off');this.update(0);return}
    if(!this.powered)return
    switch(index){
      case 0:this.pages[0]=2;break
      case 1:this.pages[0]=4;break
      case 3:this.pages[1]=5;this.warn=false;this.notify('Alert acknowledged',false);break
      case 4:this.pages[1]=0;break
      case 5:this.pages[0]=1;break
    }
  }
  couple(){if(this.powered)this.f.setAssist(!this.f.assisted)}
  pick(n:number) {
    this.selected=(n+route.length)%route.length
    this.pages[2]=1
  }
  load() {
    if(!this.powered)return
    this.f.selectLeg(this.selected)
    this.mode=this.f.armed?2:1
    this.pages[2]=2
  }
  down(key:Key) {
    const f=this.f, {id,display,label,page}=key
    this.clickTone('down')
    this.held.add(id)
    if(!this.powered && id!=='0r2')return
    if(page!==undefined) {
      if(label==='MAP')this.action('map')
      else this.pages[display]=page
      if(label==='REL')this.optics=false
      return
    }
    if(label==='B+'||label==='B−'){
      this.brightness[display]=clamp(this.brightness[display]+(label==='B+'?.17:-.17),.22,1.34)
      this.notify('Display '+Math.round(this.brightness[display]*100)+'%',false)
      return
    }
    if(axesKeys[id]) {
      const [axis,sign]=axesKeys[id]
      if(axis==='throttle')f.throttle=clamp(f.throttle+sign*.025)
      else if(f.onPad)this.dial(axis,sign)
      else {if(f.assisted)f.setAssist(false);f.turn[axis==='pitch'?'x':axis==='yaw'?'y':'z']+=sign*6}
      return
    }
    switch(label){
      case 'IGN':this.engine(true);break
      case 'MAX':f.throttle=1;break
      case 'MIN':f.throttle=0;break
      case 'SEP':f.separate();break
      case 'ARM':case 'GO':this.toggleDrive();break
      case 'VNT':this.relief();break
      case 'APU':this.apu=!this.apu;this.notify(this.apu?'Aux power on':'Aux power off');this.update(0);break
      case 'TST':this.lightTest=2.6;this.notify('Lamp test');break
      case 'GDE':this.couple();break
      case 'ZRO':f.trim={pitch:0,yaw:0,roll:0};f.turn.set(0,0,0);f.bank=0;this.notify('Trim centred');break
      case 'VEL':this.inertial=!this.inertial;this.notify(this.inertial?'Local static frame':'Flight velocity');break
      case 'LOG':this.pages[1]=5;this.warn=false;break
      case 'MAP':this.action('map');break
      case 'PRV':this.pick(this.selected-1);break
      case 'NXT':this.pick(this.selected+1);break
      case 'SET':this.load();break
      case 'DIR':f.setAssist(true);if(f.inSpace&&f.phase==='hold')f.alignOnly=true;this.pages[2]=2;break
      case 'CAM':this.action('view');break
      case 'AFT':this.action('aft');break
      case 'SIM':this.action('rate');break
      case 'II':this.action('pause');break
    }
  }
  release(id:string) { if(this.held.delete(id))this.clickTone('up') }
  apply(input:Axes) {
    if(!this.powered)return {pitch:0,roll:0,yaw:0,throttle:0}
    for(const id of this.held) {
      const binding=axesKeys[id]
      if(binding)input[binding[0]]=binding[1]
    }
    return input
  }
}
