import * as T from 'three'
import { randomStream } from './assets.ts'

type Point = [number,number,number]
export type Construction = {
  box:(centre:Point,size:Point,color:number)=>void
  tube:(a:Point,b:Point,width:number,color:number)=>void
  lamp:(centre:Point,size:number,type?:number)=>void
}
const aluminium=0xc3c9c8,ceramic=0xe2e1db,steel=0x696c6f,shadow=0x2a323a,ochre=0xe1a141,glass=0x17232e

// A single transparent ground sheet follows the tangent plane. The underlying aerial imagery supplies all roads and terrain.
export class GroundContact {
  private canvas=document.createElement('canvas')
  private c:CanvasRenderingContext2D
  constructor(){
    this.canvas.width=this.canvas.height=2048
    this.c=this.canvas.getContext('2d')!
    this.c.setTransform(2,0,0,2,1024,1624)
  }
  contact(x:number,z:number,w:number,d:number,a=.75) {
    const c=this.c
    c.save()
    c.translate(x,z);c.scale(w,d)
    const g=c.createRadialGradient(0,0,.08,0,0,1)
    g.addColorStop(0,'rgba(18,19,25,'+a+')')
    g.addColorStop(.53,'rgba(19,20,25,'+a*.59+')')
    g.addColorStop(1,'rgba(15,18,27,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  building(x:number,z:number,w:number,d:number,h:number) {
    const c=this.c,dx=-h*2.7,dz=h*3.9
    c.save();c.translate(x-w/2,z-d/2)
    c.fillStyle='#11182b67';c.shadowColor='#1015258a';c.shadowBlur=5
    c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,d);c.lineTo(w+dx,d+dz);c.lineTo(dx,d+dz);c.lineTo(dx,dz);c.fill()
    c.restore();this.contact(x,z,w*.92,d*1.15)
  }
  tank(x:number,z:number,r:number,h:number) {
    this.contact(x,z,r*1.55,r*1.28)
    this.contact(x-2.4*h,z+3.65*h,r*1.28,r*1.42,.62)
  }
  mast(x:number,z:number,h:number,w:number) {
    this.contact(x,z,w*1.8,w*1.8)
    const c=this.c
    c.save();c.translate(x,z);c.rotate(.602);c.strokeStyle='#1a1e3040'
    c.fillStyle='#191e3330'
    for(const offset of [-.48,.48,0])c.fillRect(w*offset,0,1.15,h*4.35)
    c.lineWidth=.48;c.beginPath()
    for(let y=0;y<h*4.35;y+=22){c.moveTo(-w/2,y);c.lineTo(w/2,y+22);c.moveTo(w/2,y);c.lineTo(-w/2,y+22)}
    c.stroke();c.restore()
  }
  finish(scene:T.Scene){
    const texture=new T.CanvasTexture(this.canvas)
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
    const sheet=new T.Mesh(new T.PlaneGeometry(1024,1024),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,fog:false}))
    sheet.position.set(0,0,-300);sheet.rotation.x=-Math.PI/2;sheet.renderOrder=-7;scene.add(sheet)
  }
}

export function handrail(yard:Construction,x:number,y:number,z:number,r:number,count=26) {
  const spot=(i:number,h:number):Point=>[x+r*Math.cos(i*Math.PI*2/count),y+h,z+r*Math.sin(i*Math.PI*2/count)]
  for(let i=0;i<count;i++){
    yard.tube(spot(i,0),spot(i+1,0),.32,steel)
    yard.tube(spot(i,0),spot(i,1.12),.11,ochre)
    yard.tube(spot(i,.58),spot(i+1,.58),.082,ochre)
    yard.tube(spot(i,1.12),spot(i+1,1.12),.106,ochre)
  }
}
export function detailTank(yard:Construction,x:number,z:number,r:number,h:number){
  handrail(yard,x,h-.42,z,r*1.016,42)
  handrail(yard,x,h+.97*r,z,r*.16,14)
  for(let i=0;i<23;i++){
    const a=i*Math.PI*2/23,b=(i+1)*Math.PI*2/23
    for(const [dy,t] of [[.49,.86],[-.56,.818]]){
      yard.tube([x+r*t*Math.cos(a),h+dy*r,z+r*t*Math.sin(a)],[x+r*t*Math.cos(b),h+dy*r,z+r*t*Math.sin(b)],.105,aluminium)
    }
  }
  for(let i=0;i<2;i++){
    const dz=z+r*(1.035+i*.05),px=x-r*.3
    yard.tube([px,1,dz],[px,h,dz],i?.47:.68,aluminium)
    yard.tube([px,2,dz],[px+16,2,dz],.52,aluminium)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/12,b=(j+1)*Math.PI/12
      yard.tube([px,h+r*Math.sin(a),z+(dz-z)*Math.cos(a)],[px,h+r*Math.sin(b),z+(dz-z)*Math.cos(b)],.43,ceramic)
    }
  }
  // External valve housing, ladder, risers and pipe saddles.
  const l=x+r*.49,dz=z+r*.97
  for(const dx of [0,.95])yard.tube([l+dx,.1,dz],[l+dx,h+1,dz],.118,ceramic)
  for(let j=1;j<h*2;j++)yard.tube([l,.5*j,dz],[l+.95,.5*j,dz],.12,steel)
  yard.box([l,2.35,dz+1.2],[5,4.7,3.2],aluminium)
  yard.box([l,4.76,dz+1.2],[5.7,.18,3.7],shadow)
  yard.box([l,2.4,dz+2.85],[3.3,2.1,.12],steel)
  yard.lamp([l+1.5,4.3,dz+3.1],4.9,2)
}

const rng=randomStream(783)
function hall(yard:Construction,ground:GroundContact,x:number,z:number,w:number,d:number,h:number){
  const front=z+d*.5,left=x-w*.5
  const wall=rng()>.38?0xb9b6ac:0x9da4a5
  ground.building(x,z,w,d,h)
  yard.box([x,h/2,z],[w,h,d],wall)
  yard.box([x,.6,z],[w+.35,1.2,d+.35],0x636264)
  yard.box([x,h-.35,z],[w+.54,.75,d+.54],shadow)
  yard.box([x,h+.03,z],[w+.92,.18,d+.92],ceramic)
  for(let i=0;i<w;i+=2.6){
    const px=left+i
    yard.box([px,h*.56,front+.08],[.13,h*.82,.2],steel)
    yard.box([px,h+.14,z],[.069,.081,d+.75],0x828892)
  }
  for(let i=0;i<Math.floor(w/7);i++){
    const px=left+3.8+i*7
    if(i%3===0){
      yard.box([px,h*.35,front+.12],[4.85,h*.66,.22],shadow)
      yard.box([px,h*.39,front+.3],[4.48,h*.58,.14],rng()>.45?steel:0x939992)
      for(let j=1;j<h*.52;j+=.5)yard.box([px,j+.4,front+.44],[4.41,.08,.19],0x585e61)
      yard.box([px,h*.71,front+.63],[5.4,.17,1.36],ceramic)
      for(const s of [-1,1])yard.tube([px+s*2.6,0,front+.9],[px+s*2.6,1.25,front+.9],.23,ochre)
      yard.lamp([px,h*.7,front+.89],3.5)
    }else {
      yard.box([px,h*.58,front+.22],[6.42,h*.22,.36],glass)
      for(let j=0;j<5;j++)yard.box([px+(j-2)*1.25,h*.58,front+.46],[.99,h*.16,.12],rng()>.86?0xeeb677:0x455360)
    }
  }
  for(const sign of [-1,1]){
    const px=x+sign*(w*.5+.08)
    yard.box([px,h*.63,z],[.28,h*.15,d*.84],glass)
    for(let i=0;i<d;i+=2.8)yard.box([px,h*.54,front-i],[.38,h*.8,.14],wall)
  }
  for(let i=0;i<w/13;i++){
    const px=left+3.4+i*10,pz=z+(rng()-.5)*d*.61
    yard.box([px,h+.41,pz],[4.9,.6,3.4],steel)
    yard.box([px,h+.93,pz],[4,.9,2.7],aluminium)
    yard.tube([px,h+1.38,pz],[px,h+1.64,pz],1.94,shadow)
    yard.tube([px,h+.24,pz],[px+4.3,h+.24,pz],.37,steel)
  }
}
export function facility(yard:Construction,ground:GroundContact,x:number,z:number,width:number,length:number) {
  hall(yard,ground,x-width*.22,z-length*.12,width*.39,Math.min(19,length*.42),6.4+rng()*4)
  if(width>85)hall(yard,ground,x+width*.22,z-length*.16,width*.29,Math.min(21,length*.43),4.7+rng()*5)
  const rack=z+length*.29
  for(let i=0;i<=width/7;i++){
    const px=x-width*.47+i*6.4
    yard.box([px,1.39,rack],[.42,2.78,.44],steel)
    yard.box([px,2.8,rack],[.56,.3,3.8],steel)
    yard.box([px,.31,rack],[.94,.62,1.42],0xaca59c)
    ground.contact(px,rack,1.7,2)
  }
  for(let i=0;i<4;i++) {
    const pz=rack+i*.88-1.32,px=x+width*.42+i*.76
    const color=[ceramic,steel,0x949588,aluminium][i]
    yard.tube([x-width*.48,3.33,pz],[px,3.33,pz],i===0?.74:.51,color)
    yard.tube([px,3.33,pz],[px,3.33,z-8],i===0?.74:.51,color)
    yard.tube([px,3.33,z-8],[px,0,z-8],.62,color)
    if(i===0)ground.building(x,rack,width*.92,1.6,2.5)
  }
  if(width>88)for(let i=0;i<4;i++){
    const px=x-13+i*6.7,pz=z+length*.15,h=8.4+2.6*(i%2)
    ground.contact(px,pz,5.7,6.2)
    yard.tube([px,1,pz],[px,h,pz],4.85,ceramic)
    yard.tube([px,h-1.6,pz],[px,h-1.3,pz],4.94,i<2?0x456d89:0xb0793f)
    yard.tube([px,h,pz],[px,h+.22,pz],4.96,steel)
    yard.tube([px,h,pz],[px,h+1.9,pz],.57,aluminium)
    yard.tube([px+2.46,.24,pz],[px+2.46,h+.52,pz],.29,steel)
  }
  for(let i=0;i<4;i++) {
    const px=x+width*(-.44+i*.29),pz=rack+3.9
    const h=13.5+(i%2)*2.9
    yard.tube([px,0,pz],[px,h,pz],.24,steel)
    yard.box([px,h,pz],[2.15,.61,.64],shadow)
    yard.lamp([px,h,pz+.5],i===0?6.1:4.6,i%3===0?0:2)
  }
}
