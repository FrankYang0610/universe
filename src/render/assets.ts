import { ANGLES, SPEEDS, unpackWarpTable } from '../flight/warpLight.ts'
import { DataTexture, FloatType, RGBAFormat, LinearFilter, RedFormat, RepeatWrapping, Texture, TextureLoader, UnsignedByteType } from 'three'

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// This texture is sampled only for material detail, ocean ripples and vapour. Catalogue vertices are never randomized.
function noiseTexture() {
  const random = randomStream(3761)
  const texture = new DataTexture(Uint8Array.from({ length: 65536 }, () => Math.floor(random() * 256)), 256, 256, RedFormat, UnsignedByteType)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

const files = {
  cockpit: 'cockpit.png', gantry: 'gantry.png', dawn: 'spaceport.png', pad: 'pad.jpg', cape: 'cape.jpg', kennedy: 'kennedy.jpg',
  night: 'earth_nightmap.jpg', clouds: 'earth_clouds.jpg', Mercury:'mercury.jpg', Venus:'venus_atmosphere.jpg', Mars:'mars.jpg', Jupiter:'jupiter.jpg', Saturn:'saturn.jpg', Uranus:'uranus.jpg', Neptune:'neptune.jpg', Pluto:'pluto.jpg', Sun:'sun.jpg',
  m31: 'andromeda.webp', m33: 'triangulum.jpg', galaxy: 'milky-way.webp', earth: 'earth.jpg', moon: 'moon.jpg', deepSky: 'galactic-sky.webp'
}
export type Art = Record<keyof typeof files, Texture> & { noise: DataTexture, warp:DataTexture, stars: Float32Array, redshift: Float32Array }
export async function loadAssets(update: (progress: number) => void): Promise<Art> {
  const loader = new TextureLoader()
  const art = { noise: noiseTexture() } as Art
  let done = 0
  const tick = () => update(++done / (Object.keys(files).length + 3))
  const images = (Object.keys(files) as (keyof typeof files)[]).map(async key => {
    const texture = await loader.loadAsync('./textures/' + files[key])
    if (!['cockpit','gantry','dawn','pad','cape','kennedy','m31','m33','galaxy'].includes(key)) texture.wrapS = RepeatWrapping
    if (['pad', 'kennedy', 'cape'].includes(key)) texture.anisotropy = 8
    art[key] = texture
    tick()
  })
  const read = async (file: string, stride: number) => {
    const result = await fetch('./catalog/' + file)
    if (!result.ok) throw Error('Missing star catalogue ' + file)
    const points = new Float32Array(await result.arrayBuffer())
    if (!points.length || points.length % stride) throw Error('Invalid catalogue ' + file)
    tick()
    return points
  }
  const warp=async()=>{
    const response=await fetch('./warp.bin')
    if(!response.ok)throw new Error('Missing warp rays')
    const data=unpackWarpTable(await response.arrayBuffer())
    art.warp=new DataTexture(data,ANGLES+1,SPEEDS+1,RGBAFormat,FloatType)
    art.warp.needsUpdate=true
    tick()
  }
  await Promise.all([...images, warp(), read('hyg.bin', 5).then(data => { art.stars = data }), read('2mrs.bin', 4).then(data => { art.redshift = data })])
  return art
}
