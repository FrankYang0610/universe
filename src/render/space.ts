import { orientation } from '../flight/rotation.ts'
import { boostRay, OMEGA } from '../flight/spacetime.ts'
import * as T from 'three'
import { C, clamp, GALACTIC_POLE, GMST, LAUNCH_FORWARD, LAUNCH_RIGHT, LY, m31, m33, milkyWay, moon, nearby, NORTH, NORTH_POLE, PC, RAD, ross, saturn, sgrA, smooth, solarBodies, sun, UP, EAST, type Body } from '../flight/universe.ts'
import type { Mission } from '../flight/mission.ts'
import type { Art } from './assets.ts'
import { LOG_STEPS, projectWarpSource } from '../flight/warpLight.ts'
import { ANGLE_STEP, RAY_COLUMNS, RAY_ROWS, RAY_SAMPLES, traceSky } from '../flight/light.ts'
import optics from './shaders/observer.glsl?raw'
import lens from './shaders/lens.glsl?raw'
import skyVertex from './shaders/sky.vert.glsl?raw'
import skyFragment from './shaders/sky.frag.glsl?raw'
import sourceVertex from './shaders/catalog.vert.glsl?raw'
import sourceFragment from './shaders/catalog.frag.glsl?raw'
import surfaceVertex from './shaders/surface.vert.glsl?raw'
import planetFragment from './shaders/planet.frag.glsl?raw'
import ringFragment from './shaders/rings.frag.glsl?raw'
import galaxyFragment from './shaders/galaxy.frag.glsl?raw'

const v3 = () => new T.Vector3()
const value = <T>(value: T) => ({ value })
// The orientation of the illustrative hot disk is a design choice, independent of the Galactic disk.
const diskPole=new T.Vector3(.59,-.67,.44).normalize()
const observerUniforms=()=>({warpTable:value<T.DataTexture|null>(null),warpRatio:value(0),warpRow:value(0),warpAxis:value(v3()),eyeGamma:value(1),eyeLapse:value(1),eyeBeta:value(v3())})
function setObserver(uniforms:Record<string,T.IUniform>,sky:SkyFrame) {
  uniforms.warpTable.value=sky.warpTable
  uniforms.warpRatio.value=sky.warpRatio
  uniforms.warpRow.value=LOG_STEPS*Math.log1p(sky.warpRatio)
  uniforms.warpAxis.value.copy(sky.warpAxis)
  uniforms.eyeBeta.value.copy(sky.local.beta)
  uniforms.eyeGamma.value=sky.local.gamma
  uniforms.eyeLapse.value=sky.local.lapse
}

// Distant points on the black-hole sky use the same 2MRS records as the map.
// The small diffuse texture behind them is illustrative. Reproject galaxy directions about the Galactic center once.
function distantSky(data:Float32Array) {
  const w=4096,h=2048,rgba=new Uint8Array(w*h*4)
  const center=sgrA.position.clone().divideScalar(1e6*PC)
  const d=v3()
  for(let i=0;i<data.length;i+=4){
    d.fromArray(data,i).sub(center).normalize()
    const x=w*(.5-Math.atan2(d.y,d.x)/(2*Math.PI)),y=h*(.5+Math.asin(d.z)/Math.PI)
    const strength=clamp((12.9-data[i+3])*.32,.09,1.5)
    for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
      const X=Math.round(x)+j,Y=Math.round(y)+k,idx=4*((X+w)%w+Math.min(h-1,Math.max(0,Y))*w)
      const l=strength*Math.exp(-((x-X)**2+(y-Y)**2)*1.45)
      rgba[idx]=Math.min(255,rgba[idx]+l*218)
      rgba[idx+1]=Math.min(255,rgba[idx+1]+l*225)
      rgba[idx+2]=Math.min(255,rgba[idx+2]+l*255)
      rgba[idx+3]=255
    }
  }
  const texture=new T.DataTexture(rgba,w,h)
  texture.wrapS=T.RepeatWrapping
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export function skyFrame(f: Mission,warpTable:T.DataTexture) {
  const distance = f.position.length()
  const hole=f.focus===sgrA?f.motion.x.clone().negate():sgrA.position.clone().sub(f.position)
  const holeRadius=hole.length()*2/sgrA.radius
  const holeBlend=1-smooth(320,940,holeRadius)
  return {
    warpTable,warpRatio:(f.warp?.speed??0)/C,warpAxis:f.warp?f.flightVelocity.normalize():v3(),local:f.motion.local,holeRadius,holeBlend,holeDirection:hole.normalize(),
    earthSize: 6371 / distance, earthDir: f.position.clone().normalize().negate(), h: distance - 6371,
    starLight: smooth(11, 48, distance - 6371), galacticLight: 1 - smooth(80, 15500, distance / LY)
  }
}
type SkyFrame = ReturnType<typeof skyFrame>

class Background extends T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  private table=new Float32Array(RAY_COLUMNS*RAY_ROWS)
  private lastRadius=-1
  private startTime=0
  private art:Art
  constructor(art: Art) {
    const uniforms = {
      ...observerUniforms(),geodesics:value<T.DataTexture|null>(null),nucleusSky:value<T.DataTexture|null>(null),
      diskEast:value(diskPole.clone().cross(NORTH_POLE).normalize()),diskPole:value(diskPole),diskTime:value(0),
      holeRadius:value(0),holeDirection:value(v3()),holeBlend:value(0),
      cameraRotation: value(new T.Matrix3()), inverseProjection: value(new T.Matrix4()), earthDir: value(v3()), sunDir: value(v3()), sunFromEarth: value(sun.position.clone().normalize()),
      altitude: value(0), earthSize: value(1), sunLight: value(1), sunSize: value(0), clockTime: value(0), galacticLight: value(1), starsOpacity: value(0), field: value(0),
      gmst: value(GMST), siteUp: value(UP), east: value(EAST), north: value(NORTH), padForward: value(LAUNCH_FORWARD), padRight: value(LAUNCH_RIGHT), siteOffset: value(new T.Vector2()),
      nightMap: value(art.night), cloudMap: value(art.clouds), dawn: value(art.dawn), pad: value(art.pad), kennedy: value(art.kennedy), cape: value(art.cape), earthMap: value(art.earth), deepSky: value(art.deepSky), noiseMap: value(art.noise)
    }
    super(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, defines:{RAY_COUNT:RAY_COLUMNS,MAX_PHI_STEP:RAY_SAMPLES,STEP_PHI:ANGLE_STEP},vertexShader:skyVertex,fragmentShader:optics+skyFragment.replace('// SCHWARZSCHILD',lens), depthWrite: false, depthTest: false }))
    this.art=art
    uniforms.geodesics.value=new T.DataTexture(this.table,RAY_COLUMNS,RAY_ROWS,T.RedFormat,T.FloatType)
    this.frustumCulled = false
    this.renderOrder = -100
  }

  advance(f: Mission, camera: T.PerspectiveCamera, t: number, sky: SkyFrame) {
    const u = this.material.uniforms
    setObserver(u,sky)
    u.holeBlend.value=sky.holeBlend
    if(sky.holeBlend>0){
      u.nucleusSky.value??=distantSky(this.art.redshift)
      u.holeDirection.value.copy(sky.holeDirection)
      u.holeRadius.value=sky.holeRadius
      if(this.lastRadius<0||f.met<this.startTime)this.startTime=f.met
      u.diskTime.value=(f.met-this.startTime)*2*C/sgrA.radius
      if(this.lastRadius!==sky.holeRadius){
        traceSky(sky.holeRadius,this.table)
        u.geodesics.value.needsUpdate=true
        this.lastRadius=sky.holeRadius
      }
    }
    else this.lastRadius=-1
    const toSun = sun.position.clone().sub(f.position)
    u.earthSize.value = sky.earthSize
    u.earthDir.value.copy(sky.earthDir)
    u.sunSize.value = sun.radius / toSun.length()
    u.sunLight.value = Math.min(1, Math.pow(u.sunSize.value / .0015, .62))
    u.sunDir.value.copy(toSun.normalize())
    u.altitude.value = Math.max(.001, sky.h)
    u.cameraRotation.value.setFromMatrix4(camera.matrixWorld)
    u.inverseProjection.value.copy(camera.projectionMatrixInverse)
    const spin=(OMEGA*f.met)%(2*Math.PI), fixed=f.position.clone().applyAxisAngle(NORTH_POLE,-spin)
    u.gmst.value=GMST+spin
    u.siteOffset.value.set(fixed.dot(EAST),fixed.dot(NORTH))
    for(const [name,axis] of [['east',EAST],['north',NORTH],['siteUp',UP],['padRight',LAUNCH_RIGHT],['padForward',LAUNCH_FORWARD]] as const)u[name].value=axis.clone().applyAxisAngle(NORTH_POLE,spin)
    u.clockTime.value = t
    u.galacticLight.value = sky.galacticLight
    u.starsOpacity.value = sky.starLight
    u.field.value = smooth(.7, 3, (f.warp?.speed??0) / C)
  }
}

function sources(data: Float32Array, kind: 'STARS' | 'LOCAL' | 'DISTANT') {
  const star = kind === 'STARS', geom = new T.BufferGeometry()
  const attributes = new T.InterleavedBuffer(data, star ? 5 : 4)
  geom.setAttribute('position', new T.InterleavedBufferAttribute(attributes, 3, 0))
  geom.setAttribute('magnitude', new T.InterleavedBufferAttribute(attributes, 1, 3))
  geom.setAttribute('colorIndex', new T.InterleavedBufferAttribute(attributes, 1, star ? 4 : 3))
  const uniforms = { ...observerUniforms(), observer: value(v3()), earthDir: value(v3()), earthSize: value(1), strength: value(0), pixelDensity: value(1) }
  const material = new T.ShaderMaterial({ uniforms, defines: { [kind]: 1 }, vertexShader: optics+sourceVertex, fragmentShader: sourceFragment, transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false })
  const points = new T.Points(geom, material)
  points.frustumCulled = false
  points.renderOrder = -76
  return points
}

function radiantTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const g = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, alpha] of [[0, 1], [.12, .67], [.26, .29], [.48, .09], [1, 0]]) g.addColorStop(r, 'rgba(255,255,255,' + alpha + ')')
  context.fillStyle = g
  context.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
export const glowTexture = radiantTexture()
export function flare(color: string) {
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowTexture, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false }))
  return sprite
}

const sphere = new T.SphereGeometry(1, 128, 80)
class Globe {
  body: Body
  ball: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  halo: T.Sprite
  ring?: T.Mesh<T.RingGeometry, T.ShaderMaterial>
  radius = 0
  rotation:ReturnType<typeof orientation>

  constructor(body: Body, art: Art, scene: T.Scene) {
    this.body = body
    this.rotation=orientation(body)
    const {pole}=this.rotation
    const albedo=body===moon?art.moon:body.kind==='star'?art.Sun:art[body.name as 'Mercury'|'Venus'|'Mars'|'Jupiter'|'Saturn'|'Uranus'|'Neptune'|'Pluto']
    const uniforms = { ...observerUniforms(),lightDir: value(v3()), baseColor: value(new T.Color(body.color)), polarAxis: value(pole), albedo: value(albedo), noiseMap: value(art.noise), time: value(0), opacity: value(1), bodyCenter: value(v3()), worldRadius: value(1) }
    const type = body === moon ? 'MOON' : body === saturn ? 'SATURN' : body === sun ? 'SOLAR' : body === ross ? 'DWARF' : body.kind==='star'?'STAR':body.name==='Pluto'?'PLUTO':'PLANET'
    const material = new T.ShaderMaterial({ uniforms, defines: { [type]: 1 }, vertexShader: optics+surfaceVertex, fragmentShader: planetFragment, transparent: true })
    this.ball = new T.Mesh(sphere, material)
    this.ball.frustumCulled=false
    this.ball.renderOrder = -45
    this.ball.quaternion.copy(this.rotation.base)
    if (body === saturn) {
      this.ball.scale.y = .902
      this.ring = new T.Mesh(new T.RingGeometry(1.22, 2.32, 224, 2), new T.ShaderMaterial({ uniforms, transparent: true, side: T.DoubleSide, depthWrite: false, vertexShader: optics+surfaceVertex, fragmentShader: ringFragment }))
      this.ring.quaternion.setFromUnitVectors(NORTH_POLE, pole)
      this.ring.frustumCulled=false
      this.ring.renderOrder = -44
      scene.add(this.ring)
    }
    this.halo = flare(body.color)
    this.halo.renderOrder = -46
    scene.add(this.ball, this.halo)
  }

  advance(f: Mission, sky: SkyFrame, t: number, pixels: number) {
    const d = f.focus===this.body?f.motion.x.clone().negate():this.body.position.clone().sub(f.position), distance = d.length(), dir = d.normalize()
    const apparent = this.body.radius / distance
    const behind = dir.dot(sky.earthDir) > 0 && v3().crossVectors(dir, sky.earthDir).length() < sky.earthSize
    const visible = !behind && (this.body === moon || sky.h > 10)
    const radius = apparent * 300
    const opacity = this.body === moon ? .5 + .5 * sky.starLight : sky.starLight
    this.radius = apparent
    this.ball.visible = visible && apparent * pixels > .34 && (this.body!==sun||apparent>.011)
    if(this.ball.visible)this.ball.quaternion.setFromAxisAngle(this.rotation.pole,this.rotation.spin*f.met).multiply(this.rotation.base)
    this.ball.position.copy(dir).multiplyScalar(300)
    this.ball.scale.set(radius, radius * (this.ring ? .902 : 1), radius)
    const u = this.ball.material.uniforms
    setObserver(u,sky)
    u.lightDir.value.copy(sun.position).sub(this.body.position).normalize()
    u.worldRadius.value = radius
    u.bodyCenter.value.copy(this.ball.position)
    u.time.value = t
    u.opacity.value = opacity
    if (this.ring) {
      this.ring.visible = this.ball.visible
      this.ring.position.copy(this.ball.position)
      this.ring.scale.setScalar(radius)
    }
    const red = this.body.kind==='star'&&this.body!==sun
    this.halo.visible = visible && this.body!==sun && (red ? apparent > 1e-8 : apparent > .000001)
    if(!this.halo.visible)return
    const apparentRay=sky.warpRatio>.001?projectWarpSource(dir,sky.warpAxis,sky.warpRatio,sky.warpTable.image.data as Float32Array):boostRay(dir,sky.local.beta)
    if(!apparentRay){this.halo.visible=false;return}
    this.halo.position.copy(apparentRay.ray).multiplyScalar(300)
    this.halo.scale.setScalar(red ? Math.max(6.2 * radius, 3700 / pixels) : 1820 / pixels).divideScalar(Math.max(.1,apparentRay.frequency))
    this.halo.material.opacity = opacity * (red ? 1.36 : smooth(.000001, .00006, apparent) * .63 * (1 - smooth(.0003, .001, apparent)))
  }
}

function galaxy(body: Body, art: Art) {
  const isM31 = body === m31
  const mat = new T.ShaderMaterial({
    uniforms: { ...observerUniforms(),diskMap: value(isM31 ? art.m31 : body===m33?art.m33:art.galaxy), opacity: value(0) }, defines: isM31 ? { M31: 1 } : body===m33?{M33:1}:{},
    vertexShader: optics+surfaceVertex, fragmentShader: galaxyFragment, side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false
  })
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2,64,64), mat)
  const axis = body.position.clone().normalize()
  if (body === milkyWay) plane.quaternion.setFromUnitVectors(NORTH_POLE, GALACTIC_POLE)
  else {
    const east = v3().crossVectors(NORTH_POLE, axis).normalize(), north = v3().crossVectors(axis, east)
    const pa = (isM31 ? 37.7 : 23) * RAD
    const major = north.multiplyScalar(Math.cos(pa)).addScaledVector(east, Math.sin(pa))
    const normal = axis.negate().applyAxisAngle(major, (isM31 ? 77.7 : 54) * RAD)
    plane.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(major, v3().crossVectors(normal, major), normal))
  }
  plane.frustumCulled=false
  plane.renderOrder = -69
  return { body, plane }
}

export class Space {
  scene = new T.Scene()
  sky: Background
  points: ReturnType<typeof sources>[]
  globes: Globe[]
  private destinationStar?:Globe
  private art:Art
  disks: ReturnType<typeof galaxy>[]

  constructor(art: Art) {
    this.art=art
    this.sky = new Background(art)
    const local = new Float32Array(nearby.flatMap(body => [...body.position.clone().sub(sun.position).divideScalar(1e6 * PC).toArray(), 0]))
    this.points = [sources(art.stars, 'STARS'), sources(local, 'LOCAL'), sources(art.redshift, 'DISTANT')]
    this.globes = [...solarBodies.slice(1), ross].map(body => new Globe(body, art, this.scene))
    this.disks = [m31, milkyWay, m33].map(body => galaxy(body, art))
    this.scene.add(this.sky, ...this.points, ...this.disks.map(g => g.plane))
  }

  update(f: Mission, camera: T.PerspectiveCamera, t: number, density: number, pixels: number) {
    const sky = skyFrame(f,this.art.warp)
    this.sky.advance(f, camera, t, sky)
    const destination=f.target.target
    if(destination.kind==='star'&&destination!==sun&&destination!==ross&&this.destinationStar?.body.source!==destination.source){
      if(this.destinationStar){
        this.scene.remove(this.destinationStar.ball,this.destinationStar.halo)
        this.destinationStar.ball.material.dispose()
        this.destinationStar.halo.material.dispose()
      }
      // HYG omits radii. One solar radius is used solely for the approach marker and the stand-off distance.
      this.destinationStar=new Globe({...destination,radius:sun.radius},this.art,this.scene)
    }
    this.destinationStar?.advance(f,sky,t,pixels)
    for (const globe of this.globes) globe.advance(f, sky, t, pixels)
    const distance = f.position.length() / LY
    const weights = [1 - smooth(810, 30000, distance), smooth(1100, 32000, distance), .072 + smooth(2100, 29000, distance) * .92]
    this.points.forEach((points, i) => {
      const u = points.material.uniforms
      setObserver(u,sky)
      points.visible = sky.starLight * weights[i] > .005
      if (!points.visible) return
      u.observer.value.copy(f.position)
      if(i!==2)u.observer.value.sub(sun.position)
      u.observer.value.divideScalar(i ? 1e6 * PC : PC)
      u.earthDir.value.copy(sky.earthDir)
      u.earthSize.value = sky.earthSize
      u.strength.value = weights[i] * sky.starLight * (1-sky.holeBlend)
      u.pixelDensity.value = density
    })
    for (const { plane, body } of this.disks) {
      setObserver(plane.material.uniforms,sky)
      const offset = body.position.clone().sub(f.position)
      const scale = 1700 / offset.length()
      plane.position.copy(offset.multiplyScalar(scale))
      plane.scale.setScalar(body.radius * scale)
      const blocked = plane.position.dot(sky.earthDir) > 0 && v3().crossVectors(plane.position, sky.earthDir).length() < 1700 * sky.earthSize
      const emission = body === milkyWay ? smooth(3300, 40000, distance) : .29 + .71 * smooth(1800, 210000, distance)
      plane.material.uniforms.opacity.value = clamp(emission * sky.starLight * (1-sky.holeBlend))
      plane.visible = !blocked && plane.material.uniforms.opacity.value > .005
    }
  }
}
