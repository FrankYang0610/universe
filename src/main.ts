import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { Mission, STEP } from './flight/mission.ts'
import { Console, type Action } from './flight/console.ts'
import { Sound } from './flight/audio.ts'
import { clockStamp, elapsed, magnitude } from './flight/universe.ts'
import { loadAssets } from './render/assets.ts'
import { World } from './render/world.ts'
import { Avionics } from './render/avionics.ts'
import { Hardware } from './render/hardware.ts'
import { Controls, el } from './ui/controls.ts'

const boot=el('boot'),progress=el<HTMLProgressElement>('loader'),status=el('load-status')
const view=el<HTMLCanvasElement>('view')
function fault(e:unknown){
  console.error(e)
  boot.hidden=false
  status.textContent=e instanceof Error && /WebGL/i.test(e.message)?'WebGL 2 is unavailable. Check hardware acceleration and reload.':'Unable to load the flight deck. Reload to retry.'
  progress.hidden=true
  el('retry').hidden=false
  el('retry').onclick=()=>location.reload()
}
async function start() {
  const [art,{Atlas}]=await Promise.all([
    loadAssets(t=>{progress.value=t*.9;if(t===1)status.textContent='Starting avionics…'}),
    import('./ui/atlas.ts'),
    document.fonts.load('600 18px "Barlow Condensed"'),document.fonts.load('500 15px "IBM Plex Mono"')
  ])
  const world=new World(view,art)
  const audio=new Sound(),hardware=new Hardware()
  const flight=new Mission((type,message)=>{
    audio.cue(type)
    if(type==='caution'||type==='fail')panel.warn=true
    panel.notify(message)
  },art.warp.image.data as Float32Array)
  const panel=new Console(flight,action,kind=>audio.mechanical(kind))
  const instruments=new Avionics(world.cockpit,art,panel)
  const manual=el<HTMLDialogElement>('manual'),reset=el<HTMLDialogElement>('reset'),map=new Atlas(panel,art)
  const dialogs=[manual,reset,map.dialog]
  const modal=()=>dialogs.some(d=>d.open)
  let shipTime=false,paused=false,rate=0,last=0,debt=0,nextTick=0
  const rates=[1,2,5,10]
  const blocked=()=>paused||modal()||document.hidden
  const controls=new Controls(panel,world,hardware,blocked)
  const reduced=el<HTMLInputElement>('motion'),volume=el<HTMLInputElement>('volume'),accelerate=el<HTMLInputElement>('automatic-time')
  world.reduceMotion=reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
  reduced.onchange=()=>world.reduceMotion=reduced.checked
  volume.oninput=()=>{audio.volume=volume.valueAsNumber/100;if(audio.muted)audio.toggle();updateBar()}
  accelerate.onchange=()=>flight.autoTime=accelerate.checked
  function sync(id:string,enabled:boolean,label:string) {
    const control=el(id)
    if(control.title===label&&control.classList.contains('selected')===enabled)return
    control.classList.toggle('selected',enabled);control.setAttribute('aria-label',label);control.title=label
  }
  function readout(node:HTMLElement,text:string){if(node.textContent!==text)node.textContent=text}
  el('clocks').onclick=()=>{
    if(flight.onPad)return
    shipTime=!shipTime
    audio.unlock();audio.mechanical('down')
    updateBar()
  }
  function updateBar() {
    const phase=el('phase'),clock=el('clock')
    readout(phase,paused?'Paused':flight.title)
    const warning=String(paused||flight.phase==='lost'||flight.phase==='countdown')
    if(phase.dataset.warn!==warning)phase.dataset.warn=warning
    readout(clock,flight.onPad?'T−'+elapsed(Math.ceil(flight.countdown)):(shipTime?'τ+':'T+')+clockStamp(shipTime?flight.motion.clocks.proper:flight.met))
    if(el('clocks').getAttribute('aria-pressed')!==String(shipTime))el('clocks').setAttribute('aria-pressed',String(shipTime))
    const tip=flight.onPad?'Countdown':(shipTime?'Ship proper time':'Mission coordinate time')+' · Tap to switch'
    if(el('clocks').title!==tip)el('clocks').title=tip
    const factor=flight.clockRate*rates[rate]
    const multiplier=el('rate')
    readout(multiplier.querySelector('span')!,(factor<10000?Number(factor.toFixed(factor<10?1:0)):magnitude(factor,1))+'×')
    const description='Change simulation rate · '+rates[rate]+'×'+(flight.torch&&flight.autoTime?' with sublight acceleration':flight.inOrbit&&flight.autoTime?' with orbit acceleration':flight.phase==='pass'&&flight.encounter&&flight.autoTime?' with flyby acceleration':flight.burnRate>1?' with ascent acceleration':flight.clockRate>1?' with parking orbit acceleration':'')
    if(multiplier.title!==description)multiplier.title=description
    sync('pause',paused,paused?'Resume flight':'Pause flight')
    sync('audio',audio.muted,audio.muted?'Enable audio':'Mute audio')
    sync('full',!!document.fullscreenElement,document.fullscreenElement?'Exit full screen':'Full screen')
    sync('camera',world.view!=='cockpit',world.view==='cockpit'?'Change view':'Return to cockpit')
    const label=el('camera').querySelector('span')!
    if(label.hidden!==(world.view==='cockpit'))label.hidden=world.view==='cockpit'
    readout(label,world.view==='forward'?'Forward':'Aft')
  }
  function action(command:Action) {
    if(modal()&&command!=='restart')return
    audio.unlock()
    switch(command){
      case 'map':controls.clear();map.open();break
      case 'help':controls.clear();manual.showModal();break
      case 'restart':controls.clear();manual.close();reset.showModal();break
      case 'mute':audio.toggle();break
      case 'rate':rate=(rate+1)%rates.length;audio.mechanical('rotary');break
      case 'view':case 'aft':case 'forward':
        controls.clear()
        world.view=world.view==='cockpit'?(command==='aft'?'aft':'forward'):'cockpit'
        audio.mechanical('lever');break
      case 'pause':controls.clear();paused=!paused;break
      case 'full':
        void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>panel.notify('Full screen unavailable',false))
        break
    }
    audio.update(flight,blocked());updateBar();nextTick=0
  }
  document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b=>b.onclick=()=>{b.blur();action(b.dataset.action as Action)})
  for(const dialog of dialogs){
    dialog.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=()=>dialog.close())
    dialog.addEventListener('close',()=>{controls.clear();last=performance.now();nextTick=0;audio.update(flight,blocked())})
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return
      const r=dialog.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
    })
  }
  el('restart').onclick=()=>{
    reset.close();panel.reset();world.resetView();world.power=0;controls.reset()
    flight.autoTime=accelerate.checked
    paused=false;shipTime=false;rate=0;debt=0
    instruments.update(world.time,true);updateBar()
  }
  if(!document.fullscreenEnabled)el('full').hidden=true
  document.addEventListener('fullscreenchange',updateBar)
  window.addEventListener('pointerdown',()=>{audio.unlock();nextTick=0},true)
  window.addEventListener('keydown',e=>{if(!e.repeat)audio.unlock();nextTick=0},true)
  document.addEventListener('visibilitychange',()=>{
    controls.clear();audio.update(flight,blocked());last=performance.now();nextTick=0
  })
  window.addEventListener('resize',()=>{world.resize();controls.resize();nextTick=0})
  view.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;controls.clear();audio.update(flight,true);fault(new Error('WebGL context lost'))})
  view.addEventListener('webglcontextrestored',()=>{boot.hidden=true;updateBar();nextTick=0})
  function frame(t:number) {
    requestAnimationFrame(frame)
    if(document.hidden||t<nextTick)return
    const freeze=blocked(),dt=last?Math.min(.25,Math.max(0,(t-last)/1000)):0
    last=t
    nextTick=t+(freeze?95:!flight.active&&!world.looking&&!panel.held.size?29:0)
    const step=freeze?0:dt
    if(step>0){
      const axes=controls.axes()
      debt+=step*rates[rate]
      while(debt>=STEP){flight.step(STEP,axes);debt-=STEP}
      panel.update(dt)
    }
    controls.update(dt)
    instruments.update(world.time)
    audio.update(flight,freeze)
    updateBar()
    world.render(flight,step)
    if(world.view==='cockpit')hardware.render(world.renderer,panel,dt)
  }
  progress.value=1
  frame(performance.now())
  boot.hidden=true
}
start().catch(fault)
