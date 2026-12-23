import { annunciators, guarded, keys, knobLayout, type Action, type Console, type Knob } from '../flight/console.ts'
import { neutral } from '../flight/mission.ts'
import { clamp, damp, range, route } from '../flight/universe.ts'
import { deckLayout } from '../render/cockpit.ts'
import { Hardware, maxPan } from '../render/hardware.ts'
import type { World } from '../render/world.ts'

export const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const byId = new Map(keys.map(k => [k.id,k]))
const panelNames = ['Propulsion','Guidance','Navigation']
const centres = [100,428,836,1243,1570]
const buttons:Record<string,string> = {ArrowUp:'1l1',ArrowDown:'1l2',ArrowLeft:'1l3',ArrowRight:'1l4',KeyA:'1l3',KeyD:'1l4',KeyQ:'1r0',KeyE:'1r1',KeyW:'0l1',KeyS:'0l2',KeyF:'0r0',KeyG:'1l0'}
const commands:Record<string,Action>={KeyP:'pause',KeyV:'view',KeyX:'rate',KeyM:'mute',KeyH:'help',KeyN:'map',KeyR:'restart'}
type Hold = {button:HTMLButtonElement, release:(cancelled?:boolean)=>void, move?:(event:PointerEvent)=>void}
type Start = (event?:PointerEvent)=>Partial<Hold>|void

// Physical and display controls share one coordinate system with the cockpit mesh. Pointer capture allows simultaneous touch inputs.
export class Controls {
  panel:Console
  world:World
  hardware:Hardware
  private root=el('deck')
  private note=el('status')
  private active=new Map<number,Hold>()
  private keyboard=new Set<string>()
  private trimControls=new Map<Knob,HTMLButtonElement>()
  private throttle!:HTMLButtonElement
  private changes:(()=>void)[]=[]
  private lock:()=>boolean
  private hint=''
  private pan=0
  private station=2
  private span=1
  private stick=neutral()

  constructor(p:Console,world:World,hardware:Hardware,lock:()=>boolean) {
    this.panel=p;this.world=world;this.hardware=hardware;this.lock=lock
    for(const key of keys) {
      const bottom=key.page!==undefined
      const cap=this.key(key.id,key.help,key.x,key.y,bottom?46:34,bottom?36:39,()=>this.push(key.id))
      cap.setAttribute('aria-label',panelNames[key.display]+' · '+key.label+' · '+key.help)
      if((bottom||key.label==='LOG')&&key.label!=='MAP')this.changes.push(()=>cap.setAttribute('aria-pressed',String((key.label==='LOG'?5:key.page)===p.pages[key.display])))
    }
    guarded.forEach(([x,y],i)=>{
      const name=i?'Ignition':'Abort'
      const lever=this.key(i?'ignition':'abort',name,x,y,66,77,()=>{p.lever(i)})
      const cover=this.key(i?'close-ignition':'close-abort','Close '+name.toLowerCase()+' guard',x,y-63,60,46,()=>{p.cover(i)})
      this.changes.push(()=>{
        const text=p.covers[i]?'Flip '+name.toLowerCase()+' switch':'Lift '+name.toLowerCase()+' guard'
        lever.setAttribute('aria-label',text);lever.dataset.hint=text
        lever.setAttribute('aria-pressed',String(p.switches[i]));cover.hidden=!p.covers[i]
      })
    })
    for(let i=0;i<2;i++) {
      const b=this.key('bat'+i,'Toggle battery '+(i+1),53+i*61,780,56,80,()=>{p.power(i)})
      this.changes.push(()=>b.setAttribute('aria-pressed',String(p.battery[i])))
    }
    this.key('vent','Open tank relief valve',194,905,68,62,()=>{p.relief()})
    const lamps=['Inspect power buses','Inspect peak dynamic pressure','Switch auxiliary power','Acknowledge alert and open log','Show attitude control','Inspect tank pressure']
    annunciators.forEach(([label,x,y],i)=>this.key('lamp-'+label,lamps[i],x,y,53,29,()=>{p.lamp(i)}))
    for(const [id,x,y,r] of knobLayout)this.knob(id,x,y,r)
    this.displays()
    this.stationControls()
    this.look()
    window.addEventListener('keydown',e=>this.keydown(e))
    window.addEventListener('keyup',e=>{
      if(this.keyboard.delete(e.code)&&buttons[e.code])this.panel.release(buttons[e.code])
    })
    window.addEventListener('blur',()=>this.clear())
    this.resize()
    this.update(0)
  }

  private key(id:string,hint:string,x:number,y:number,w:number,h:number,start:Start) {
    const b=document.createElement('button')
    b.type='button';b.id='ctl-'+id;b.dataset.hint=hint;b.className='contact';b.setAttribute('aria-label',hint)
    Object.assign(b.style,{left:(x-w/2)/16.72+'%',top:(y-h/2-536)/4.05+'%',width:w/16.72+'%',height:h/4.05+'%'})
    const enter=()=>{this.hint=b.dataset.hint!;this.hardware.hover=id}
    const leave=()=>{if(this.hardware.hover===id){this.hint='';this.hardware.hover=''}}
    b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')enter()})
    b.addEventListener('pointerleave',leave)
    b.addEventListener('focus',enter);b.addEventListener('blur',leave)
    b.addEventListener('pointerdown',e=>{
      if(this.lock()&&id!=='2r3'||e.button>0)return
      e.preventDefault()
      if([...this.active.values()].some(a=>a.button===b))return
      b.setPointerCapture(e.pointerId)
      const hold=start(e)
      if(this.lock()||this.world.view!=='cockpit'){hold?.release?.();return}
      this.active.set(e.pointerId,{button:b,release:hold?.release??(()=>{}),move:hold?.move})
      b.classList.add('pressed')
      this.update(0)
    })
    b.addEventListener('pointermove',e=>this.active.get(e.pointerId)?.move?.(e))
    const finish=(e:PointerEvent)=>{
      const active=this.active.get(e.pointerId)
      if(!active)return
      active.release(e.type!=='pointerup');active.button.classList.remove('pressed');this.active.delete(e.pointerId)
      if(e.pointerType==='touch')leave()
      this.update(0)
    }
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)b.addEventListener(event,finish)
    b.addEventListener('click',e=>{
      // Screen readers and keyboard activation generate a click without a physical pointer sequence.
      if(e.detail===0&&(!this.lock()||id==='2r3')){start()?.release?.();this.update(0)}
    })
    this.root.append(b)
    return b
  }

  private push(id:string) {
    const key=byId.get(id)!
    this.hardware.animate(id);this.panel.down(key)
    return {release:()=>this.panel.release(id)}
  }

  private knob(id:Knob,x:number,y:number,r:number) {
    const p=this.panel,trim=id!=='bus'&&id!=='mode'
    const title=id==='mode'?'Drive selector':id==='bus'?'Power bus':id[0].toUpperCase()+id.slice(1)+' trim'
    const name=title+' · Drag up or down, scroll or tap either side'
    const b=this.key(id,name,x,y,r*2+17,r*2+26,e=>{
      if(!e){p.dial(id,0,true);return}
      const startX=e.clientX,startY=e.clientY,rect=b.getBoundingClientRect()
      let offset=0,dragged=false
      const move=(evt:PointerEvent)=>{
        const delta=(evt.clientX-startX+startY-evt.clientY)
        if(Math.abs(delta)>4)dragged=true
        const notch=Math.trunc(delta/(trim?4:15))
        if(notch!==offset){p.dial(id,notch-offset);offset=notch}
      }
      const release=(cancelled=false)=>{
        if(cancelled||dragged)return
        const fraction=(startX-rect.left)/rect.width
        if(id==='mode'&&fraction>.37&&fraction<.63)p.dial(id,p.mode===2?-1:1)
        else p.dial(id,fraction<.5?-1:1,trim&&Math.abs(fraction-.5)<.12)
      }
      return {move,release}
    })
    b.classList.add('rotary');b.setAttribute('role','slider')
    b.setAttribute('aria-valuemin',trim?'-9':'0');b.setAttribute('aria-valuemax',trim?'9':id==='mode'?'2':'3')
    this.trimControls.set(id,b)
    b.addEventListener('wheel',e=>{
      e.preventDefault()
      if(!this.lock())p.dial(id,-Math.sign(e.deltaY))
    },{passive:false})
    b.addEventListener('keydown',e=>{
      const direction=({ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1} as Record<string,number>)[e.code]
      if(direction||e.code==='Home'){e.stopPropagation();e.preventDefault();if(!this.lock())p.dial(id,direction||0,!direction)}
    })
    this.changes.push(()=>{
      b.setAttribute('aria-valuenow',String(trim?p.f.trim[id]:id==='bus'?p.bus:p.mode))
      b.setAttribute('aria-valuetext',p.knobValue(id))
    })
  }

  private displays() {
    const p=this.panel, f=p.f
    const screen=(i:number,id:string,hint:string,u:number,v:number,width:number,height:number,start:Start)=>{
      const [x,y,w,h]=[[294,631,272,257],[665,616,343,276],[1108,631,268,257]][i]
      const b=this.key(id,hint,x+w*u,y+h*v/312,w*width,h*height/312,start)
      b.classList.add('screen-key')
      return b
    }
    const line=(display:number,list:string[],when=()=>true,prefix='')=>{
      list.forEach((key,i)=>{
        const item=byId.get(key)!
        const b=screen(display,'touch-'+prefix+key,item.help,(i+.5)/list.length,291,1/list.length,42,()=>this.push(key))
        this.changes.push(()=>{b.hidden=!when()||!p.powered})
      })
    }
    line(0,['0l0','0l2','0l1','0r0'],()=>!f.ended&&p.pages[0]!==3&&!f.navigating)
    line(0,['0b3','0l2','0l1','0r0'],()=>f.navigating&&p.pages[0]!==3,'burn-')
    const custom=(display:number,id:string,hint:string,i:number,action:()=>void,shown:()=>boolean,pressed?:()=>boolean)=>{
      const b=screen(display,id,hint,(i+.5)/4,291,.25,42,()=>{action();p.clickTone('down')})
      this.changes.push(()=>{
        b.hidden=!p.powered||!shown()
        if(pressed)b.setAttribute('aria-pressed',String(pressed()))
      })
    }
    const profile=()=>!f.ended&&p.pages[0]===3
    for(const [i,option] of (['auto','torch','warp'] as const).entries()){
      custom(0,'profile-'+option,['Use flight plan profile','Select 1 g sublight','Select Alcubierre warp'][i],i,()=>f.selectDrive(option),profile,()=>f.driveChoice===option)
    }
    custom(0,'profile-arm','Arm or stop drive',3,()=>p.toggleDrive(),profile,()=>f.armed||f.navigating)
    line(0,['0l0','2r1','1r3','2l0'],()=>f.ended,'end-')
    const restart=el('ctl-touch-end-0l0')
    restart.setAttribute('aria-label','Restart flight');restart.dataset.hint='Restart flight'
    line(1,['1l0','1l5','1r2','1r3'],()=>p.pages[1]!==4)
    const relativity=()=>p.pages[1]===4
    custom(1,'clocks','Compare clocks',0,()=>{p.optics=false},relativity,()=>!p.optics)
    custom(1,'optics','Inspect frequency and aberration',1,()=>{p.optics=true},relativity,()=>p.optics)
    custom(1,'attitude','Return to attitude',2,()=>{p.pages[1]=0},relativity)
    custom(1,'events','Read mission events',3,()=>{p.pages[1]=5;p.warn=false},relativity)
    line(2,['2b1','2b2','2l0'],()=>p.pages[2]===0||p.pages[2]===3)
    line(2,['2l1','2l2','2l3'],()=>p.pages[2]===1)
    line(2,['2b1','2l4','2l5'],()=>p.pages[2]===2,'target-')
    const arrival=(id:string,hint:string,u:number,y:number,w:number,action:()=>void,active?:()=>boolean)=>{
      const b=screen(2,id,hint,u,y,w,40,()=>{action();p.clickTone('down')})
      this.changes.push(()=>{
        b.hidden=!p.powered||p.pages[2]!==2||!f.canCapture||f.navigating||f.ended
        if(active)b.setAttribute('aria-pressed',String(active()))
      })
    }
    arrival('arrival-flyby','Fly past the target and continue',.25,82,.48,()=>f.setArrival(false),()=>!f.capture)
    arrival('arrival-orbit','Match a bound orbit at apoapsis',.75,82,.48,()=>f.setArrival(true),()=>f.capture)
    arrival('peri-minus','Lower periapsis',.12,126,.20,()=>f.setArrival(f.capture,f.periapsisFactor-.25))
    arrival('peri-plus','Raise periapsis',.88,126,.20,()=>f.setArrival(f.capture,f.periapsisFactor+.25))
    route.forEach((leg,i)=>{
      const b=screen(2,'route-'+i,'Select '+leg.target.name,.5,52+i*40,1,39,()=>{p.pick(i);p.clickTone('down')})
      this.changes.push(()=>{b.hidden=p.pages[2]!==1||!p.powered;b.setAttribute('aria-pressed',String(i===p.selected))})
    })
    const stick=screen(1,'steer','Drag to steer · Release to stop turning',.5,146,.56,218,e=>{
      if(!e||!p.powered)return
      if(f.onPad){p.notify('Steering unlocks at liftoff',false);return}
      const {width}=stick.getBoundingClientRect()
      const move=(evt:PointerEvent)=>{
        this.stick.pitch=clamp((e.clientY-evt.clientY)*2.5/width,-1,1)
        this.stick.yaw=clamp((evt.clientX-e.clientX)*2.5/width,-1,1)
      }
      return {move,release:()=>{this.stick=neutral()}}
    })
    stick.classList.add('stick')
    this.changes.push(()=>{stick.hidden=p.pages[1]!==0||!p.powered})
    const throttle=screen(0,'throttle','Drag to set throttle',.48,241,.62,30,e=>{
      if(!e||!p.powered)return
      const rect=throttle.getBoundingClientRect()
      const move=(evt:PointerEvent)=>{f.throttle=clamp((evt.clientX-rect.left)/rect.width)}
      move(e)
      return {move}
    })
    throttle.classList.add('linear')
    this.throttle=throttle
    throttle.setAttribute('role','slider');throttle.setAttribute('aria-valuemin','0');throttle.setAttribute('aria-valuemax','100')
    throttle.addEventListener('keydown',e=>{
      const direction=({ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1} as Record<string,number>)[e.code]
      if(!direction&&e.code!=='Home'&&e.code!=='End')return
      e.stopPropagation();e.preventDefault()
      if(!this.lock()&&p.powered)f.throttle=direction?clamp(f.throttle+.025*direction):e.code==='Home'?0:1
    })
    this.changes.push(()=>{
      throttle.hidden=p.pages[0]!==0||!p.powered||f.ended
      const y=f.navigating||f.phase==='hold'&&f.altitude>1500?194:241
      throttle.style.top=(631+257*(y-15)/312-536)/4.05+'%'
    })
  }

  private stationControls() {
    const group=el('stations')
    ;['Power','Engines','GNC','Nav','Drive'].forEach((name,i)=>{
      const b=document.createElement('button')
      b.textContent=name;b.type='button';b.setAttribute('aria-label','View '+name+' panel')
      b.onclick=()=>{this.clear();this.panel.clickTone('rotary');this.station=i}
      group.append(b)
      this.changes.push(()=>b.setAttribute('aria-pressed',String(this.station===i)))
    })
  }
  private look() {
    const surface=el('view'),w=this.world
    let x=0,y=0,id=-1
    surface.addEventListener('pointerdown',e=>{
      if(this.lock()||e.button>0||w.looking)return
      surface.setPointerCapture(e.pointerId);id=e.pointerId
      w.looking=true;x=e.clientX;y=e.clientY
    })
    surface.addEventListener('pointermove',e=>{
      if(w.looking&&e.pointerId===id){w.yaw=clamp((x-e.clientX)*.24,-145,145);w.pitch=clamp((e.clientY-y)*.21,-75,75)}
    })
    surface.addEventListener('lostpointercapture',e=>{if(e.pointerId===id)w.looking=false})
  }
  private keydown(e:KeyboardEvent) {
    if(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||e.repeat)return
    if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    if(this.lock()&&e.code!=='KeyP')return
    if(buttons[e.code]||commands[e.code]||e.code==='Space')e.preventDefault()
    if(this.keyboard.has(e.code))return
    this.keyboard.add(e.code)
    if(buttons[e.code])this.push(buttons[e.code])
    else if(commands[e.code])this.panel.action(commands[e.code])
    else if(e.code==='Space')this.panel.engine()
  }
  clear() {
    this.active.forEach(({button},id)=>{
      button.classList.remove('pressed')
      if(button.hasPointerCapture(id))button.releasePointerCapture(id)
    })
    this.active.clear();this.keyboard.clear();this.panel.held.clear()
    this.stick=neutral();this.world.looking=false;this.hint='';this.hardware.hover=''
  }
  axes(){return this.panel.apply({...this.stick})}
  reset(){this.clear();this.station=2;this.pan=0;this.resize()}
  resize() {
    const w=this.world,aspect=w.width/w.height
    const {top,span}=deckLayout(aspect)
    this.span=span
    const body=document.documentElement.style
    body.setProperty('--brow',top*100+'dvh')
    body.setProperty('--panel-h',(1.007-top)*100+'dvh')
    this.root.style.width=span*w.width+'px'
    const limit=maxPan(aspect)
    el('stations').hidden=limit<15
    this.pan=limit>15?clamp(centres[this.station]-836,-limit,limit):0
    this.layout()
  }
  private layout(){
    const w=this.world,aspect=w.width/w.height
    this.root.style.left=w.width*(.5-(836+this.pan)*this.span/1672)+'px'
    w.cockpit.setPan(this.pan)
    this.hardware.resize(aspect,this.pan)
  }
  update(dt:number) {
    const p=this.panel,f=p.f,w=this.world,limit=maxPan(w.width/w.height)
    const target=limit>15?clamp(centres[this.station]-836,-limit,limit):0
    if(Math.abs(target-this.pan)>.001){
      this.pan=w.reduceMotion||Math.abs(target-this.pan)<.12?target:damp(this.pan,target,18,dt)
      this.layout()
    }
    const visible=w.view==='cockpit'
    this.root.hidden=!visible;el('brow').hidden=!visible
    if(!visible)return
    const throttle=String(Math.round(f.throttle*100))
    if(this.throttle.getAttribute('aria-valuenow')!==throttle){
      this.throttle.setAttribute('aria-valuenow',throttle)
      this.throttle.setAttribute('aria-valuetext',throttle+' percent')
    }
    const signature=[f.phase,...p.pages,...p.covers,...p.battery,...p.switches,p.bus,p.mode,p.powered,p.selected,p.optics,f.driveChoice,f.armed,f.capture,f.periapsisFactor,f.canCapture,...Object.values(f.trim),this.station].join()
    if(this.root.dataset.state!==signature) {
      this.root.dataset.state=signature
      for(const change of this.changes)change()
    }
    const knob=this.hardware.hover as Knob
    const title=this.trimControls.has(knob)?knob+'  '+p.knobValue(knob)+'  ·  Drag or scroll':document.getElementById('ctl-'+knob)?.dataset.hint||this.hint
    const display=!p.powered?'Bus offline  ·  Check batteries, bus or APU':f.phase==='lost'?f.reason+'  ·  Restart flight':f.phase==='complete'?'Local Group cleared  ·  '+range(f.altitude):p.switches[0]?'Reset the abort switch':p.messageTime>0?p.lastMessage:title||this.sequence()
    if(this.note.textContent!==display)this.note.textContent=display
    this.note.dataset.level=!p.powered||p.switches[0]||f.phase==='lost'?'warn':title&&p.messageTime<=0?'info':f.onPad?'ready':'flight'
  }
  private sequence() {
    const {f,covers}=this.panel
    if(f.phase==='pad') {
      if(!el('stations').hidden&&this.station!==4&&this.station!==1)return 'Select Drive to reach the ignition switch'
      if(!el('stations').hidden&&this.station===1)return covers[1]?'Tap ignition to start countdown':'Tap ignition twice to launch'
      return covers[1]?'Flip the ignition switch to launch':'Lift the red ignition guard on the right'
    }
    if(f.phase==='countdown')return 'Ignition sequence   T−'+Math.ceil(f.countdown)+'   ·   Flip to cancel'
    if(f.waiting)return 'Drive armed  ·  Waiting for clearance'
    if(f.phase==='ascent'&&!f.armed)return 'Turn MODE to ON or select ARM'
    if(f.phase==='hold')return f.masked?f.blockedBy!.name+' blocks course  ·  Select GO to wait':'Select ARM to engage'
    if(f.phase==='align')return f.assisted?'Aligning  ·  '+f.target.target.name:'Manual  ·  Steer to the cyan diamond'
    if(f.phase==='ascent')return 'Drive armed   ·   Clearance at 100 km'
    if(f.inOrbit)return f.segment+'  ·  GO releases to coast'
    if(f.phase==='release')return 'Releasing field  ·  Coasting next'
    if(f.phase==='pass'||f.approach)return f.target.target.name+'   ·   '+f.segment
    if(f.torch)return 'Sublight   ·   '+(f.torch.acceleration<0?'Braking':f.torch.acceleration>0?'Accelerating':'Coasting')+'   ·   '+f.target.target.name
    if(f.warp)return f.segment+'   ·   '+f.target.target.name+'   ·   '+range(f.remaining)
    return f.target.target.name+'   ·   '+range(f.remaining)+' to fix'
  }
}
