import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { annunciators, guarded, keys, knobLayout, type Knob, type Console } from '../flight/console.ts'
import { clamp, damp, RAD, smooth } from '../flight/universe.ts'
import { deckLayout } from './cockpit.ts'

const black=new T.MeshStandardMaterial({color:0x111417,roughness:.67,metalness:.22})
const dark=new T.MeshStandardMaterial({color:0x2b2c2e,roughness:.59,metalness:.16})
const grip=new T.MeshStandardMaterial({color:0x393a3c,roughness:.42,metalness:.31})
const bezel=new T.MeshStandardMaterial({color:0x414347,roughness:.32,metalness:.4})
const alloy=new T.MeshStandardMaterial({color:0x999a9b,roughness:.29,metalness:.55})
const chrome=new T.MeshStandardMaterial({color:0xeae3ca,roughness:.27,metalness:.57})
const stripe=new T.MeshStandardMaterial({color:0xfff9d5,emissive:0x635841,roughness:.4})
const red=new T.MeshStandardMaterial({color:0xf41a12,roughness:.24,metalness:.06})
const darkRed=new T.MeshStandardMaterial({color:0x900703,roughness:.42,metalness:.09})
const edgeRed=new T.MeshStandardMaterial({color:0xff6650,roughness:.25,metalness:.05})

function block(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,r=.8) {
  const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),mat)
  mesh.position.set(x,y,z)
  root.add(mesh)
  return mesh
}
function disc(root:T.Object3D,r:number,h:number,z:number,mat:T.Material,segments=48) {
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,segments),mat)
  mesh.rotation.x=Math.PI/2
  mesh.position.z=z
  root.add(mesh)
  return mesh
}
function node(root:T.Object3D,x:number,y:number,z:number) {
  const group=new T.Group()
  group.position.set(x,y,z);root.add(group)
  return group
}
function inscription(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,text:string,color:string,back:string,size=12) {
  const image=document.createElement('canvas')
  image.width=Math.round(w*3);image.height=Math.round(h*3)
  const c=image.getContext('2d')!
  c.scale(3,3);c.fillStyle=back;c.fillRect(0,0,w,h)
  if(back==='#311a0b'){
    const flare=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.55)
    flare.addColorStop(0,'#bc641667');flare.addColorStop(1,'#100905c0')
    c.fillStyle=flare;c.fillRect(0,0,w,h)
    c.fillStyle='#fff7d725';c.fillRect(1,1,w-2,.75)
    c.shadowColor='#ff9100';c.shadowBlur=10
  }
  c.font='600 '+size+'px "Barlow Condensed", sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2,h/2)
  const texture=new T.CanvasTexture(image)
  texture.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}))
  mesh.position.set(x,y,z);root.add(mesh)
  return mesh
}

function dial(root:T.Object3D,x:number,y:number,r:number) {
  const base=node(root,x,941-y,1)
  disc(base,r+2,3,0,black)
  const rotor=node(base,0,0,1)
  disc(rotor,r,6,2,dark)
  const ringMesh=new T.InstancedMesh(new T.BoxGeometry(1.35,2.65,5.7),grip,40)
  for(let j=0;j<40;j++) {
    const a=Math.PI*j/20
    ringMesh.setMatrixAt(j,new T.Matrix4().makeRotationZ(-a).setPosition(Math.sin(a)*(r-.45),Math.cos(a)*(r-.45),2.1))
  }
  rotor.add(ringMesh)
  const bevel=new T.Mesh(new T.CylinderGeometry(r-2.1,r-.4,2.7,64),bezel)
  bevel.rotation.x=Math.PI/2;bevel.position.z=5.2;rotor.add(bevel)
  disc(rotor,r-2.1,1,6.2,black)
  const cap=new T.Mesh(new T.SphereGeometry(r-2.75,48,14,0,Math.PI*2,0,Math.PI/2),grip)
  cap.rotation.x=Math.PI/2;cap.scale.y=.099;cap.position.z=6.55;rotor.add(cap)
  block(rotor,0,r*.52,8.05,3.2,r*.82,1.4,stripe,.28).rotation.x=-.085
  base.rotation.x=.135
  base.rotation.y=(836-x)*.00031
  return rotor
}

function lever(root:T.Object3D,x:number,y:number) {
  const base=node(root,x,941-y,3)
  disc(base,16,3,0,black,6)
  disc(base,14.6,3,1.8,alloy,6).rotation.y=Math.PI/6
  disc(base,11.8,3,3,chrome)
  disc(base,10,2,5,black)
  const pivot=node(base,0,0,6)
  disc(pivot,6.7,5,2.5,alloy)
  disc(pivot,3.55,16,10,chrome)
  disc(pivot,4.7,8,18,alloy)
  disc(pivot,4.5,1,22,chrome)
  return pivot
}

function guard(root:T.Object3D,x:number,y:number,i:number) {
  const cy=941-y
  block(root,x,cy,-1,50,79,4,black,4)
  block(root,x,cy,1.2,41,68,4,dark,2.2)
  const hinge=node(root,x,cy+29,9)
  const pin=disc(hinge,4,50,0,alloy)
  pin.rotation.x=0;pin.rotation.z=Math.PI/2
  for(const side of [-1,1]) {
    const bearing=disc(hinge,5.1,6,0,chrome)
    bearing.position.x=side*21;bearing.rotation.x=0;bearing.rotation.z=Math.PI/2
    block(hinge,side*18,-26,8,4,60,16,darkRed,1.6)
    block(hinge,side*18,-28,15,4,55,4,red,1.6)
    const screw=disc(hinge,3.4,3,3,chrome)
    screw.position.x=side*19
  }
  block(hinge,0,-28,18.7,36.8,56.5,8,red,3.3)
  // The guard is pressed sheet metal with a slight crown that picks up the raking light when lifted.
  const face=block(hinge,0,-28,23.1,30.6,49,2.7,red,1.32)
  const surface=face.geometry.attributes.position
  for(let j=0;j<surface.count;j++){
    const x=surface.getX(j)/15.3,y=surface.getY(j)/24.5
    surface.setZ(j,surface.getZ(j)+1.28*(1-x*x)-.34*y*y)
  }
  face.geometry.computeVertexNormals()
  block(hinge,0,-5.5,24.3,26,.84,.6,edgeRed,.27)
  block(hinge,15.25,-27,22.87,.95,42,.49,edgeRed,.22)
  block(hinge,0,-55,16,39,6,14,darkRed,1.2)
  block(hinge,0,-51.5,22,34,1.3,1.35,darkRed,.38)
  for(let j=0;j<4;j++)block(hinge,0,-46+j*3.2,25.47,27,1.43,1.7,red,.59)
  const toggle=lever(root,x,y+3)
  if(i===0) {
    inscription(root,x,cy+55,2,57,30,'ABORT','#f9e9d3','#29282b',15)
    inscription(root,x,cy+40,2,53,7,'///// ///// /////','#ffbc47','#17191b',12)
  }
  return {hinge,toggle}
}

function keySheet() {
  const canvas=document.createElement('canvas'),cols=8
  canvas.width=1024;canvas.height=672
  const c=canvas.getContext('2d')!
  keys.forEach(({label},i)=>{
    const x=(i%cols)*128+64,y=Math.floor(i/cols)*96+48
    c.fillStyle='#ffffff'
    c.font='600 '+(label.length>=3?53:61)+'px "Barlow Condensed",sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(label,x,y,109)
  })
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false
  texture.anisotropy=4
  return texture
}

// Key faces share a single atlas and draw call. Their translation, travel and backlight are independent.
function makeKeys(root:T.Scene) {
  const g=new RoundedBoxGeometry(23.3,20.5,6,2,2.4)
  const state=new T.InstancedBufferAttribute(new Float32Array(keys.length*3),3)
  g.setAttribute('keyState',state)
  const material=new T.ShaderMaterial({
    uniforms:{atlas:{value:keySheet()},light:{value:1}},vertexShader:`
      attribute vec3 keyState;
      varying vec3 n, state, p;
      varying vec2 lookup;
      void main() {
        n=normal;state=keyState;p=position;
        float id=float(gl_InstanceID);
        lookup=(vec2(mod(id,8.),floor(id/8.)) + vec2(.5)+vec2(position.x/23.3,-position.y/20.5))/vec2(8.,7.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,fragmentShader:`
      uniform sampler2D atlas;
      uniform float light;
      varying vec3 n, state, p;
      varying vec2 lookup;
      void main(){
        float face=smoothstep(.42,.82,n.z);
        float ink=texture2D(atlas,lookup).a * face;
        float shade=.13+.062*n.z+.14*n.y+.086*n.x+.0026*p.y;
        vec3 base=vec3(.995,.974,1.02)*shade*light*(1.-state.x*.4)+.036*state.z;
        vec3 legend=mix(vec3(.856,.839,.81)*(.35+.65*light),vec3(.502,1.,.802), state.y);
        if(state.x>.32)legend=vec3(1.,.752,.37);
        float led=(1.-smoothstep(.24,1.16,abs(p.y+7.66)))*state.y*face;
        gl_FragColor=vec4(mix(base,legend,ink)+led*vec3(.16,.86,.71),1.);
      }`})
  const mesh=new T.InstancedMesh(g,material,keys.length)
  mesh.frustumCulled=false
  root.add(mesh)
  return {mesh,state}
}

export class Hardware {
  scene=new T.Scene()
  camera=new T.OrthographicCamera(0,1672,941,0,.1,3000)
  knobs=new Map<Knob,T.Group>()
  guards=guarded.map(([x,y],i)=>guard(this.scene,x,y,i))
  poles=[lever(this.scene,53,781),lever(this.scene,114,781)]
  keycaps=makeKeys(this.scene)
  lamps=annunciators.map(([name,x,y])=>inscription(this.scene,x,941-y,3,name==='HYD'||name==='PRESS'?58:49,24,name,'#ffbd50','#311a0b',14))
  pressure=node(this.scene,194,36,0)
  ambient=new T.HemisphereLight(0xe4edff,0x9898ad,1.67)
  positions=new Float32Array(keys.length)
  heldTime=new Float32Array(keys.length)
  hover=''
  private m=new T.Matrix4()
  private light=new T.DirectionalLight(0xffd9b3,2.04)
  constructor() {
    this.camera.position.z=1200
    for (const [name,x,y,r] of knobLayout)this.knobs.set(name,dial(this.scene,x,y,r))
    this.light.position.set(6,8,6)
    const rim=new T.DirectionalLight(0xffbe74,1.29)
    rim.position.set(1,1,-.35)
    this.scene.add(this.ambient,this.light,rim)
    disc(this.pressure,14.5,6,1,alloy)
    disc(this.pressure,11.9,3,4.4,dark)
    inscription(this.scene,82,83,1,25,13,'AUTO','#e6e6e7','#29282c',10)
    inscription(this.scene,1488,101,2,51,36,'IGNITION','#eeeef1','#303033',14)
  }

  animate(id:string){
    const index=keys.findIndex(k=>k.id===id)
    if(index>=0)this.heldTime[index]=.105
  }

  resize(aspect:number,pan:number) {
    const {span,top}=deckLayout(aspect)
    const width=1672/span,height=405/(1.007-top)
    this.camera.left=836+pan-width/2
    this.camera.right=836+pan+width/2
    this.camera.top=height*1.007
    this.camera.bottom=.007*height
    this.camera.updateProjectionMatrix()
  }

  render(renderer:T.WebGLRenderer,panel:Console,dt:number) {
    const {mesh,state}=this.keycaps
    const light=1-.40*smooth(20,110,panel.f.altitude)
    this.ambient.intensity=1.59*light
    this.light.intensity=2.27*light
    mesh.material.uniforms.light.value=light
    const motion=Math.min(dt,.1)
    keys.forEach((key,i)=>{
      const pressed=panel.held.has(key.id)||this.heldTime[i]>0
      this.heldTime[i]=Math.max(0,this.heldTime[i]-dt)
      const a=this.positions[i]=damp(this.positions[i],pressed?1:0,pressed?45:20,motion)
      const selected=(key.label==='LOG'?5:key.page)===panel.pages[key.display]||key.label==='GDE'&&panel.f.assisted||key.label==='ARM'&&panel.f.armed||key.label==='APU'&&panel.apu
      state.setXYZ(i,a,selected&&panel.powered?1:0,this.hover===key.id?1:0)
      this.m.makeScale(1-a*.075,1-a*.075,1).setPosition(key.x,941-key.y-2.36*a,4-3.3*a)
      mesh.setMatrixAt(i,this.m)
    })
    state.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true
    for(const [name,dial] of this.knobs)dial.rotation.z=damp(dial.rotation.z,-panel.knobAngle(name)*RAD,21,motion)
    this.guards.forEach(({hinge,toggle},i)=>{
      hinge.rotation.x=damp(hinge.rotation.x,panel.covers[i]?-2.64:-.085,16,motion)
      hinge.rotation.y=i===0?.065:-.062
      toggle.rotation.x=damp(toggle.rotation.x,panel.switches[i]?-.72:.72,23,motion)
    })
    this.poles.forEach((pole,i)=>pole.rotation.x=damp(pole.rotation.x,panel.battery[i]?.68:-.68,26,motion))
    const active=panel.lamps
    this.lamps.forEach((lamp,i)=>{
      const depressed=panel.lastLamp===i&&panel.lampTime>0
      const target=depressed?.22:active[i]?1.49:.20, v=damp(lamp.material.color.r,target,20,motion)
      lamp.scale.setScalar(damp(lamp.scale.x,depressed?.88:1,35,motion))
      lamp.position.y=damp(lamp.position.y,941-annunciators[i][2]-(depressed?2.2:0),35,motion)
      lamp.material.color.setRGB(v,v,v*(active[i]?.85:1.19))
    })
    this.pressure.scale.setScalar(damp(this.pressure.scale.x,panel.vent>2.64?.72:1,18,motion))
    this.pressure.position.y=damp(this.pressure.position.y,panel.vent>2.64?33:36,23,motion)
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}

export const maxPan=(aspect:number)=>clamp(836*(1-1/deckLayout(aspect).span)-6,0,836)
