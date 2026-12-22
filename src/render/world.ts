import * as T from 'three'
import { attitude, C, clamp, damp, forward, smooth } from '../flight/universe.ts'
import type { Mission } from '../flight/mission.ts'
import { randomStream, type Art } from './assets.ts'
import { Cockpit, deckLayout } from './cockpit.ts'
import { Space } from './space.ts'
import { LaunchSite } from './pad.ts'

export type ViewMode = 'cockpit' | 'forward' | 'aft'

class DriveField {
  scene = new T.Scene()
  streaks: T.LineSegments<T.BufferGeometry, T.ShaderMaterial>
  age = 0
  constructor() {
    const random = randomStream(23452)
    const seeds: number[] = [], endpoints: number[] = []
    // These are optics of the fictional drive. The actual catalogue stays in the inertial frame.
    for (let i=0;i<1860;i++) {
      const theta = random() * 2 * Math.PI, r = .6 + 18 * random() ** .73
      const start = [Math.cos(theta) * r, Math.sin(theta) * r, random()]
      seeds.push(...start, ...start)
      endpoints.push(0, 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
    g.setAttribute('end', new T.Float32BufferAttribute(endpoints, 1))
    const m = new T.ShaderMaterial({
      uniforms: { age: {value:0}, power:{value:0} }, transparent: true, depthTest:false, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`
        uniform float age, power;
        attribute float end;
        varying vec4 tint;
        void main() {
          float s = fract(position.z - age * (.44 + .36 * fract(position.x)));
          float z = .32 + 61. * s + end * power * (1.1 + 4.7 * fract(position.y));
          float brightness = (1. - smoothstep(.44, 1., s)) * smoothstep(.0,.09,s);
          tint = vec4(mix(vec3(.42,.64,1.), vec3(1.,.93,.79), pow(fract(position.x * 156.), 5.)), brightness * power * (1.-end) * .86);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -z, 1.);
        }`,
      fragmentShader:'varying vec4 tint;void main(){gl_FragColor=tint;}'
    })
    this.streaks = new T.LineSegments(g,m)
    this.streaks.frustumCulled = false
    this.scene.add(this.streaks)
  }
  render(renderer:T.WebGLRenderer, cam:T.PerspectiveCamera, f:Mission, power:number, dt:number) {
    if (power < .001) return
    this.age += dt * (.18 + power * .73)
    this.streaks.material.uniforms.age.value = this.age
    this.streaks.material.uniforms.power.value = power
    this.streaks.quaternion.copy(attitude(f.heading, f.pitch, 0))
    renderer.render(this.scene, cam)
  }
}

export class World {
  renderer: T.WebGLRenderer
  camera = new T.PerspectiveCamera(60,1,.02,12000)
  cockpit: Cockpit
  space: Space
  pad: LaunchSite
  field = new DriveField()
  view: ViewMode = 'cockpit'
  width = 1
  height = 1
  center = .36
  focal = 1
  time = 0
  density = 1
  yaw = 0
  pitch = 0
  looking = false
  power = 0
  reduceMotion = false

  constructor(canvas: HTMLCanvasElement, art: Art) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance', alpha:false })
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x020309)
    this.space = new Space(art)
    this.pad = new LaunchSite(art)
    this.cockpit = new Cockpit(art)
    this.resize()
  }

  resize() {
    this.width = innerWidth
    this.height = innerHeight
    this.density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (this.width*this.height)))
    this.renderer.setPixelRatio(this.density)
    this.renderer.setSize(this.width,this.height,false)
    this.cockpit.resize(this.width/this.height)
  }

  resetView() { this.yaw = this.pitch = 0; this.looking = false; this.view = 'cockpit' }

  render(f: Mission, dt: number) {
    this.time += dt
    const { camera, renderer, time:t } = this
    const aspect = this.width / this.height, cockpit = this.view === 'cockpit'
    const kick = this.reduceMotion ? 0 : f.thrust * (1 - .67 * smooth(.08, 8, f.altitude)) + .15 * smooth(8, 30, f.q)
    const warp = f.phase === 'cruise' ? smooth(.72, 5, f.speed / C) * (.49 + .51 * smooth(0, 9, Math.log10(f.speed/C + 1))) : 0
    this.power = damp(this.power, warp, 2.4, dt)
    if (!this.looking) {
      this.yaw = damp(this.yaw, 0, 7.8, dt)
      this.pitch = damp(this.pitch, 0, 7.8, dt)
    }
    const aft = this.view === 'aft'
    const jitter = kick * (.09 * Math.sin(70*t) + .058 * Math.sin(113*t))
    camera.quaternion.copy(attitude(f.heading + this.yaw + (aft ? 180 : 0) + jitter, (aft ? -f.pitch : f.pitch) + this.pitch + .13*kick*Math.sin(t*89.4), aft ? -f.bank : f.bank))
    // Keep the pad horizon low, then move the optical axis to the centre of the clear canopy for close passes.
    this.center = cockpit ? deckLayout(aspect).top * (.616 - .079*smooth(110,2200,f.altitude)) : .5
    const tan = clamp(1.008 / aspect, .41, .879) * (1 + (this.reduceMotion ? 0 : .054) * this.power)
    this.focal = this.height / (2 * tan)
    camera.aspect = aspect
    camera.fov = 2 * Math.atan(tan) * 180 / Math.PI
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9] = 2*this.center - 1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    renderer.clear()
    this.space.update(f,camera,t,this.density,this.focal)
    renderer.render(this.space.scene,camera)
    this.pad.render(renderer,camera,f,t,this.density*this.focal)
    this.field.render(renderer,camera,f,this.power * (this.reduceMotion ? .12 : 1),dt)
    if (cockpit) this.cockpit.render(renderer,f,t,kick,this.power)
  }

  project(vector: T.Vector3) {
    const local = vector.clone().applyQuaternion(this.camera.quaternion.clone().invert())
    const z = Math.max(.00001, -local.z)
    return { x:this.width/2 + local.x*this.focal/z, y:this.center*this.height - local.y*this.focal/z, behind:local.z >= 0 }
  }

  nose(f:Mission) { return this.project(forward(f.heading, f.pitch)) }
}
