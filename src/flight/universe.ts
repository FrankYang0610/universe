import { Matrix4, Quaternion, Vector3 } from 'three'
import ephemeris from '../data/solar.json' with { type: 'json' }
import stars from '../data/stars.json' with { type: 'json' }
import galaxies from '../data/galaxies.json' with { type: 'json' }

// Positions are double precision geocentric kilometres in ICRF axes. GPU passes subtract the observer before scaling.
export const RAD = Math.PI / 180, DEG = 180 / Math.PI, C = 299792.458, AU = 149597870.7, LY = C * 31557600, PC = AU * 648000 / Math.PI
export const SOLAR_GM = 132712440041.27942, YEAR = LY / C, SGR_GM = SOLAR_GM * 4.152e6
export const EARTH_R = 6371, SITE_LAT = 28.6084, SITE_LON = -80.6042, CABIN_KM = 0.085
export const EPOCH = ephemeris.epoch
export const GMST = ((280.46061837 + 360.98564736629 * (ephemeris.jd - 2451545)) % 360) * RAD
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (value: number, target: number, rate: number, dt: number) => value + (target - value) * (1 - Math.exp(-rate * dt))
export const wrap = (v: number) => ((v % 360) + 360) % 360
export const signed = (v: number) => wrap(v + 180) - 180
export const NORTH_POLE = new Vector3(0, 0, 1)
export const SATURN_POLE = direction(40.589 / 15, 83.537)
export const GALACTIC_POLE = direction(192.85948 / 15, 27.12825)

export function direction(hours: number, degrees: number) {
  const a = hours * 15 * RAD, d = degrees * RAD
  return new Vector3(Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d), Math.sin(d))
}

export function equatorial(v: Vector3) {
  return { ra: wrap(Math.atan2(v.y, v.x) * DEG) / 15, dec: Math.atan2(v.z, Math.hypot(v.x, v.y)) * DEG }
}

export const UP = direction((GMST * DEG + SITE_LON) / 15, SITE_LAT)
export const EAST = new Vector3().crossVectors(NORTH_POLE, UP).normalize()
export const NORTH = new Vector3().crossVectors(UP, EAST)
export const PAD = UP.clone().multiplyScalar(EARTH_R + CABIN_KM)
export const LAUNCH_HDG = 45
export const LAUNCH_FORWARD = forward(LAUNCH_HDG, 0)
export const LAUNCH_RIGHT = forward(LAUNCH_HDG + 90, 0)

export function forward(heading: number, pitch: number) {
  const h = RAD * heading, p = RAD * pitch
  return NORTH.clone().multiplyScalar(Math.cos(h) * Math.cos(p)).addScaledVector(EAST, Math.sin(h) * Math.cos(p)).addScaledVector(UP, Math.sin(p))
}

export function bearing(vector: Vector3) {
  const east = vector.dot(EAST), north = vector.dot(NORTH)
  return { heading: wrap(Math.atan2(east, north) * DEG), pitch: Math.atan2(vector.dot(UP), Math.hypot(east, north)) * DEG }
}

// Positive roll lowers the starboard side. Away from Earth the inertial launch frame is retained as a stable reference.
export function attitude(heading: number, pitch: number, bank: number) {
  const front = forward(heading, pitch)
  const right = forward(heading + 90, 0).applyAxisAngle(front, RAD * bank)
  const top = new Vector3().crossVectors(right, front)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, top, front.negate()))
}

export type Kind = 'planet' | 'moon' | 'star' | 'galaxy' | 'black hole' | 'waypoint'
export interface Body {
  name: string
  position: Vector3
  kind: Kind
  radius: number
  source: string
  color: string
  magnitude?: number
}

function body(name: string, position: Vector3, kind: Kind, radius: number, source: string, color: string, magnitude?: number): Body {
  return { name, position, kind, radius, source, color, magnitude }
}

const radii = { Sun: 695700, Moon: 1737.4, Mercury: 2439.7, Venus: 6051.8, Mars: 3389.5, Jupiter: 69911, Saturn: 60268, Uranus: 25362, Neptune: 24622, Pluto: 1188.3 }
const colors = { Sun: '#fff0bb', Moon: '#dadad9', Mercury: '#aaa6a5', Venus: '#f9dfa8', Mars: '#e4845b', Jupiter: '#f9cd9f', Saturn: '#ffdea4', Uranus: '#a7eff8', Neptune: '#78a5ff', Pluto: '#c4bdb2' }
export const earth = body('Earth', new Vector3(), 'planet', EARTH_R, 'JPL Horizons · 399', '#56bbff')
export const solarBodies: Body[] = [earth, ...(Object.keys(radii) as Array<keyof typeof radii>).map(name => {
  const entry = ephemeris.vectors[name]
  return body(name, new Vector3().fromArray(entry.km), name === 'Sun' ? 'star' : name === 'Moon' ? 'moon' : 'planet', radii[name], 'JPL Horizons · ' + entry.id, colors[name])
})]
export const sun = solarBodies[1], moon = solarBodies[2], saturn = solarBodies.find(b => b.name === 'Saturn')!
function position(ra: number, dec: number, pc: number) { return direction(ra, dec).multiplyScalar(pc * PC).add(sun.position) }

export const namedStars = stars.map(s => body(s.name, position(s.ra, s.dec, s.pc), 'star', s.name === 'Ross 248' ? 111300 : 0, 'HYG 4.1 · ' + s.id, s.bv > 1.3 ? '#ffc09b' : s.bv > .5 ? '#fff0d2' : '#c3dfff', s.mag))
export const ross = namedStars.find(s => s.name === 'Ross 248')!
// Xu et al. (2022), J2000 equatorial axes at epoch 2020.0. Distance and mass share the GRAVITY 2019 noise-model fit.
export const sgrA = body('Sagittarius A*', position(17 + 45/60 + 40.032863/3600, -29 - 28.24260/3600, 8178), 'black hole', 2 * SGR_GM / C ** 2, 'GRAVITY · Sgr A*', '#ffbf86')
export const milkyWay = body('Milky Way', sgrA.position.clone(), 'galaxy', 53000 * LY, 'GRAVITY · Sgr A*', '#bbd5ff')
export const m31 = body('Andromeda', position(42 / 60 + 44.3 / 3600, 41 + 16 / 60 + 9 / 3600, 779000), 'galaxy', 100000 * LY, 'M31 · Watkins et al. 2013', '#e5dbff')
export const nearby = [milkyWay, m31, ...galaxies.map(g => body(g.name, position(g.ra, g.dec, g.pc), 'galaxy', g.name === 'Triangulum' ? 30000 * LY : 0, 'McConnachie · 2021', '#b2c4ec'))]
export const m33 = nearby.find(b => b.name === 'Triangulum')!
export const beacon = nearby.find(b => b.name === 'KKH98')!
export const GROUP_CENTER = milkyWay.position.clone().lerp(m31.position, .5)
export const GROUP_RADIUS = 5e6 * LY

// Forward ray from inside the mission sphere. The conjugate root avoids cancellation near an outbound crossing.
export function boundaryDistance(origin:Vector3, direction:Vector3) {
  const offset=origin.clone().sub(GROUP_CENTER),radius=offset.length()
  if(radius>=GROUP_RADIUS)return 0
  const b=offset.dot(direction),gap=(GROUP_RADIUS-radius)*(GROUP_RADIUS+radius)
  const root=Math.sqrt(b*b+gap)
  return b>0?gap/(root+b):root-b
}

// Place flyby fixes in space beside the observed centres. This keeps the trajectory clear of the body and the rings.
function flyby(target: Body, from: Vector3, distance: number, side: number, lift: number) {
  const approach = target.position.clone().sub(from).normalize()
  const lateral = new Vector3().crossVectors(approach, UP).normalize()
  const vertical = new Vector3().crossVectors(lateral, approach)
  const offset = lateral.multiplyScalar(side).addScaledVector(vertical, lift).setLength(distance)
  return target.position.clone().add(offset)
}

const moonFix = flyby(moon, PAD, 6600, 1, .26)
const saturnFix = flyby(saturn, moonFix, 348000, -1, -.84)
const rossFix = flyby(ross, saturnFix, 650000, 1, -.15)
const centerFix = flyby(sgrA, rossFix, 8 * sgrA.radius, .9, .36)
const andromedaFix = flyby(m31, centerFix, 177000 * LY, -.7, .9)
const outbound = beacon.position.clone().sub(andromedaFix).normalize()
const exitFix = andromedaFix.clone().addScaledVector(outbound, boundaryDistance(andromedaFix, outbound))
export const exit = body('Local Group exit', exitFix, 'waypoint', 0, 'Mission limit · toward KKH98', '#9dfbcc')
// The clock budget is pilot time at 1×. Only warp has a prescribed coordinate duration.
export type Drive = 'warp' | 'torch'
export interface Leg {
  target: Body
  fix: Vector3
  seconds: number
  drive: Drive
  departureScale: number
  arrivalScale: number
}
export const route: Leg[] = [
  { target: moon, fix: moonFix, seconds: 16, drive: 'warp', departureScale: 8000, arrivalScale: 13000 },
  { target: saturn, fix: saturnFix, seconds: 22, drive: 'warp', departureScale: 12500, arrivalScale: 520000 },
  { target: ross, fix: rossFix, seconds: 30, drive: 'torch', departureScale: 480000, arrivalScale: 1250000 },
  { target: sgrA, fix: centerFix, seconds: 25, drive: 'warp', departureScale: 1800000, arrivalScale: 6 * sgrA.radius },
  { target: m31, fix: andromedaFix, seconds: 34, drive: 'warp', departureScale: 7 * sgrA.radius, arrivalScale: 280000 * LY },
  { target: exit, fix: exitFix, seconds: 18, drive: 'warp', departureScale: 240000 * LY, arrivalScale: 420000 * LY }
]

// Use elapsed Julian years and remaining days, so the clock still ticks between long transfers.
export function clockStamp(seconds:number){
  if(seconds<100*3600)return elapsed(seconds)
  const years=Math.floor(seconds/YEAR),rest=seconds-years*YEAR
  return (years?years+'y ':'')+String(Math.floor(rest/86400)).padStart(3,'0')+'d '+elapsed(rest%86400)
}

export function clockText(seconds: number) {
  return seconds < 100 * 3600 ? elapsed(seconds) : seconds < YEAR ? (seconds/86400).toFixed(3)+' d' : (seconds/YEAR).toFixed(seconds < 1000*YEAR ? 5 : 2)+' yr'
}

export function coordinates(v: Vector3) {
  const { ra, dec } = equatorial(v)
  const seconds = Math.round(ra * 3600) % 86400, arc = Math.round(Math.abs(dec) * 3600)
  const pair = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return { ra: pair(seconds / 3600) + 'h ' + pair(seconds / 60 % 60) + 'm ' + pair(seconds % 60) + 's', dec: (dec < 0 ? '−' : '+') + pair(arc / 3600) + '° ' + pair(arc / 60 % 60) + '′ ' + pair(arc % 60) + '″' }
}

export function magnitude(value: number, digits = 1): string {
  const n = Math.abs(value)
  if (n >= 1e15) return value.toExponential(1).replace('e+', 'E')
  for (const [factor, unit] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'k']] as const) {
    if (n >= factor) return (value / factor).toFixed(digits).replace(/\.0+$/, '') + unit
  }
  return value.toFixed(n < 100 ? digits : 0).replace(/\.0+$/, '')
}

export function range(km: number) {
  if (km >= 1e6 * LY) return (km / LY / 1e6).toFixed(3) + ' Mly'
  if (km >= 1e4 * LY) return (km / LY / 1e3).toFixed(2) + ' kly'
  if (km >= .1 * LY) return (km / LY).toFixed(2) + ' ly'
  if (km > AU / 10) return magnitude(km / AU, 2) + ' AU'
  if (km >= 1e6) return (km / 1e6).toFixed(2) + ' M km'
  if (km >= 1) return Math.round(km).toLocaleString('en-US') + ' km'
  return Math.round(km * 1000) + ' m'
}

export function elapsed(t: number) {
  const s = Math.max(0, Math.floor(t))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
}
