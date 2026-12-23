import { Vector3 } from 'three'
import { AU, clamp, coordinates, earth, EPOCH, exit, GALACTIC_POLE, GROUP_CENTER, GROUP_RADIUS, LY, m31, milkyWay, moon, namedStars, nearby, PC, range, route, sgrA, solarBodies, sun, type Body } from '../flight/universe.ts'
import { orbitPath } from '../flight/geodesic.ts'
import type { Console } from '../flight/console.ts'
import type { Art } from '../render/assets.ts'
import { el } from './controls.ts'
import './atlas.css'

const scales=[
  {label:'Cislunar',radius:303000,step:100000,source:'NASA / JPL Horizons  ·  Earth and Moon',centre:moon.position.clone().multiplyScalar(.5)},
  {label:'Solar System',radius:42*AU,step:10*AU,source:'NASA / JPL Horizons  ·  Planetary system centres',centre:sun.position},
  {label:'Nearby stars',radius:22*LY,step:5*LY,source:'HYG 4.1  ·  Stellar parallaxes',centre:sun.position},
  {label:'Milky Way',radius:90000*LY,step:25000*LY,source:'HYG 4.1 + McConnachie  ·  Galactic neighbours',centre:milkyWay.position},
  {label:'Local Group',radius:6.32e6*LY,step:1e6*LY,source:'McConnachie  ·  Nearby galaxy distances',centre:GROUP_CENTER},
  {label:'2MRS',radius:175e6*PC,step:50e6*PC,source:'2MASS Redshift Survey  ·  cz / H₀ estimates',centre:earth.position}
]
const catalog=[...solarBodies,...namedStars,sgrA,...nearby,exit]
const mono='"IBM Plex Mono", monospace'
const amber='#f7be73', mint='#78edbe', cyan='#7edbff', faded='#8ba3b7'
const short=(body:Body)=>body===exit?'Local Group exit':body.name
const scaleFor=(b:Body)=>b===earth||b===moon?0:solarBodies.includes(b)?1:b.kind==='star'?2:b===milkyWay||b===sgrA?3:4
const figures=(n:number)=>n.toLocaleString('en-US')
const row=(key:string,id:string)=>'<div><dt>'+key+'</dt><dd id="'+id+'"></dd></div>'
type Projected={x:number,y:number,z:number}
type Spot=Projected&{body:Body}
type Point={x:number,y:number}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)

// Linear, orthographic windows on a single three-dimensional ICRF catalogue. Marker diameters are symbolic.
export class Atlas {
  dialog=el<HTMLDialogElement>('chart')
  private canvas:HTMLCanvasElement
  private panel:Console
  private art:Art
  private selection:Body=moon
  private scale=0
  private zoom=1
  private yaw=0
  private pitch=0
  private origin=new Vector3()
  private visible:Spot[]=[]
  private fingers=new Map<number,Point>()
  private down:Point|null=null
  private dirty=false

  constructor(panel:Console,art:Art) {
    this.panel=panel;this.art=art
    this.dialog.innerHTML=`
      <header><h1>Star map</h1><span>ICRF &nbsp;·&nbsp; ${EPOCH.slice(0,10)} &nbsp; ${EPOCH.slice(11,16)} UTC</span>
        <nav id="scales" aria-label="Chart scale"></nav><button type="button" class="close" aria-label="Close star map" data-close>×</button></header>
      <div class="chart-space">
        <canvas id="stars" aria-label="Three-dimensional star chart. Drag to rotate and scroll to change scale."></canvas>
        <div id="chart-source"></div>
        <div class="chart-tools"><button id="inward" aria-label="Decrease chart range">+</button><button id="outward" aria-label="Increase chart range">−</button>
          <button id="orient">Reset view</button><button id="follow">Center ship</button></div>
      </div>
      <aside>
        <input id="lookup" type="search" autocomplete="off" spellcheck="false" placeholder="Find a star, planet or galaxy" aria-label="Search the catalog">
        <div id="results" hidden></div>
        <section id="selection"><h2 id="kind"></h2><h3 id="object"></h3>
          <dl>${row('Ship range','distance')}${row('R. ascension','ra')}${row('Declination','dec')}${row('Source','source')}</dl>
          <button type="button" id="set-course" class="primary">Set course</button>
        </section>
        <section id="plan"><h2>Flight plan</h2><div id="stops"></div></section>
        <p id="chart-note"></p>
      </aside>`
    this.canvas=el<HTMLCanvasElement>('stars')
    scales.forEach((s,i)=>{
      const b=document.createElement('button')
      b.textContent=s.label;b.onclick=()=>this.frame(i)
      el('scales').append(b)
    })
    route.forEach(({target},i)=>{
      const b=document.createElement('button')
      b.innerHTML='<span>0'+(i+1)+'</span><strong>'+short(target)+'</strong><small></small>'
      b.onclick=()=>this.select(target,true)
      el('stops').append(b)
    })
    const lookup=el<HTMLInputElement>('lookup')
    lookup.oninput=()=>{
      const term=lookup.value.trim().toLowerCase(),list=el('results')
      list.replaceChildren();list.hidden=!term
      if(!term)return
      const results=catalog.filter(b=>b.name.toLowerCase().includes(term)||b===sgrA&&('sgr a*'.includes(term)||'black hole'.includes(term))||b.source.toLowerCase().startsWith(term)).sort((a,b)=>a.name.length-b.name.length)
      if(!results.length)list.textContent='No named object found'
      results.slice(0,14).forEach(body=>{
        const b=document.createElement('button');b.textContent=body.name
        const k=document.createElement('small')
        k.textContent=results.some(other=>other!==body&&other.name===body.name)?body.source:body.kind
        b.append(k);list.append(b)
        b.onclick=()=>{this.select(body,true);lookup.value='';list.hidden=true}
      })
    }
    lookup.addEventListener('keydown',e=>{
      if(e.key==='Enter')el('results').querySelector('button')?.click()
    })
    el('set-course').onclick=()=>{
      if(!panel.powered||this.selection===earth)return
      if(this.selection!==panel.f.target.target) {
        panel.f.selectBody(this.selection);panel.selected=panel.f.leg;panel.pages[2]=2
      }
      this.dialog.close()
    }
    el('inward').onclick=()=>this.adjust(1.55)
    el('outward').onclick=()=>this.adjust(1/1.55)
    el('orient').onclick=()=>this.frame(this.scale)
    el('follow').onclick=()=>{this.origin.copy(panel.f.position);this.schedule()}
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.adjust(Math.exp(clamp(-.0015*e.deltaY,-.7,.7)))},{passive:false})
    this.canvas.onpointerdown=e=>{
      if(e.button!==0)return
      this.canvas.setPointerCapture(e.pointerId)
      const p={x:e.offsetX,y:e.offsetY}
      this.fingers.set(e.pointerId,p);this.down=this.fingers.size===1?p:null
    }
    this.canvas.onpointermove=e=>{
      const start=this.fingers.get(e.pointerId),end={x:e.offsetX,y:e.offsetY}
      if(!start){this.canvas.style.cursor=this.nearest(end)?'pointer':'grab';return}
      if(this.fingers.size===2){
        const other=[...this.fingers.entries()].find(([id])=>id!==e.pointerId)![1]
        this.adjust(distance(other,end)/Math.max(1,distance(other,start)))
      }else{
        this.yaw-=(end.x-start.x)*.009
        this.pitch=clamp(this.pitch+(end.y-start.y)*.009,-1.55,1.55)
        this.schedule()
      }
      this.fingers.set(e.pointerId,end)
    }
    this.canvas.onpointerup=e=>{
      const end={x:e.offsetX,y:e.offsetY}
      if(this.down&&distance(this.down,end)<5){
        const hit=this.nearest(end)
        if(hit)this.select(hit.body)
      }
      this.down=null
    }
    this.canvas.onlostpointercapture=e=>{this.fingers.delete(e.pointerId)}
    new ResizeObserver(()=>this.schedule()).observe(this.canvas)
  }
  open(){
    el<HTMLInputElement>('lookup').value='';el('results').hidden=true
    this.dialog.showModal()
    const f=this.panel.f
    this.select(f.target.target,true)
    this.draw()
  }
  private nearest(p:Point) {
    return this.visible.filter(q=>distance(q,p)<14).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  }
  private schedule(){
    if(!this.dialog.open||this.dirty)return
    this.dirty=true
    requestAnimationFrame(()=>{this.dirty=false;if(this.dialog.open)this.draw()})
  }
  private adjust(factor:number){this.zoom=clamp(this.zoom*factor,.005,160);this.schedule()}
  private frame(index:number) {
    this.scale=index;this.origin.copy(scales[index].centre);this.zoom=1
    this.yaw=index===0?-.65:index===4?-.51:.45;this.pitch=index===4?.48:.86
    Array.from(el('scales').children).forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===index))})
    el('chart-source').textContent=scales[index].source
    el('chart-note').textContent=[
      'Drag to rotate. Scroll or pinch to change range. Dotted lines show the plotted course. Object markers are enlarged for visibility.',
      'Positions are a JPL snapshot. Planet markers use enlarged symbols. The plotted course passes beside each destination.',
      'HYG positions use catalogue distances. Only named sources and selected nearby stars can be loaded as targets.',
      'The local stellar catalogue samples a small part of the Milky Way. The disc outline is an approximate size reference.',
      'The dashed sphere is the mission boundary, 5 Mly from the midpoint of the Milky Way and Andromeda. Asterisks mark catalogue candidates.',
      figures(this.art.redshift.length/4)+' galaxy redshifts. Distances use H₀ = 70 km/s/Mpc and include peculiar velocity errors. These points are for context only.'
    ][index]
    this.schedule()
  }
  private select(b:Body,fit=false){
    const p=this.panel,f=p.f
    this.selection=b
    if(fit){
      this.frame(scaleFor(b))
      const offset=b.position.clone().sub(this.origin).length()
      if(offset>scales[this.scale].radius*.83)this.zoom=Math.max(.005,scales[this.scale].radius*.78/offset)
    }
    const vector=b.position.clone().sub(f.position)
    const eq=coordinates(vector)
    el('kind').textContent=b.kind+(f.target.target===b?'   /   Active course':'')
    el('object').textContent=b.name;el('distance').textContent=range(vector.length())
    el('ra').textContent=eq.ra;el('dec').textContent=eq.dec;el('source').textContent=b.source
    const set=el<HTMLButtonElement>('set-course')
    set.disabled=!p.powered||b===earth||!f.active&&!f.onPad||vector.length()<10000&&f.target.target!==b
    set.textContent=!p.powered?'Bus offline':b===earth?'Launch origin':set.disabled?'Unavailable':f.target.target===b?'Return to course':'Set course'
    Array.from(el('stops').children).forEach((button,i)=>{
      const leg=route[i]
      button.setAttribute('aria-pressed',String(leg.target===b))
      button.querySelector('small')!.textContent=range(leg.fix.distanceTo(f.position))
    })
    this.schedule()
  }
  private draw(){
    const {canvas,panel,selection,scale}=this,f=panel.f,s=scales[scale]
    const width=canvas.clientWidth,height=canvas.clientHeight,pixel=Math.min(devicePixelRatio,2)
    if(!width||!height)return
    canvas.width=width*pixel;canvas.height=height*pixel
    const c=canvas.getContext('2d')!,cx=width/2,cy=height/2
    c.scale(pixel,pixel)
    const radius=Math.min(width*.43,height*.4),unit=radius*this.zoom/s.radius
    const cos=Math.cos(this.yaw),sin=Math.sin(this.yaw),tilt=Math.cos(this.pitch),up=Math.sin(this.pitch)
    const xAxis=new Vector3(cos,sin,0),yAxis=new Vector3(-sin*up,cos*up,tilt),zAxis=new Vector3().crossVectors(xAxis,yAxis)
    const project=(v:Vector3):Projected=>{
      const p=v.clone().sub(this.origin)
      return {x:cx+p.dot(xAxis)*unit,y:cy-p.dot(yAxis)*unit,z:p.dot(zAxis)*unit}
    }
    const inFrame=({x,y,z}:Projected)=>x>=-4&&x<=width+4&&y>=-4&&y<=height+4&&Math.abs(z)<radius*2.1
    const point=(p:Point,r:number,color:string,fill=true)=>{
      c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2)
      if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
    }
    const line=(pts:Point[],color:string,dashed=false,w=1)=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();if(dashed)c.setLineDash([5,6])
      for(const p of pts)c.lineTo(p.x,p.y)
      c.stroke();c.setLineDash([]);c.lineWidth=1
    }
    const text=(s:string,x:number,y:number,color=faded,size=11)=>{
      c.font='500 '+size+'px '+mono;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y)
    }
    const step=s.step*2**-Math.round(Math.log2(this.zoom))
    const ring=(centre:Vector3,r:number,a:Vector3,b:Vector3)=>Array.from({length:129},(_,i)=>project(centre.clone().addScaledVector(a,Math.cos(i*Math.PI/64)*r).addScaledVector(b,Math.sin(i*Math.PI/64)*r)))
    const x=new Vector3(1,0,0),y=new Vector3(0,1,0),z=new Vector3(0,0,1)
    for(let i=1;i<=15;i++)line(ring(this.origin,i*step,x,y),'#719cbb27')
    for(let i=0;i<24;i++)line([{x:cx,y:cy},project(this.origin.clone().addScaledVector(x,Math.cos(i*Math.PI/12)*step*15).addScaledVector(y,Math.sin(i*Math.PI/12)*step*15))],'#7daace1e')
    if(scale===4){
      line(ring(GROUP_CENTER,GROUP_RADIUS,x,y),'#7fb9db66',true)
      line(ring(GROUP_CENTER,GROUP_RADIUS,x,z),'#7fb9db49',true)
      line(ring(GROUP_CENTER,GROUP_RADIUS,y,z),'#7fb9db49',true)
      const centre=project(GROUP_CENTER);point(centre,GROUP_RADIUS*unit,'#9bdcff7b',false)
      text('5 Mly limit',centre.x+5,centre.y-GROUP_RADIUS*unit-10)
    }
    if(scale===3){
      const pole=GALACTIC_POLE
      const a=z.clone().cross(pole).normalize()
      line(ring(milkyWay.position,milkyWay.radius,a,pole.clone().cross(a)),'#a0d9ff70',true)
    }
    if(scale>=2) {
      const data=scale===5?this.art.redshift:this.art.stars
      const stride=scale===5?4:5, units=scale===5?1e6*PC:PC
      const base=scale===5?earth.position:sun.position,v=new Vector3()
      c.fillStyle=scale===5?'#f6e2c5':'#cbe3ff'
      for(let i=0;i<data.length;i+=stride){
        v.fromArray(data,i).multiplyScalar(units).add(base)
        const p=project(v)
        if(!inFrame(p))continue
        c.globalAlpha=clamp(.62+.14*p.z/radius-.046*data[i+3],.21,.98)
        const r=scale===5?1.18:scale===2?1.85:.83
        c.fillRect(p.x,p.y,r,r)
      }
      c.globalAlpha=1
    }
    if(f.focus&&f.localOrbit&&inFrame(project(f.position))&&scale<4) {
      const center=f.focus.position,arc=orbitPath(f.motion,f.focus,256)
      line(arc.map(p=>project(p.add(center))),'#7ad7ffa3',true)
    }
    const arc=f.warp?.manual||f.phase==='release'?null:f.planned
    const plan=[project(f.position)]
    if(arc){
      const offset=arc.body.position
      if(!f.encounter)for(const p of f.arrivalPath())plan.push(project(p.add(offset)))
      const t=f.encounter?f.arcTime:0
      for(let i=0;i<=96;i++)plan.push(project(arc.state(t+(arc.bound?arc.duration:arc.duration-t)*i/96).x.add(offset)))
    }
    if(!f.ended&&!arc?.bound){
      if(!arc&&f.phase!=='pass')plan.push(project(f.aimPoint))
      if(!f.courseOverride)for(const leg of route.slice(f.leg+1))plan.push(project(leg.fix))
    }
    const clip=(p:Projected)=>{
      const t=Math.max(1,Math.hypot(p.x-cx,p.y-cy)/(width+height))
      return {x:cx+(p.x-cx)/t,y:cy+(p.y-cy)/t}
    }
    for(let i=1;i<plan.length;i++)if(inFrame(plan[i-1])||inFrame(plan[i]))line([clip(plan[i-1]),clip(plan[i])],amber,true,1.45)
    const flown=f.trail.map(project)
    for(let i=1;i<flown.length;i++)if(inFrame(flown[i-1])||inFrame(flown[i]))line([clip(flown[i-1]),clip(flown[i])],mint,false,1.7)
    this.visible=[]
    const candidates=new Set([selection,f.target.target,...(scale===0?[earth,moon]:scale===1?solarBodies:scale===2?[sun,...namedStars]:[sgrA,milkyWay,m31,exit,...nearby])])
    const labelled:{x:number,y:number,w:number}[]=[]
    const label=(p:Point,name:string,color:string,important=false)=>{
      const w=name.length*6.8+10
      for(const [dx,dy] of [[12,-13],[12,15],[-w-8,-13],[-w-8,15]]){
        const x=p.x+dx,y=p.y+dy
        if(x<3||x+w>width-2||y<40||y>height-44||labelled.some(q=>Math.abs(y-q.y)<19&&x<q.x+q.w&&x+w>q.x))continue
        labelled.push({x,y,w})
        c.fillStyle='#081423db';c.fillRect(x-1,y-8,w,17);text(name,x+3,y,color,important?11.5:10.5);break
      }
    }
    const ship=project(f.position)
    if(inFrame(ship)){point(ship,4,mint);point(ship,8,mint,false);label(ship,'SHIP',mint,true)}
    for(const b of candidates){
      const p=project(b.position)
      if(!inFrame(p))continue
      this.visible.push({...p,body:b})
      const selected=b===selection,major=scale<=1||route.some(l=>l.target===b)||b===sun||b===milkyWay
      if((selected||major)&&scale!==5){
        const base=project(new Vector3(b.position.x,b.position.y,this.origin.z))
        line([p,base],'#daefff33',true);point(base,2,'#9ab5c570',false)
      }
      const r=scale===0?clamp(b.radius*unit,4,radius*.5):selected?5:major?3.9:2.05
      if(major||selected){
        const glow=c.createRadialGradient(p.x,p.y,r*.1,p.x,p.y,r+15)
        glow.addColorStop(0,b.color+'94');glow.addColorStop(1,b.color+'00')
        c.fillStyle=glow;c.fillRect(p.x-r-15,p.y-r-15,2*r+30,2*r+30)
      }
      point(p,r,b.color)
      if(selected)point(p,r+6,cyan,false)
      if(selected||major||labelled.length<Math.min(23,width/42))label(p,short(b),selected?cyan:major?'#d7e4ec':faded,major||selected)
    }
    const length=step*unit
    line([{x:18,y:height-20},{x:18,y:height-15},{x:18+length,y:height-15},{x:18+length,y:height-20}],'#8cacc9')
    text(scale===5?Math.round(step/1e6/PC)+' Mpc':range(step),18,height-31)
  }
}
