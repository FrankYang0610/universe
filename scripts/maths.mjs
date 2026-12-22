// Rebuild the mathematical figures with the simulator itself. Use --check for a read-only comparison.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'
import { coast, G0, INITIAL, MU, orbit } from '../src/flight/dynamics.ts'
import { gravityOf } from '../src/flight/encounter.ts'
import { subpoint, predict } from '../src/flight/prediction.ts'
import { C, DEG, EARTH_R, GROUP_CENTER, GROUP_RADIUS, LAUNCH_HDG, LY, PAD, RAD, SITE_LAT, elapsed, moon, route, saturn, solarBodies } from '../src/flight/universe.ts'

assert(process.argv.slice(2).every(flag => flag === '--check'), 'Usage: node scripts/maths.mjs [--check]')
const checking = process.argv.includes('--check')
const folder = new URL('../docs/maths/', import.meta.url)
if (!checking) mkdirSync(folder, { recursive: true })
const one = n => +n.toFixed(1)
const fixed = (n, digits = 2) => n.toFixed(digits)
const sequence = (count, sample) => Array.from({ length: count + 1 }, (_, i) => sample(i / count))
const near = (value, target, tolerance) => assert.ok(Math.abs(value - target) < tolerance, `${value} differs from ${target} by more than ${tolerance}`)
const axes = neutral()
const jupiter = solarBodies.find(b => b.name === 'Jupiter')

// Keep the initial conditions of the guide. These loops change only pilot inputs and read public state.
function start(mode) {
  const f = new Mission()
  if (mode === 'Jupiter') f.selectBody(jupiter)
  if (mode !== 'Orbit') f.drive()
  f.launch()
  return f
}
function until(f, predicate, sample = () => {}) {
  for (let i = 0; i < 300 / STEP; i++) {
    if (predicate(f)) return
    assert(!f.ended, f.reason || 'Unexpected end of flight')
    f.step(STEP, axes)
    sample(f)
  }
  throw new Error(`Timeout at ${f.title} near ${f.target.target.name}`)
}

const parking = start('Orbit')
const forecast = predict(parking)
const padSpeed = parking.rocket.v.length()
const centerDistance = moon.position.distanceTo(PAD), lunarFix = route[0].fix
const fixDistance = Math.hypot(centerDistance, lunarFix.distanceTo(moon.position))
near(fixDistance, lunarFix.distanceTo(PAD), 1e-8)
const ascent = []
let stage, maxQ = { q: 0 }, hundred
until(parking, f => f.phase === 'hold', f => {
  if (f.phase !== 'ascent') return
  if (!hundred && f.met >= 100) hundred = subpoint(f.position, f.met)
  if (!f.booster) {
    stage ??= f.met
    return
  }
  const sample = { t: f.met, q: f.q, throttle: f.thrust }
  if (sample.q > maxQ.q) maxQ = sample
  if (!ascent.length || sample.t - ascent.at(-1).t >= .35) ascent.push(sample)
})
const ellipse = orbit(parking.position, parking.rocket.v)
const errors = [180, 360, 720, 1440, 18000].map(steps => {
  const r = parking.position.clone(), v = parking.rocket.v.clone(), dt = ellipse.period / steps
  for (let i = 0; i < steps; i++) coast(r, v, dt)
  return { steps, dt, miss: r.distanceTo(parking.position) }
})
near(maxQ.q, 32.167, .002)
near(ellipse.period, 5307.23, .01)
near(hundred.lat, forecast[20].lat, .001)
near(hundred.lon, forecast[20].lon, .001)
near(errors[0].miss / errors[1].miss, 4, .01)
assert(errors.at(-1).miss < .002)

// Closest point of a finite segment, computed in km with a unit direction to the fix.
const diversion = start('Jupiter')
until(diversion, f => f.waiting && f.phase === 'hold')
const waitStart = diversion.met
function clearance(f) {
  const ray = f.target.fix.clone().sub(f.position), length = ray.length()
  ray.normalize()
  const s = Math.min(length, Math.max(0, -f.position.dot(ray)))
  return { t: f.met - waitStart, height: f.position.clone().addScaledVector(ray, s).length() - EARTH_R, s }
}
const visibility = [clearance(diversion)]
until(diversion, f => f.phase === 'align', f => visibility.push(clearance(f)))
const blocked = visibility.at(-2), clear = visibility.at(-1)
assert(blocked.height < 60 && clear.height >= 60)
near(clear.t, 330, .001)

const ship = start('Flight')
const passes = []
let saturnStart, previous, lastPhase = ''
const transfer = []
until(ship, f => f.phase === 'complete', f => {
  if (f.phase === 'cruise' && f.target.target === saturn) {
    saturnStart ??= { t: f.time, eta: f.timeToApproach, length: f.legLength, remaining: f.remaining, threshold: f.approachRange }
    transfer.push({ t: f.time - saturnStart.t, speed: f.speed / C, fraction: f.distanceFlown / f.legLength })
  }
  if (f.phase === 'pass' && lastPhase !== 'pass') {
    passes.push({ body: f.target.target, arc: f.encounter, t: f.time, met: f.met })
  }
  if (f.phase === 'cruise' && f.leg === route.length - 1) previous = f.position.distanceTo(GROUP_CENTER)
  lastPhase = f.phase
})
const { arc, t: saturnArrival } = passes.find(p => p.body === saturn)
const peak = transfer.reduce((a, b) => a.speed > b.speed ? a : b)
const { depart: A, approach: B, time: T } = route[1]
const half = (saturnStart.length + A + B) / 2
const k = Math.log(half ** 2 / (A * B)) / T
const nominalETA = Math.log(((saturnStart.remaining + A + B) / 2) ** 2 / (A * (B + saturnStart.threshold))) / k
near(nominalETA, saturnStart.eta, 1e-8)
near(saturnArrival - saturnStart.t, saturnStart.eta, .04)
const mu = gravityOf(saturn), rp = arc.periapsis, e = arc.eccentricity
near(arc.state(arc.closestTime).v.length(), Math.sqrt(mu * (1 + e) / rp), 1e-8)
// The opening image records an instant just after periapsis.
const screenshotRange = 349887
const screenshotSpeed = Math.sqrt(mu * (2 / screenshotRange + (e - 1) / rp))
near(screenshotRange - saturn.radius, 289619, .01)
near(2 * Math.asin(saturn.radius / screenshotRange) * DEG, 19.84, .005)
near(screenshotSpeed, 22.85, .005)
const outbound = route[4].fix.clone().sub(route[3].fix).normalize()
const startOffset = route[3].fix.clone().sub(GROUP_CENTER)
const parallel = startOffset.dot(outbound)
const perpendicular = startOffset.clone().addScaledVector(outbound, -parallel).length()
const crossing = Math.sqrt(GROUP_RADIUS ** 2 - perpendicular ** 2) - parallel
const finalRadius = ship.position.distanceTo(GROUP_CENTER)
assert(previous < GROUP_RADIUS && finalRadius >= GROUP_RADIUS)
near((route[3].fix.distanceTo(route[4].fix) - crossing) / LY, 100, 1)
const events = passes.map(p => [p.body.name, fixed(p.t, 3), elapsed(p.met), p.arc ? fixed(p.arc.periapsis, 1) : 'survey', p.arc ? fixed(p.arc.state(p.arc.closestTime).v.length(), 4) : 'field'])
console.log('Pass, elapsed at entry (s), MET, periapsis radius (km), periapsis speed (km/s)')
for (const event of events) console.log(event.join('   '))
console.log(`Lunar center ${fixed(centerDistance)} km   fix ${fixed(fixDistance)} km   difference ${fixed(fixDistance - centerDistance)} km`)
console.log(`Launch mass ${INITIAL} kg   ECI ${fixed(1000 * padSpeed, 3)} m/s   sea-level thrust ${fixed(G0 * 286 * 2830 / 1e6, 4)} MN`)
console.log(`Max Q ${fixed(maxQ.q, 3)} kPa at ${fixed(maxQ.t)} s   separation ${fixed(stage)} s   cutoff to coast ${fixed(parking.met)} s`)
console.log(`Orbit ${fixed(ellipse.periapsis)} × ${fixed(ellipse.apoapsis)} km   period ${fixed(ellipse.period)} s   circular at 200 km ${fixed(Math.sqrt(MU / (EARTH_R + 200)), 4)} km/s`)
console.log(`Jupiter clearance ${fixed(blocked.height)} → ${fixed(clear.height)} km after ${fixed(clear.t, 0)} s`)
console.log(`Saturn transfer k ${fixed(k, 6)}/s   predicted ${fixed(nominalETA, 4)} s   measured ${fixed(saturnArrival - saturnStart.t, 4)} s   screenshot ${fixed(screenshotSpeed, 5)} km/s`)
console.log(`Exit at ${fixed(ship.time, 3)} s   MET ${fixed(ship.met, 3)} s   from Earth ${fixed(ship.position.length() / LY, 1)} ly   from midpoint ${fixed(finalRadius / LY, 1)} ly`)

// Each drawing is a self-contained, scalable SVG. Only the displayed coordinates are rounded.
const ink = '#f1f6fb', soft = '#b2c7da', grid = '#2b4156', blue = '#79cfff', gold = '#ffc477', mint = '#72e6be', bg = '#0a1522'
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const label = (x, y, text, color = soft, size = 19, align = 'start', weight = 400) => `<text x="${one(x)}" y="${one(y)}" text-anchor="${align}" fill="${color}" font-size="${size}" font-weight="${weight}">${escape(text)}</text>`
const path = (points, color, width = 2, dash = '', fill = 'none') => `<path d="M${points.map(([x, y]) => one(x) + ' ' + one(y)).join(' L')}" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''} fill="${fill}"/>`
const line = (x, y, x2, y2, ...style) => path([[x, y], [x2, y2]], ...style)
const circle = (x, y, r, fill, stroke = bg, width = 2) => `<circle cx="${one(x)}" cy="${one(y)}" r="${one(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const point = (x, y, color = mint) => circle(x, y, 6, color)
const polar = (x, y, r, a) => [x + r * Math.cos(a), y - r * Math.sin(a)]
const angle = (x, y, r, start, end, color, dash = '') => path(sequence(56, t => polar(x, y, r, start + t * (end - start))), color, 2, dash)
const arrow = (x, y, x2, y2, color, width = 3) => {
  const a = Math.atan2(y2 - y, x - x2)
  return line(x, y, x2, y2, color, width) + path([polar(x2, y2, 12, a - .42), [x2, y2], polar(x2, y2, 12, a + .42)], color, width)
}
const vgrid = (xs, y1, y2, yText, ticks) => ticks.map(t => line(xs(t), y1, xs(t), y2, grid, 1) + label(xs(t), yText, t, soft, 17, 'middle'))
const hgrid = (ys, x1, x2, ticks, format = t => t) => ticks.map(t => line(x1, ys(t), x2, ys(t), grid, 1) + label(x1 - 14, ys(t) + 6, format(t), soft, 17, 'end'))
let figureCount = 0
function figure(filename, height, title, description, elements) {
  const number = String(++figureCount).padStart(2, '0')
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}" role="img" aria-labelledby="title desc" font-family="Arial, Helvetica, sans-serif" stroke-linecap="round" stroke-linejoin="round">`,
    `<title id="title">${escape(title)}</title><desc id="desc">${escape(description)}</desc>`,
    `<rect width="960" height="${height}" fill="${bg}" rx="14"/>`,
    label(30, 44, title, ink, 26, 'start', 700), label(930, 42, 'FIG. ' + number, blue, 17, 'end', 700),
    line(30, 66, 930, 66, grid, 1.5), ...elements.flat(Infinity), '</svg>', ''
  ].join('\n')
  assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
  const file = new URL(filename + '.svg', folder)
  if (checking) assert(readFileSync(file, 'utf8') === svg, `Regenerate ${filename}.svg with node scripts/maths.mjs`)
  else writeFileSync(file, svg)
}

{
  const latitude = SITE_LAT * RAD, bearing = LAUNCH_HDG * RAD
  const [px, py] = polar(194, 269, 139, latitude)
  figure('frames', 467, 'Two views of the launch site', 'The pad is at 28.6084 degrees north. A local horizontal heading of 45 degrees lies halfway between north and east. The rocket initially thrusts vertically.', [
    label(30, 102, 'Meridian through LC-39A', blue, 20, 'start', 700),
    line(480, 90, 480, 439, grid, 1.5),
    circle(194, 269, 139, '#102e46', blue, 2),
    line(39, 269, 351, 269, soft, 1.5, '5 6'), line(194, 418, 194, 117, soft, 1.5, '5 6'),
    label(207, 147, 'N', ink, 17), label(345, 295, 'Equator', soft, 18),
    line(194, 269, px, py, mint, 2.5), arrow(px, py, ...polar(194, 269, 214, latitude), mint),
    arrow(px, py, ...polar(px, py, 74, latitude + Math.PI / 2), blue),
    angle(194, 269, 45, 0, latitude, gold), label(248, 259, fixed(SITE_LAT, 4) + '°', gold, 18, 'start', 700),
    point(194, 269, ink), point(px, py), label(178, 295, 'Earth', soft, 18, 'end'),
    label(px - 18, py - 82, 'North', blue, 18), label(396, 168, 'Up', mint, 19, 'start', 700),
    label(350, 218, 'LC-39A', ink, 19), label(235, 440, 'Earth radius   6,371 km', soft, 18, 'middle'),
    label(509, 102, 'Looking down at the pad', blue, 20, 'start', 700),
    circle(706, 274, 115, 'none', grid), circle(706, 274, 74, 'none', grid, 1),
    line(557, 274, 706, 274, grid), line(706, 404, 706, 274, grid),
    arrow(706, 274, 706, 138, blue), arrow(706, 274, 862, 274, gold),
    arrow(706, 274, ...polar(706, 274, 139, Math.PI / 2 - bearing), mint),
    angle(706, 274, 56, Math.PI / 2 - bearing, Math.PI / 2, mint),
    label(688, 141, 'North', blue, 19, 'end'), label(877, 280, 'East', gold, 19),
    label(812, 162, 'Heading', mint, 18), label(737, 208, '45°', mint, 19, 'middle', 700),
    point(706, 274, ink), label(686, 302, 'Pad', ink, 18, 'end'),
    label(720, 440, `Eastward speed   ${fixed(padSpeed * 1000, 1)} m/s`, gold, 18, 'middle')
  ])
}


{
  const x = t => 86 + t * 5.2, q = value => 263 - 3.95 * value, u = value => 452 - 3.35 * (value - 60)
  const at = x(maxQ.t)
  figure('max-q', 527, 'Why the booster throttles back twice', 'Aligned first-stage samples. Dynamic pressure peaks at 32.17 kPa. The throttle first falls as the air load rises and then falls again near separation as the vehicle gets lighter.', [
    label(30, 98, 'Dynamic pressure  /  kPa', blue, 19, 'start', 700),
    label(917, 98, 'Booster separation', soft, 18, 'end'),
    vgrid(x, 117, 452, 481, [0, 20, 40, 60, 80, 100, 120, 140, 160]),
    hgrid(q, x(0), x(160), [0, 10, 20, 30]), hgrid(u, x(0), x(160), [60, 80, 100]),
    line(x(stage), 111, x(stage), 452, soft, 1.5, '6 6'),
    path(ascent.map(p => [x(p.t), q(p.q)]), blue, 3.7),
    line(at, q(maxQ.q), at, u(100 * maxQ.throttle), gold, 1.7, '5 6'),
    point(at, q(maxQ.q), gold), label(at + 17, q(maxQ.q) - 10, fixed(maxQ.q) + ' kPa', gold, 19, 'start', 700),
    label(30, 305, 'Throttle  /  %', mint, 19, 'start', 700),
    line(x(0), u(100), x(stage), u(100), soft, 1.7, '5 7'),
    path(ascent.map(p => [x(p.t), u(p.throttle * 100)]), mint, 3.7),
    point(at, u(maxQ.throttle * 100), gold),
    label(at + 15, u(maxQ.throttle * 100) + 25, fixed(100 * maxQ.throttle, 1) + '% near Max Q', gold, 18, 'start', 700),
    label(754, 423, 'Load limit', mint, 18, 'end'), arrow(764, 417, 827, 385, mint, 2),
    label(500, 510, 'Mission seconds after liftoff', soft, 18, 'middle')
  ])
}

{
  const r = parking.position.clone(), v = parking.rocket.v.clone()
  const height = [[0, r.length() - EARTH_R]]
  for (let i = 1; i <= 18000; i++) {
    coast(r, v, ellipse.period / 18000)
    if (i % 90 === 0) height.push([i / 18000, r.length() - EARTH_R])
  }
  const x = t => 86 + t * 340, y = h => 342 - (h - 195) * 10
  const b = n => 535 + n * 119, z = value => 244 - 32 * Math.log2(value / 2)
  figure('orbit', 459, 'One orbit, two numerical checks', 'Altitude oscillates between about 195 and 215 km. Doubling the number of velocity Verlet steps reduces the one-orbit position error by a factor close to four.', [
    line(480, 87, 480, 422, grid, 1.5),
    label(30, 103, 'Height above Earth  /  km', blue, 19, 'start', 700),
    hgrid(y, 86, 426, [195, 200, 205, 210, 215]),
    vgrid(x, 142, 342, 373, [0, .25, .5, .75, 1]),
    path(height.map(([t, h]) => [x(t), y(h)]), blue, 3.8),
    label(256, 409, 'Fraction of the orbital period', soft, 18, 'middle'),
    label(511, 103, 'Return error  /  km', gold, 19, 'start', 700),
    label(930, 103, 'Log scale', soft, 17, 'end'),
    [16, 4, 1, .25].map(t => line(b(0), z(t), b(3), z(t), grid, 1.5)),
    path(errors.slice(0, 4).map(({ miss }, i) => [b(i), z(miss)]), gold, 3),
    errors.slice(0, 4).map(({ steps, miss }, i) => [
      point(b(i), z(miss), gold), label(b(i) + (i === 0 ? 20 : 10), z(miss) - (i === 0 ? 0 : 14), fixed(miss), gold, 19, i === 0 ? 'start' : 'middle', 700),
      label(b(i), 373, steps, soft, 17, 'middle')
    ]),
    label(714, 409, 'Integration steps per orbit', soft, 18, 'middle')
  ])
}

{
  const x = s => 316 + s * .078, y = h => 246 - h * .078
  const limb = R => sequence(128, t => {
    const d = -3500 + 5100 * t
    return [x(d), y(Math.sqrt(R * R - d * d) - EARTH_R)]
  })
  const ground = [...limb(EARTH_R), [x(1600), 399], [x(-3500), 399]]
  const time = t => 575 + t, alt = h => 365 - (h + 650) * .29
  const first = visibility[0]
  figure('clearance', 466, 'Waiting for a clear course to Jupiter', 'In a cross-section along each line of sight, the first ray enters Earth. The later one clears the 60 km buffer after 330 mission seconds in parking orbit.', [
    label(30, 103, 'Sightlines toward the fix', ink, 19, 'start', 700),
    line(480, 87, 480, 429, grid, 1.5),
    path(ground, 'none', 0, '', '#163951'), path(limb(EARTH_R), blue, 2.5),
    path(limb(EARTH_R + 60), gold, 2, '4 5'),
    label(235, 378, 'Earth', blue, 20, 'middle', 700),
    arrow(x(-first.s), y(first.height), x(1530), y(first.height), gold, 3),
    point(x(-first.s), y(first.height), gold), label(54, 272, 'Blocked', gold, 18, 'start', 700),
    arrow(x(-clear.s), y(clear.height), x(1530), y(clear.height), mint, 3),
    point(x(-clear.s), y(clear.height)), label(214, 211, 'Clear', mint, 18, 'start', 700),
    label(228, 433, 'Each ray is drawn horizontally', soft, 17, 'middle'),
    label(509, 103, 'Minimum ray height  /  km', ink, 19, 'start', 700),
    hgrid(alt, time(0), time(330), [-600, -400, -200, 0]),
    vgrid(time, 150, 370, 397, [0, 110, 220, 330]),
    line(time(0), alt(60), time(330), alt(60), gold, 2, '5 5'),
    label(575, alt(60) - 11, '60 km clearance', gold, 18),
    path(visibility.filter((_, i) => i % 3 === 0).map(p => [time(p.t), alt(p.height)]), mint, 3.6),
    point(time(0), alt(first.height), gold), point(time(clear.t), alt(clear.height)),
    label(738, 433, 'Mission seconds in orbit', soft, 18, 'middle')
  ])
}


{
  // The first cruise sample still carries the incoming inertial speed. Plot only completed field steps.
  const points = transfer.filter((p, i) => i > 0 && (i % 8 === 1 || p === peak || i === transfer.length - 1))
  const x = fraction => 89 + 343 * fraction, y = ratio => 365 - ratio * 208
  const t = seconds => 583 + 15.5 * seconds, v = speed => 365 - (Math.log10(speed) + 2) * 40
  const light = transfer.find(p => p.speed > 1)
  figure('transfer', 457, 'The Saturn transfer in distance and time', 'Speed against distance rises and falls nearly linearly. Against time, the same speeds trace exponential growth and decay. The measured peak is about 2169 times light speed.', [
    line(480, 87, 480, 427, grid, 1.5),
    label(30, 103, 'Speed  /  peak speed', mint, 19, 'start', 700),
    hgrid(y, x(0), x(1), [0, .5, 1]), vgrid(x, y(1), y(0), 394, [0, .25, .5, .75, 1]),
    path(points.map(p => [x(p.fraction), y(p.speed / peak.speed)]), mint, 3.6),
    point(x(peak.fraction), y(1), gold),
    label(x(.5), 139, 'Peak near halfway', gold, 17, 'middle', 700),
    label(260, 431, 'Fraction of leg distance', soft, 18, 'middle'),
    label(509, 103, 'Speed  /  c', blue, 19, 'start', 700), label(930, 103, 'Log scale', soft, 17, 'end'),
    hgrid(v, t(0), t(22), [.01, .1, 1, 10, 100, 1000]), vgrid(t, 143, 365, 394, [0, 5, 10, 15, 20]),
    line(t(0), v(1), t(22), v(1), soft, 1.6, '5 6'),
    path(points.map(p => [t(p.t), v(p.speed)]), blue, 3.6),
    point(t(peak.t), v(peak.speed), gold), point(t(light.t), v(light.speed), mint),
    label(t(peak.t), v(peak.speed) - 15, `${fixed(peak.speed, 0)} c`, gold, 18, 'middle', 700),
    label(t(light.t) + 15, v(1) + 24, `1 c at ${fixed(light.t)} s`, mint, 17),
    label(758, 431, 'Seconds since field engagement', soft, 18, 'middle')
  ])
}

{
  // The two axes have the same scale. The origin is the gravitational focus, with periapsis directly above it.
  const x = 621, y = 349, scale = .00057
  const onArc = fraction => {
    const { offset } = arc.state(fraction * arc.duration)
    return [x + scale * offset.dot(arc.tangent), y - scale * offset.dot(arc.radial)]
  }
  const closest = arc.closestTime / arc.duration, top = y - rp * scale, radius = saturn.radius * scale
  figure('flyby', 464, 'Saturn at the focus of the hyperbola', 'The body and trajectory use one scale in the encounter plane. Blue points mark equal intervals of mission time. The periapsis is 348,000 km from the center and 287,732 km above the model surface.', [
    line(38, y, 922, y, grid, 1.2, '6 7'), line(x, y, x, top, gold, 2, '5 5'),
    circle(x, y, radius, '#6b543a', gold), point(x, y, gold),
    label(x + 52, y + 7, 'Saturn', ink, 20, 'start', 700),
    path(sequence(140, onArc), blue, 3.5), sequence(10, t => point(...onArc(t), blue)),
    point(x, top, gold), label(x, top - 25, 'Closest approach', gold, 19, 'middle', 700),
    label(49, 210, 'Entry', blue, 18, 'start', 700),
    label(924, 156, 'Exit', blue, 18, 'end', 700),
    label(x + 19, 241, `${(rp / 1000).toFixed(0)},000 km`, gold, 21, 'start', 700),
    label(x + 19, 266, 'from the center', soft, 17),
    arrow(177, 252, 257, 234, mint, 2.6), label(149, 284, 'Flight direction', mint, 18),
    line(51, 343, 51, 355, ink), line(51, 349, 51 + scale * 200000, 349, ink),
    line(51 + scale * 200000, 343, 51 + scale * 200000, 355, ink), label(51, 379, '200,000 km', soft, 17),
    label(30, 434, `Blue dots every ${fixed(arc.duration / 36000, 2)} mission hours`, blue, 18),
    label(930, 434, `Closest approach at ${fixed(100 * closest, 1)}% of pass time`, soft, 18, 'end')
  ])
}

{
  // The outbound direction and the perpendicular component of the start offset span a central slice of the sphere.
  const cx = 221, cy = 268, R = 159, scale = R / GROUP_RADIUS
  const sx = cx + parallel * scale, sy = cy - perpendicular * scale, end = sx + crossing * scale
  const inside = (previous - GROUP_RADIUS) / LY, outside = (finalRadius - GROUP_RADIUS) / LY
  const x = ly => 714 + ly * 1.59
  figure('exit', 480, 'The exit test runs once per field step', 'Left, the outbound aim line and the 5 million light-year mission sphere in their common plane. Right, the last sampled position inside the boundary and the first one outside, on a scale of hundreds of light-years.', [
    circle(cx, cy, R, '#10263a', blue), line(cx - R, cy, cx + R, cy, grid, 1.2, '5 5'),
    line(cx, cy, cx, cy - R, blue, 1.8, '6 4'),
    label(cx - 12, cy - 81, '5 Mly', blue, 20, 'end', 700),
    point(cx, cy, blue), label(cx - 12, cy + 27, 'Midpoint', blue, 18, 'end'),
    arrow(sx, sy, end + 30, sy, mint, 3), point(sx, sy), point(end, sy, gold),
    line(sx, sy - 11, sx, 198, mint, 1.5),
    label(sx - 16, 186, 'Survey exit', mint, 17, 'start', 700),
    label(end + 30, sy - 36, 'Crossing', gold, 17, 'middle', 700),
    label(cx, 456, 'Central slice of the mission sphere', soft, 17, 'middle'),
    line(473, 88, 473, 450, grid, 1.5),
    label(502, 112, 'Final step at the boundary', ink, 20, 'start', 700),
    line(x(0), 188, x(0), 341, gold, 2, '6 5'), label(x(0), 170, '5,000,000 ly', gold, 19, 'middle', 700),
    line(x(inside), 269, x(outside), 269, mint, 3), point(x(inside), 269, mint), point(x(outside), 269, gold),
    label(x(inside) - 20, 227, 'Inside', mint, 19, 'start', 700),
    label(x(outside) + 23, 227, 'Cleared', gold, 19, 'end', 700),
    label(x(inside) - 20, 310, `−${fixed(-inside, 1)} ly`, mint, 20, 'start', 700),
    label(x(outside) + 23, 310, `+${fixed(outside, 1)} ly`, gold, 20, 'end', 700),
    label(714, 384, 'Radius minus mission limit', soft, 18, 'middle'),
    label(714, 421, 'The ship stops at the first sample outside.', ink, 17, 'middle')
  ])
}


{
  const eye = 52, focal = 117, axis = 314, height = 153, screen = eye + focal
  const nearDepth = 192, farDepth = nearDepth * 2
  const projected = d => axis - height * focal / d
  const scene = (offset, world) => [
    line(offset + 32, axis, offset + 452, axis, grid, 2), line(offset + screen, 128, offset + screen, 334, soft, 1.8),
    label(offset + screen, 363, 'Screen', soft, 17, 'middle'),
    [nearDepth, farDepth].map((d, i) => [
      line(offset + eye + d, axis, offset + eye + d, axis - height, grid, 1.8, '5 5'),
      label(offset + eye + d, axis - height - 18, i === 0 ? 'A' : 'B', i === 0 ? mint : blue, 20, 'middle', 700),
      label(offset + eye + d, axis + 29, i === 0 ? 'd' : '2d', soft, 17, 'middle'),
      line(offset + (world ? screen : eye), world ? axis - height : axis, offset + eye + d, axis - height, i === 0 ? mint : blue, 2.6)
    ]),
    point(offset + eye + nearDepth, axis - height), point(offset + eye + farDepth, axis - height, blue)
  ]
  figure('projection', 438, 'The same points in two projections', 'A and B are at the same height above an optical axis. A is half as far away along the axis. It projects twice as high in perspective. In the parallel projection their screen coordinates coincide.', [
    line(480, 88, 480, 405, grid, 1.5),
    label(30, 103, 'Window   /   perspective', blue, 19, 'start', 700),
    label(510, 103, 'Star map   /   orthographic', blue, 19, 'start', 700),
    scene(0, false), scene(480, true), point(eye, axis, gold),
    label(eye, axis + 29, 'Eye', gold, 17, 'middle'),
    point(screen, projected(nearDepth)), point(screen, projected(farDepth), blue),
    label(screen - 15, projected(nearDepth) - 9, 'A′', mint, 18, 'end', 700),
    label(screen + 14, projected(farDepth) + 20, 'B′', blue, 18, 'start', 700),
    circle(480 + screen, axis - height, 8, mint, blue, 3),
    label(480 + screen - 15, axis - height + 6, 'A′ = B′', mint, 18, 'end', 700),
    label(240, 407, 'Double the depth, halve the offset.', soft, 18, 'middle'),
    label(720, 407, 'Depth changes leave the offset fixed.', soft, 18, 'middle')
  ])
}

{
  const cx = 184, cy = 269, R = 131, d = 234
  const limbAngle = Math.acos(R / d)
  const [tx, ty] = polar(cx, cy, R, limbAngle)
  const altitude = [.085, .5, 5, 50, 100]
  const horizon = h => Math.sqrt(h * (2 * EARTH_R + h))
  const x = h => 585 + 101 * Math.log10(h / altitude[0])
  const y = h => 362 - 123 * Math.log10(horizon(h) / 30)
  const normal = [Math.cos(limbAngle), -Math.sin(limbAngle)], tangent = [-normal[1], normal[0]]
  const corner = (a, b) => [tx - a * normal[0] + b * tangent[0], ty - a * normal[1] + b * tangent[1]]
  figure('horizon', 456, 'How far is the geometric horizon?', 'The radius at the tangent point is perpendicular to the line of sight. The distance to the horizon grows from 32.91 km at cabin height to 1,133.23 km at 100 km above the surface.', [
    line(480, 88, 480, 421, grid, 1.5),
    circle(cx, cy, R, '#102e46', blue),
    line(cx, cy, tx, ty, soft), line(cx, cy, cx + d, cy, soft, 2, '5 6'),
    line(tx, ty, cx + d, cy, mint, 3.4), path([corner(16, 0), corner(16, 16), corner(0, 16)], ink, 1.8),
    line(cx + R, cy, cx + d, cy, gold, 3),
    point(cx, cy, ink), point(cx + d, cy, gold), point(tx, ty),
    label(cx - 17, cy + 28, 'Center', ink, 18, 'end'), label(tx, ty - 40, 'Tangent point', mint, 18, 'middle', 700),
    label(199, 209, 'R', soft, 20, 'middle', 700), label(365, 296, 'h', gold, 20, 'middle', 700),
    label(382, 211, 'L', mint, 20, 'middle', 700), label(418, 296, 'Eye', gold, 18, 'middle'),
    label(240, 428, 'Cross-section through the observer', soft, 17, 'middle'),
    label(509, 103, 'Line of sight L  /  km', blue, 19, 'start', 700),
    label(930, 103, 'Log scales', soft, 17, 'end'),
    hgrid(n => 362 - 123 * Math.log10(n / 30), 585, 900, [30, 100, 300, 1000]),
    vgrid(x, 154, 362, 392, [.1, 1, 10, 100]),
    path(sequence(100, u => {const h = .085 * (100 / .085) ** u; return [x(h), y(h)]}), mint, 3.6),
    altitude.map(h => point(x(h), y(h), mint)), label(610, 357, '32.91 km', mint, 18, 'start', 700),
    label(892, 147, '1,133.23 km', mint, 18, 'end', 700), label(735, 428, 'Height above surface h  /  km', soft, 17, 'middle')
  ])
}

{
  const x = seconds => 85 + 810 * seconds, y = p => 343 - 193 * p
  const response = (k, t) => 1 - Math.exp(-k * t)
  const channels = [[45, gold, 'Button travel'], [6.5, mint, 'Throttle'], [1.64, blue, 'Axis blend']]
  figure('response', 447, 'One exponential response at three rates', 'The curves show one minus exponential decay for a held target. The angular blend is shown before the direction is normalized. Each channel uses its own local clock.', [
    label(30, 102, 'Fraction of a unit step', ink, 19, 'start', 700),
    vgrid(x, 150, 343, 373, [0, .2, .4, .6, .8, 1]),
    hgrid(y, 85, 895, [0, .25, .5, .75, 1]),
    channels.map(([rate, color, name], i) => [
      line(298 + 209 * i, 97, 324 + 209 * i, 97, color, 3),
      label(334 + 209 * i, 103, name, color, 18, 'start', 700),
      path(sequence(200, t => [x(t), y(response(rate, t))]), color, 3.2),
      point(x(1 / rate), y(response(rate, 1 / rate)), color)
    ]),
    line(85, y(1 - 1 / Math.E), 895, y(1 - 1 / Math.E), soft, 1.3, '4 7'),
    label(888, 246, '63.2% at one time constant', soft, 17, 'end'),
    label(490, 415, 'Elapsed seconds on each system’s own clock', soft, 18, 'middle')
  ])
}

console.log(`${checking ? 'Checked' : 'Wrote'} ${figureCount} SVG figures in docs/maths.`)
