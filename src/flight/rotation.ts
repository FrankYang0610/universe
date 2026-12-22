import { Matrix4, Quaternion, Vector3 } from 'three'
import { direction, EPOCH, moon, NORTH_POLE, RAD, SATURN_POLE, type Body } from './universe.ts'

// Approximate IAU pole directions in degrees and linear prime meridians in degrees per day, based on JPL pck00011. Periodic librations are omitted.
const coefficients:Record<string,[number,number,number,number]>={
  Sun:[286.13,63.87,84.176,14.18440],
  Mercury:[281.0103,61.4155,329.5988,6.1385108],
  Venus:[272.76,67.16,160.2,-1.4813688],
  Moon:[269.995,66.539,0,0],
  Mars:[317.68143,52.88650,176.630,350.89198226],
  Jupiter:[268.056595,64.495303,284.95,870.536],
  Saturn:[40.589,83.537,38.90,810.7939024],
  Uranus:[257.311,-15.175,203.81,-501.1600928],
  Neptune:[299.36,43.46,249.978,541.1397757],
  Pluto:[132.993,-6.163,302.695,56.3625225]
}
const epochDays=(Date.parse(EPOCH)-Date.UTC(2000,0,1,12))/86400000
export function orientation(body:Body) {
  const elements=coefficients[body.name]
  if(!elements)return {pole:NORTH_POLE,base:new Quaternion().setFromUnitVectors(new Vector3(0,1,0),NORTH_POLE),spin:0}
  const [ra,dec,initial,spin]=elements
  const pole=body.name==='Saturn'?SATURN_POLE:direction(ra/15,dec)
  // Longitude zero is +X on Three's sphere. Pin the Moon's mean near side to the geocentre and centre Pluto's map on the anti-Charon hemisphere.
  const x=body===moon?moon.position.clone().negate():new Vector3().crossVectors(NORTH_POLE,pole)
  x.addScaledVector(pole,-x.dot(pole)).normalize()
  x.applyAxisAngle(pole,(initial+spin*epochDays+(body.name==='Pluto'?180:0))*RAD)
  const base=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,pole,x.clone().cross(pole)))
  return {pole,base,spin:spin*RAD/86400}
}
