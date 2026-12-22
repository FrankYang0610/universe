import * as T from 'three'
import { clamp, smooth } from '../flight/universe.ts'
import type { Mission } from '../flight/mission.ts'
import type { Art } from './assets.ts'

export const displays = ['Engines', 'Flight', 'Navigation'] as const
export type Display = typeof displays[number]
type Corner = [number, number]
const panels: Record<Display, [Corner, Corner, Corner, Corner]> = {
  Engines: [[299,631],[568,631],[564,888],[292,888]],
  Flight: [[666,616],[1007,616],[1009,892],[664,892]],
  Navigation: [[1106,631],[1370,631],[1380,888],[1109,888]]
}

export function deckLayout(aspect: number) {
  const top = clamp(.598 + (1.7 - aspect) * .034, .564, .623)
  const span = Math.max(1.008, 1.55 / aspect)
  return { top, span }
}

function location(a: number, b: number, aspect: number, offset = 0) {
  const { top, span } = deckLayout(aspect)
  const x = .5 + (a / 1672 - .5) * span
  const y = b < 536 ? top + (b / 536 - 1) * (top + .02) : top + (b - 536) / 405 * (1.007 - top)
  // Vary the real depth of the canopy rails, curved brow and recessed dashboard.
  const depth = 1 - .25 * Math.pow(Math.abs(a / 836 - 1), 3) - .145 * Math.exp(-Math.pow((b - 562) / 41, 2)) - .08 * Math.max(0, (510 - b) / 510) - offset
  return [(2*x-1) * aspect * depth, (1-2*y) * depth, -depth]
}

export class Cockpit {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(90,1,.02,5)
  surfaces: Record<Display, HTMLCanvasElement> = { Engines: document.createElement('canvas'), Flight: document.createElement('canvas'), Navigation: document.createElement('canvas') }
  textures: T.CanvasTexture[] = []
  panels: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  hull: T.Mesh<T.PlaneGeometry,T.ShaderMaterial>

  constructor(art: Art) {
    const material = new T.ShaderMaterial({
      uniforms: { cockpit: {value:art.cockpit}, light: {value:1}, heat: {value:0}, blue: {value:0}, alpha: {value:1} },
      transparent:true, depthWrite:true,
      vertexShader:'varying vec2 tex; void main(){ tex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        uniform sampler2D cockpit;
        uniform float light, heat, blue, alpha;
        varying vec2 tex;
        void main(){
          vec4 c = texture2D(cockpit,tex);
          if(c.a < .02) discard;
          float lamp = max(smoothstep(.54, .9, c.r) * (1. - smoothstep(.05,.53,c.b)), smoothstep(.74,.99,c.g)*.63);
          vec3 metal = c.rgb * mix(vec3(.49,.57,.72),vec3(1.,1.,1.),light);
          metal += vec3(.95,.45,.13)*heat*(.21+.79*abs(tex.x-.5))*c.r;
          metal += vec3(.01,.39,1.)*blue*c.b*(.42+.5*tex.y);
          gl_FragColor = vec4(mix(metal,c.rgb,lamp),c.a*alpha);
        }`
    })
    this.hull = new T.Mesh(new T.PlaneGeometry(1,1,120,100),material)
    this.hull.renderOrder = 1
    this.hull.frustumCulled = false
    this.scene.add(this.hull)
    for (const name of displays) {
      const canvas = this.surfaces[name]
      canvas.width = name === 'Flight' ? 812 : 650
      canvas.height = 640
      const tex = new T.CanvasTexture(canvas)
      tex.colorSpace = T.SRGBColorSpace
      tex.minFilter = T.LinearFilter
      tex.generateMipmaps = false
      this.textures.push(tex)
      const panel = new T.Mesh(new T.PlaneGeometry(1,1,20,20), new T.MeshBasicMaterial({map:tex, transparent:true, toneMapped:false}))
      panel.renderOrder = 2
      panel.frustumCulled = false
      this.panels.push(panel)
      this.scene.add(panel)
    }
  }

  resize(aspect: number) {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const grid = this.hull.geometry
    for (let i = 0; i < grid.attributes.position.count; i++) {
      const xyz = location(grid.attributes.uv.getX(i) * 1672, (1 - grid.attributes.uv.getY(i)) * 941, aspect)
      grid.attributes.position.setXYZ(i, xyz[0], xyz[1], xyz[2])
    }
    grid.attributes.position.needsUpdate = true
    this.panels.forEach((plane,j) => {
      const p = plane.geometry.attributes.position, uv = plane.geometry.attributes.uv
      const [tl, tr, br, bl] = panels[displays[j]]
      for (let i=0; i<p.count;i++) {
        const u = uv.getX(i), v = uv.getY(i)
        const mix = (k:number) => (tl[k] * (1-u) + tr[k] * u) * v + (bl[k] * (1-u) + br[k] * u) * (1-v)
        const xyz = location(mix(0), mix(1), aspect, .003)
        p.setXYZ(i, xyz[0], xyz[1], xyz[2])
      }
      p.needsUpdate = true
    })
  }

  setPan(pixels:number) {
    this.camera.projectionMatrix.elements[8]=2*pixels*deckLayout(this.camera.aspect).span/1672
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
  }

  render(renderer:T.WebGLRenderer, f:Mission, t:number, kick:number, field:number) {
    const alpha=1
    const u = this.hull.material.uniforms
    u.light.value = 1 - smooth(5, 158, f.altitude)
    u.heat.value = kick * (.32 + .09 * Math.sin(t * 27.))
    u.blue.value = field * (.8 + .09 * Math.sin(t * 9.1))
    u.alpha.value = alpha
    this.panels.forEach(mesh => mesh.material.opacity = alpha)
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}
