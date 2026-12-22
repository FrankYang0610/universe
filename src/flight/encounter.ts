import { Vector3 } from 'three'
import { earth, NORTH_POLE, UP, type Body } from './universe.ts'

// The solar-system entries are JPL DE440 gravitational parameters in km³/s². Ross 248 uses an assumed mass of 0.13 solar masses.
const solarGM=132712440041.27942
const parameters:Record<string,number>={
  Sun:solarGM, Mercury:22031.868551, Venus:324858.592, Earth:398600.435507, Moon:4902.800118, Mars:42828.375816,
  Jupiter:126712764.1, Saturn:37940584.8418, Uranus:5794556.4, Neptune:6836527.10058, Pluto:975.5, 'Ross 248':solarGM*.13
}
export const gravityOf=(body:Body)=>parameters[body.name]??0
export const earthGM=gravityOf(earth)

// Keplerian hyperbola in a frozen body-centred patch. The fictional transfer field supplies the entry velocity and absorbs the exit velocity.
export class Encounter {
  body:Body
  periapsis:number
  radial:Vector3
  tangent:Vector3
  eccentricity=3.8
  duration:number
  rate:number
  private semi:number
  private initialMean:number
  private meanMotion:number
  constructor(body:Body,entry:Vector3,aim:Vector3) {
    this.body=body
    const r=entry.clone().sub(body.position),d=r.length(),u=r.normalize()
    const offset=aim.clone().sub(body.position)
    this.periapsis=Math.min(offset.length(),d*.985)
    const v=offset.addScaledVector(u,-offset.dot(u))
    if(v.lengthSq()<1.e-10)v.crossVectors(u,Math.abs(u.z)>.9?UP:NORTH_POLE)
    v.normalize()
    const e=this.eccentricity,a=this.semi=this.periapsis/(e-1)
    this.meanMotion=Math.sqrt(gravityOf(body)/a**3)
    const h=-Math.acosh((d/a+1)/e)
    const x=a*(e-Math.cosh(h))/d,y=a*Math.sqrt(e*e-1)*Math.sinh(h)/d
    this.radial=u.clone().multiplyScalar(x).addScaledVector(v,-y)
    this.tangent=u.clone().multiplyScalar(y).addScaledVector(v,x)
    this.initialMean=e*Math.sinh(h)-h
    const end=Math.acosh((1.65*this.periapsis/a+1)/e)
    this.duration=(e*Math.sinh(end)-end-this.initialMean)/this.meanMotion
    this.rate=this.duration/12.5
  }
  state(seconds:number) {
    const e=this.eccentricity,a=this.semi
    const mean=this.initialMean+seconds*this.meanMotion
    let h=Math.asinh(mean/e)
    for(let i=0;i<7;i++){
      const error=(e*Math.sinh(h)-h-mean)/(e*Math.cosh(h)-1)
      h-=error
      if(Math.abs(error)<1e-13)break
    }
    const sh=Math.sinh(h),ch=Math.cosh(h),ratio=Math.sqrt(e*e-1),rate=this.meanMotion/(e*ch-1)
    const offset=this.radial.clone().multiplyScalar(a*(e-ch)).addScaledVector(this.tangent,a*ratio*sh)
    const v=this.radial.clone().multiplyScalar(-a*rate*sh).addScaledVector(this.tangent,a*ratio*rate*ch)
    return {offset,v}
  }
  get closestTime(){return -this.initialMean/this.meanMotion}
}
