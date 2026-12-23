import { detailTank, facility, GroundContact, handrail } from './padDetails.ts'
import { OMEGA } from '../flight/spacetime.ts'
import * as T from 'three'
import { CABIN_KM, LAUNCH_FORWARD, LAUNCH_RIGHT, NORTH_POLE, PAD, smooth, UP } from '../flight/universe.ts'
import type { Mission } from '../flight/mission.ts'
import { randomStream, type Art } from './assets.ts'
import { flare, glowTexture } from './space.ts'
import vaporVertex from './shaders/vapor.vert.glsl?raw'
import vaporFragment from './shaders/vapor.frag.glsl?raw'

const V = T.Vector3
type Point = [number, number, number]
const axis = new V(0, 1, 0), white = 0xdcd9d1, navy = 0x4b505c, steel = 0x8b8c8b, red = 0xb52f19, safety = 0xdb9020

// Build the working pad in metres in a local east-facing frame. Batch identical metalwork into single draws.
class Yard {
  batches: { matrix: T.Matrix4, color: T.Color }[][] = [[], [], [], []]
  lights: { pos: Point, size: number, type: number }[] = []
  random = randomStream(7714)
  ground = new GroundContact()
  add(shape: number, position: Point, dims: Point, color: number, rotation = new T.Quaternion()) {
    this.batches[shape].push({ matrix: new T.Matrix4().compose(new V(...position), rotation, new V(...dims)), color: new T.Color(color) })
  }
  box(position: Point, dims: Point, color: number) { this.add(0, position, dims, color) }
  tube(a: Point, b: Point, diameter: number, color: number) {
    const start = new V(...a), end = new V(...b), dir = end.clone().sub(start)
    const rotation = new T.Quaternion().setFromUnitVectors(axis, dir.clone().normalize())
    this.add(1, start.lerp(end, .5).toArray(), [diameter, dir.length(), diameter], color, rotation)
  }
  lamp(pos: Point, size: number, type = 0) { this.lights.push({ pos, size, type }) }
  tower(x: number, z: number, height: number, width: number) {
    this.ground.mast(x,z,height,width)
    const count = Math.round(height / 7)
    const corner = (i: number, j: number): Point => [x + (j % 4 === 0 || j % 4 === 3 ? -1 : 1) * width * .5, height * i / count, z + (j % 4 < 2 ? -1 : 1) * width * .5]
    for (let i = 0; i < count; i++) {
      const color = Math.floor((i + 2) / 4) % 2 ? white : red
      for (let j = 0; j < 4; j++) {
        this.tube(corner(i, j), corner(i + 1, j), .26, color)
        this.tube(corner(i, j), corner(i, j + 1), .15, color)
        this.tube(corner(i, j), corner(i + 1, j + 1), .18, color)
        this.tube(corner(i + 1, j), corner(i, j + 1), .115, color)
      }
      if ((count - i) % 5 === 0 || i === count - 1) {
        const h = height * (i + 1) / count
        this.box([x, h, z], [width * 1.6, .54, width * 1.6], navy)
        for (const side of [-1,1]) {
          for (const lift of [.82,1.48]) {
            this.box([x+side*width*.8,h+lift,z],[.12,.13,width*1.6],safety)
            this.box([x,h+lift,z+side*width*.8],[width*1.6,.13,.12],safety)
          }
          for(let k=-3;k<=3;k++) {
            this.box([x+width*.26*k,h+.79,z+side*width*.8],[.09,1.53,.09],steel)
            this.box([x+side*width*.8,h+.79,z+width*.26*k],[.09,1.53,.09],steel)
          }
        }
        this.lamp([x + width * .52, h + .8, z + width], 3, 0)
      }
    }
    this.tube([x, 0, z], [x, height + 3, z], .67, 0x656466)
    this.tube([x, height, z], [x, height + 22, z], 1.5, white)
    this.tube([x, height + 22, z], [x, height + 25, z], .38, steel)
    this.lamp([x, height + 25.1, z], 5.2, 1)
    this.lamp([x, height + .6, z + width * .87], 3.4, 1)
    for (const sign of [-1, 1]) this.tube([x, height * .77, z], [x + sign * 48, 0, z - 32], .065, navy)
  }
  storage(x: number, z: number, r: number, h: number) {
    this.ground.tank(x,z,r,h)
    detailTank(this,x,z,r,h)
    this.add(2, [x, h, z], [r * 2, r * 1.93, r * 2], white)
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, dx = x + Math.cos(a) * r * .86, dz = z + Math.sin(a) * r * .86
      this.tube([dx, .2, dz], [dx, h, dz], r * .079, steel)
      this.tube([dx, .4, dz], [x + Math.cos(a + .524) * r * .86, h * .65, z + Math.sin(a + .524) * r * .86], .34, navy)
    }
    this.tube([x, h, z], [x, h + r + 1.2, z], 1.88, navy)
    this.lamp([x, h + r + 1.4, z], 4.6, 1)
    this.lamp([x + r * .69, h * .63, z + r * .92], 5)
  }
  waterTower(x: number, z: number) {
    const h = 68, r = 13.9
    this.ground.tank(x,z,r,h)
    for(const y of [h-3.5,h+5.8])handrail(this,x,y,z,r*1.025,32)
    for(const y of [18,38,58])handrail(this,x,y,z,r-2.7,32)
    this.add(2, [x,h,z], [2*r,19,2*r], white)
    this.tube([x,h-2,z],[x,h+5,z], r*2, white)
    this.tube([x,h+5,z],[x,h+5.8,z], r*2+.62, steel)
    this.tube([x,0,z],[x,h,z],4.3,white)
    this.tube([x,h,z],[x,h+13,z],.65,navy)
    this.lamp([x,h+13.1,z],5,1)
    for (let i = 0; i < 10; i++) {
      const point = (j: number, y: number): Point => [x + Math.sin(j * Math.PI / 5) * (r - 3), y, z + Math.cos(j * Math.PI / 5) * (r - 3)]
      this.tube(point(i,0), point(i,h),1.28,white)
      for (let f = 0; f < 3; f++) {
        this.tube(point(i,f*20),point(i+1,f*20+20),.24,steel)
        this.tube(point(i+1,f*20),point(i,f*20+20),.24,steel)
        this.tube(point(i,f*20),point(i+1,f*20),.35,white)
      }
    }
  }
  build(scene: T.Scene) {
    this.ground.finish(scene)
    const geo = [new T.BoxGeometry(), new T.CylinderGeometry(.5, .5, 1, 12), new T.SphereGeometry(.5, 36, 22)]
    const material = new T.MeshStandardMaterial({ roughness: .57, metalness: .18 })
    geo.forEach((g,i) => {
      const instances = new T.InstancedMesh(g, material, this.batches[i].length)
      this.batches[i].forEach(({matrix,color},id) => { instances.setMatrixAt(id, matrix); instances.setColorAt(id,color) })
      instances.frustumCulled = false
      scene.add(instances)
    })
  }
}

export class LaunchSite {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera()
  beacons: T.Sprite[] = []
  groundLights: T.Points
  vapor: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  padRotation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(LAUNCH_RIGHT, UP, LAUNCH_FORWARD.clone().negate())).invert()
  constructor(art: Art) {
    const yard = new Yard()
    yard.tower(121, -192, 112, 5.1)
    yard.tower(-143, -335, 129, 5.9)
    yard.tower(-737, -890, 92, 5.8)
    yard.waterTower(143,-388)
    yard.storage(37,-413,16,22)
    yard.storage(239,-324,15.7,22)
    yard.storage(-174,-374,14.6,21)
    facility(yard,yard.ground,143,-341,98,47)
    facility(yard,yard.ground,285,-277,103,57)
    facility(yard,yard.ground,-135,-332,127,54)
    facility(yard,yard.ground,-4,-422,66,35)
    yard.build(this.scene)
    const lights: number[] = [], colors: number[] = [], sizes: number[] = []
    for (const lamp of yard.lights) {
      if (lamp.type === 1) {
        const beacon = flare('#ff250c')
        beacon.position.set(...lamp.pos)
        beacon.scale.setScalar(lamp.size)
        this.beacons.push(beacon)
        this.scene.add(beacon)
      } else {
        lights.push(...lamp.pos)
        colors.push(...(lamp.type === 2 ? [1, .976, .898] : [1, .572, .157]))
        sizes.push(lamp.size)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(lights, 3))
    g.setAttribute('radiance', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('size', new T.Float32BufferAttribute(sizes, 1))
    const mat = new T.ShaderMaterial({
      uniforms: { point: { value: glowTexture }, pixels: { value: 790 } }, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
      vertexShader: 'attribute vec3 radiance; attribute float size; varying vec3 vColor; uniform float pixels; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); vColor = radiance; gl_Position = projectionMatrix * v; gl_PointSize = clamp(pixels * size / (-v.z), 2., 42.); }',
      fragmentShader: 'uniform sampler2D point; varying vec3 vColor; void main(){ float a = texture2D(point,gl_PointCoord).a; gl_FragColor=vec4(vColor * 1.38 + pow(a, 5.) * .64,a); }'
    })
    this.groundLights = new T.Points(g, mat)
    this.scene.add(this.groundLights)
    this.scene.add(new T.HemisphereLight(0xb4c5db, 0x695a48, 1.43))
    const sunrise = new T.DirectionalLight(0xffc07a, 4.65)
    sunrise.position.set(.68,.21,-.77)
    const fill = new T.DirectionalLight(0xb0caf0,.55)
    fill.position.set(-.6,.52,.87)
    this.scene.add(sunrise,fill)
    this.scene.fog = new T.FogExp2(0xe3b195, .00061)

    // Project the gantry texture onto an angled service bay, preserving the surveyed camera perspective at liftoff.
    const rack = new T.PlaneGeometry(1,1,40,10)
    const pos = rack.getAttribute('position')
    for (let i=0;i<pos.count;i++) {
      const a = pos.getX(i), b = pos.getY(i)
      const z = -57 - Math.max(0, a-.05)*22 + Math.max(0, .13-Math.abs(a+.05))*18
      pos.setXYZ(i, (-40.5 + a * 27.6) * -z / 57, 85 + (-19 + b * 82.8) * -z / 57, z)
    }
    rack.computeVertexNormals()
    art.gantry.colorSpace = T.SRGBColorSpace
    const gantry = new T.Mesh(rack, new T.MeshBasicMaterial({ map: art.gantry, alphaTest: .25, side: T.DoubleSide }))
    this.scene.add(gantry)
    for (const x of [-50.95,-38.23]) {
      const beacon = flare('#ff2208')
      beacon.position.set(x,101.1,-56.75)
      beacon.scale.setScalar(3.8)
      this.beacons.push(beacon)
      this.scene.add(beacon)
    }
    const quad = new T.PlaneGeometry(1,1)
    const plume = new T.InstancedBufferGeometry()
    plume.index = quad.index
    plume.setAttribute('position', quad.attributes.position)
    plume.setAttribute('uv',quad.attributes.uv)
    const seeds = new Float32Array(4*144)
    for (let i = 0; i<seeds.length;i++) seeds[i] = yard.random()
    plume.setAttribute('seed', new T.InstancedBufferAttribute(seeds,4))
    plume.instanceCount = seeds.length/4
    const vapor = new T.ShaderMaterial({ uniforms: { noiseMap: {value: art.noise}, clockTime: {value: 0}, exhaust: {value: 0} }, transparent: true, depthWrite: false, vertexShader: vaporVertex, fragmentShader: vaporFragment })
    this.vapor = new T.Mesh(plume,vapor)
    this.vapor.frustumCulled = false
    this.vapor.renderOrder = 10
    this.scene.add(this.vapor)
  }

  render(renderer: T.WebGLRenderer, view: T.PerspectiveCamera, f: Mission, t: number, scale: number) {
    if (f.altitude > 3.2) return
    this.camera.copy(view)
    const rotation=new T.Quaternion().setFromAxisAngle(NORTH_POLE,-f.met*OMEGA)
    this.camera.quaternion.premultiply(rotation).premultiply(this.padRotation)
    this.camera.position.copy(f.position).applyQuaternion(rotation).sub(PAD).applyQuaternion(this.padRotation).multiplyScalar(1000)
    this.camera.position.y += CABIN_KM * 1000
    this.beacons.forEach((beacon, i) => { beacon.material.opacity = .34 + 1.38 * Math.pow(.5 + .5 * Math.cos(4.5 * t + i * .23), 8) })
    this.vapor.material.uniforms.clockTime.value = t
    this.vapor.material.uniforms.exhaust.value = f.thrust * (1 - smooth(.12, .36, f.altitude))
    ;(this.groundLights.material as T.ShaderMaterial).uniforms.pixels.value = scale
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
  }
}
