import { Vector3 } from 'three'
import { Booster, coast, OMEGA } from './dynamics.ts'
import { earthObstructs, type Mission } from './mission.ts'
import { DEG, EARTH_R, GMST, signed } from './universe.ts'

export function subpoint(p:Vector3,time:number) {
  const lat=Math.asin(p.z/p.length())*DEG
  const lon=signed((Math.atan2(p.y,p.x)-GMST-time*OMEGA)*DEG)
  return {lat,lon}
}

// Project a copy of the current physical state. The forecast holds the present throttle and steering offsets fixed.
export function predict(f:Mission) {
  const b=new Booster()
  Object.assign(b,f.rocket)
  for(const key of ['r','v','axis','horizontal','normal','demand','thrustAxis'] as const)b[key]=b[key].clone()
  const points:ReturnType<typeof subpoint>[]=[]
  if(f.onPad)b.throttle=f.throttle
  const start=f.met,offset=f.steeringOffset
  let powered=f.phase==='ascent'||f.onPad
  if(f.ended||f.navigating)return points
  for(let i=0;i<=2160;i++) {
    if(f.armed&&b.altitude>=100&&!earthObstructs(b.r,f.target.fix)){points.push(subpoint(b.r,start+i*.25));break}
    if(i%20===0)points.push(subpoint(b.r,start+i*.25))
    if(powered){
      b.regulate(.25)
      b.update(.25,f.throttle,f.assisted,offset.pitch,offset.yaw)
      if(b.firstFuel===0&&b.attached)b.separate()
      if(!b.attached&&(b.mainFuel<=0||b.cutoff&&b.throttle<.001))powered=false
    }else coast(b.r,b.v,.25)
    if(b.r.length()<EARTH_R)break
  }
  return points
}
