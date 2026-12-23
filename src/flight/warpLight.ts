import type { Vector3 } from 'three'
import { boostRay } from './spacetime.ts'
import { BUBBLE_RADIUS, WALL } from './transit.ts'
import { clamp } from './universe.ts'

// Null rays through a frozen Alcubierre bubble, traced backwards from the bridge.
// In units z = σr, the comoving shift B = (V/c)(1−f). Use q = atanh(sin θ) for grazing rays.
// The parameter ζ satisfies dζ/d(−σct) = 1+B, keeping spatial steps small even at galactic warp factors.
export function warpRay(angle:number,beta:number,step=.22) {
  const forward=angle<Math.PI/2?1:-1
  if(angle===0||angle===Math.PI)return {angle,ratio:Math.max(0,1+forward*beta)}
  if(angle===Math.PI/2||!beta)return {angle,ratio:1}
  const wall=WALL*BUBBLE_RADIUS, edge=Math.cosh(wall)
  const start=Math.max(.0001,wall-8-.5*Math.log1p(beta))
  let x=start*Math.cos(angle),y=start*Math.sin(angle),q=Math.asinh(Math.abs(Math.tan(angle)))
  const slope=(x:number,y:number,q:number)=>{
    const radius=Math.max(1e-10,Math.sqrt(x*x+y*y)),nx=forward/Math.cosh(q),ny=Math.tanh(q)
    const g=(Math.sinh(radius)/edge)**2,B=beta*g/(1+g)
    const gradient=2*B/((1+g)*Math.tanh(radius))
    return {x:(nx+B)/(1+B),y:ny/(1+B),q:gradient*(ny*x-nx*y)/(radius*(1+B))}
  }
  for(let i=0;i*step<380;i++) {
    if(x*x+y*y>(wall+10)**2)break
    const a=slope(x,y,q),b=slope(x+step*a.x/2,y+step*a.y/2,q+step*a.q/2)
    const c=slope(x+step*b.x/2,y+step*b.y/2,q+step*b.q/2),d=slope(x+step*c.x,y+step*c.y,q+step*c.q)
    x+=step/6*(a.x+2*b.x+2*c.x+d.x)
    y+=step/6*(a.y+2*b.y+2*c.y+d.y)
    q+=step/6*(a.q+2*b.q+2*c.q+d.q)
  }
  const ratio=1+beta*forward/Math.cosh(q)
  return {angle:ratio<=0?Math.acos(-1/beta):Math.atan2(Math.sinh(q),forward),ratio:Math.max(0,ratio)}
}

export const ANGLES=384, LOG_STEPS=6, SPEEDS=38*LOG_STEPS
// At large shifts nearly every off-axis bridge ray reaches a source near 90 degrees.
// Resolve the thin band using its frequency rather than rounding those directions to a single angle.
export const bridgeAngle=(x:number)=>Math.PI*(x<=.5?2*x*x:x)
export function sourceIndex(shift:number,beta:number) {
  return Math.acos(clamp(Math.asinh(shift)/Math.asinh(shift<0?Math.min(1,beta):beta),-1,1))/Math.PI
}
const logFloor=-14,logSpan=54
// Quantize two angles and the log of the received frequency in little-endian 16-bit channels.
// A separate inverse map projects individual catalogue sources onto the very same null rays.
export function buildWarpTable() {
  const bytes=new Uint8Array((ANGLES+1)*(SPEEDS+1)*6),view=new DataView(bytes.buffer)
  const encode=(at:number,value:number)=>view.setUint16(at,Math.round(65535*clamp(value)),true)
  for(let j=0;j<=SPEEDS;j++){
    const beta=Math.expm1(j/LOG_STEPS)
    const samples=Array.from({length:ANGLES+1},(_,i)=>{
      const sample=warpRay(bridgeAngle(i/ANGLES),beta)
      return {...sample,index:beta?sourceIndex(sample.ratio-1,beta):sample.angle/Math.PI}
    })
    let k=0
    for(let i=0;i<=ANGLES;i++){
      const index=6*(i+j*(ANGLES+1)),sample=samples[i],theta=i/ANGLES
      while(k<ANGLES-1&&samples[k+1].index<theta)k++
      const t=clamp((theta-samples[k].index)/Math.max(1e-15,samples[k+1].index-samples[k].index))
      encode(index,sample.angle/Math.PI)
      encode(index+2,(Math.log(sample.ratio)-logFloor)/logSpan)
      encode(index+4,bridgeAngle((k+t)/ANGLES)/Math.PI)
    }
  }
  return bytes
}

export function unpackWarpTable(bytes:ArrayBuffer) {
  const data=new Float32Array((ANGLES+1)*(SPEEDS+1)*4),view=new DataView(bytes)
  if(bytes.byteLength!==data.length*1.5)throw new Error('Invalid warp ray table')
  for(let i=0,j=0;i<bytes.byteLength;i+=6,j+=4){
    data[j]=view.getUint16(i,true)*Math.PI/65535
    data[j+1]=logFloor+view.getUint16(i+2,true)*logSpan/65535
    data[j+2]=view.getUint16(i+4,true)*Math.PI/65535
  }
  return data
}

export function projectWarpAngle(table:Float32Array,angle:number,beta:number) {
  if(!beta)return angle
  const x=sourceIndex(beta*Math.cos(angle),beta)*ANGLES,y=clamp(Math.log1p(beta)*LOG_STEPS,0,SPEEDS)
  const i=Math.min(ANGLES-1,Math.floor(x)),j=Math.min(SPEEDS-1,Math.floor(y))
  const row=(n:number)=>{
    const index=4*(i+n*(ANGLES+1))+2
    return table[index]*(i+1-x)+table[index+4]*(x-i)
  }
  return row(j)*(j+1-y)+row(j+1)*(y-j)
}

// Project a distant catalog direction into the bridge frame. A nonpositive received frequency
// marks an exterior direction that cannot illuminate the observer in the steady geometry.
export function projectWarpSource(source:Vector3,axis:Vector3,beta:number,table:Float32Array) {
  const mu=clamp(source.dot(axis),-1,1),frequency=1+beta*mu
  if(frequency<=0)return null
  const angle=projectWarpAngle(table,Math.acos(mu),beta)
  const ray=source.clone().addScaledVector(axis,-mu).setLength(Math.sin(angle)).addScaledVector(axis,Math.cos(angle))
  return {ray,frequency}
}

// Warp refraction and local aberration coexist while the drive engages or hands off to a geodesic.
export function observedSource(source:Vector3,axis:Vector3,warp:number,beta:Vector3,table:Float32Array) {
  if(warp<=.001)return boostRay(source,beta)
  const field=projectWarpSource(source,axis,warp,table)
  if(!field)return null
  const local=boostRay(field.ray,beta)
  return {ray:local.ray,frequency:local.frequency*field.frequency}
}
