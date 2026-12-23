// Rebuild the mathematical figures with the simulator itself. Use --check for a read-only comparison.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Mission, neutral, STEP } from '../src/flight/mission.ts'
import { Vector3 } from 'three'
import { INITIAL } from '../src/flight/booster.ts'
import { C2, EARTH_GM as MU, G0, boostRay, gravityOf, observer } from '../src/flight/spacetime.ts'
import { elements, invariants } from '../src/flight/geodesic.ts'
import { BUBBLE_RADIUS, axialLightSpeed, bubbleGeometry, bubbleShape } from '../src/flight/transit.ts'
import { ANGLE_STEP, RAY_COLUMNS, RAY_ROWS, RAY_SAMPLES, shadowAngle, traceRay } from '../src/flight/light.ts'
import { warpRay } from '../src/flight/warpLight.ts'
import { subpoint, predict } from '../src/flight/prediction.ts'
import { C, DEG, EARTH_R, GROUP_CENTER, GROUP_RADIUS, LAUNCH_HDG, LY, PAD, RAD, SITE_LAT, YEAR, earth, elapsed, moon, route, saturn, sgrA, solarBodies } from '../src/flight/universe.ts'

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
const padSpeed = parking.motion.velocity.length()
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
const ellipse = elements(parking.motion, earth)
const advance = ellipse.curve.angle(0, 2*Math.PI) - 2*Math.PI
const returned = parking.position.applyAxisAngle(ellipse.h.clone().normalize(), advance)
const errors = [40, 80, 160, 320, 640, 1280].map(steps => {
  const motion = parking.motion.clone(), dt = ellipse.period / steps
  for (let i = 0; i < steps; i++) motion.advance(dt)
  return { steps, dt, miss: motion.x.distanceTo(returned) }
})
near(maxQ.q, 32.167, .002)
near(ellipse.period, 5307.23, .01)
near(errors.at(-2).miss / errors.at(-1).miss, 16, .5)
console.log(`Precession ${advance.toExponential(5)} rad   RK4 error in m: ${errors.map(p=>fixed(p.miss*1000,6)).join(', ')}`)
near(hundred.lat, forecast[20].lat, .001)
near(hundred.lon, forecast[20].lon, .001)
assert(errors.at(-1).miss < .00001)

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
let saturnStart, screenshot, torch, previous, exitPlan, lastPhase = ''
const transfer = []
until(ship, f => f.phase === 'complete', f => {
  if (f.warp && f.target.target === saturn) {
    saturnStart ??= { t: f.time, eta: f.timeToApproach, length: f.track.length }
    transfer.push({ t: f.time - saturnStart.t, speed: f.speed / C, fraction: f.driveProgress })
  }
  if (f.torch && !torch) torch = f.torch.plan
  if (f.phase === 'pass' && lastPhase !== 'pass') {
    passes.push({ body: f.target.target, arc: f.encounter, t: f.time, met: f.met })
  }
  if (f.time >= 102.67 && !screenshot) screenshot = f.motion.clone()
  if (f.phase === 'cruise' && f.leg === route.length - 1) {
    previous = f.position.distanceTo(GROUP_CENTER)
    exitPlan = f.warp
  }
  lastPhase = f.phase
})
const { arc, t: saturnArrival } = passes.find(p => p.body === saturn)
const hole = passes.find(p => p.body === sgrA).arc
const peak = transfer.reduce((a, b) => a.speed > b.speed ? a : b)
const { departureScale: A, arrivalScale: B, seconds: T } = route[1]
const span = Math.log1p(saturnStart.length/A) + Math.log1p(saturnStart.length/B)
near(T, saturnStart.eta, 1e-8)
near(saturnArrival - saturnStart.t, saturnStart.eta, .01)
const mu = gravityOf(saturn), rp = arc.periapsis, {P, e, m} = arc.orbit
const excess = mu*(e*e - 1)*(P - 4*m)/(P*(P - (3 + e*e)*m))
const localSpeed = r => Math.sqrt((excess + 2*mu/r)/(1 + excess/C2))
near(arc.state(arc.closestTime).velocity.length(), localSpeed(rp), 1e-8)
const screenshotRange = screenshot.x.length(), screenshotSpeed = localSpeed(screenshotRange)
near(screenshotSpeed, screenshot.velocity.length(), 1e-8)
near(invariants(screenshot, mu).excess, excess, 1e-8)
const outbound = route[5].fix.clone().sub(route[4].fix).normalize()
const startOffset = route[4].fix.clone().sub(GROUP_CENTER)
const parallel = startOffset.dot(outbound)
const perpendicular = startOffset.clone().addScaledVector(outbound, -parallel).length()
const crossing = Math.sqrt(GROUP_RADIUS ** 2 - perpendicular ** 2) - parallel
const finalRadius = ship.position.distanceTo(GROUP_CENTER)
assert(previous < GROUP_RADIUS)
near(finalRadius / GROUP_RADIUS, 1, 1e-15)
near(route[4].fix.distanceTo(route[5].fix) / crossing, 1, 1e-15)
near(exitPlan.speed, 0, 1e-12)
near(exitPlan.time, route[5].seconds, 1e-12)
const events = passes.map(p => [p.body.name, fixed(p.t, 3), elapsed(p.met), p.arc ? fixed(p.arc.periapsis, 1) : 'survey', p.arc ? fixed(p.arc.state(p.arc.closestTime).velocity.length(), 4) : 'station'])
console.log('Pass, elapsed at entry (s), MET, periapsis radius (km), periapsis speed (km/s)')
for (const event of events) console.log(event.join('   '))
console.log(`Lunar center ${fixed(centerDistance)} km   fix ${fixed(fixDistance)} km   difference ${fixed(fixDistance - centerDistance)} km`)
console.log(`Launch mass ${INITIAL} kg   ECI ${fixed(1000 * padSpeed, 3)} m/s   sea-level thrust ${fixed(G0 * 286 * 2830 / 1e6, 4)} MN`)
console.log(`Max Q ${fixed(maxQ.q, 3)} kPa at ${fixed(maxQ.t)} s   separation ${fixed(stage)} s   cutoff to coast ${fixed(parking.met)} s`)
console.log(`Orbit ${fixed(ellipse.periapsis)} × ${fixed(ellipse.apoapsis)} km   period ${fixed(ellipse.period)} s   circular at 200 km ${fixed(Math.sqrt(MU / (EARTH_R + 200)), 4)} km/s`)
console.log(`Jupiter clearance ${fixed(blocked.height)} → ${fixed(clear.height)} km after ${fixed(clear.t, 0)} s`)
const closest = hole.state(hole.closestTime), last = hole.state(hole.duration)
const rate = observer(closest.x, closest.w, hole.orbit.mu).rate
near(peak.speed, 2148.57, .01)
near(screenshotRange, 348060, .5)
near(torch.duration/YEAR, 12.11801, .00001)
near(rate, .863961, .000001)
console.log(`Saturn track ${fixed(saturnStart.length)} km   log span ${fixed(span,6)}   peak shift ${fixed(peak.speed)} c at ${fixed(peak.t,4)} s`)
console.log(`Saturn image ${fixed(screenshotRange,1)} km   ${fixed(screenshotSpeed,5)} km/s   ${fixed(2*Math.asin(saturn.radius/screenshotRange)*DEG)}°   excess ${fixed(excess,5)} km²/s²`)
console.log(`Ross 248 ${fixed(torch.length/LY,6)} ly   ${fixed(torch.duration/YEAR,6)} yr   aboard ${fixed(torch.sample(torch.duration).proper/YEAR,6)} yr   peak ${fixed(ship.peakBeta,6)} c`)
console.log(`Sagittarius A* ${fixed(hole.duration,3)} s   closest at ${fixed(hole.closestTime,3)} s   rate ${fixed(rate,6)}   gravity ${fixed(last.grav,4)} s   motion ${fixed(last.kinetic,4)} s`)
console.log(`Ship clock ${fixed(ship.motion.clocks.proper,3)} s   gravity ${fixed(ship.motion.clocks.gravity,3)} s   peak shift ${fixed(ship.peakSpeed/C/1e12)} trillion c`)
console.log(`Final sample gap ${fixed((GROUP_RADIUS-previous)/LY,6)} ly  →  ${fixed((GROUP_RADIUS-finalRadius)/LY,6)} ly`)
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
  // Each point samples the analytic 1 g leg. Units put the light cone at 45 degrees on the left.
  const x = distance => 69 + distance*29, y = time => 496 - time*29
  const t = years => 563 + years*29, v = value => 496 - value*345
  const length = torch.length/LY, years = torch.duration/YEAR, onboard = torch.sample(torch.duration).proper/YEAR
  const run = sequence(260, f => {
    const leg = torch.sample(f*torch.duration)
    return {time:f*years, position:leg.traveled/LY, beta:leg.q/Math.hypot(C,leg.q), rate:1/Math.hypot(1,leg.q/C)}
  })
  const mid=run[130]
  figure('worldline', 598, 'Ross 248 • two clocks along one worldline', 'At one g the rocket starts and ends at rest. Its track stays inside the light cone. Near the midpoint it reaches 0.98746 c, and its clock ticks at about 16 percent of the coordinate rate.', [
    line(480, 90, 480, 555, grid, 1.5),
    label(30, 102, 'Coordinate time  /  yr', ink, 19, 'start', 700),
    hgrid(y, x(0), x(12), [0, 3, 6, 9, 12]), vgrid(x, y(12), y(0), 523, [0, 3, 6, 9, 12]),
    line(x(0),y(0),x(12),y(12),gold,2,'6 6'),
    line(x(length),y(0),x(length),y(years),soft,1.5,'4 6'),
    path(run.map(p => [x(p.position),y(p.time)]),mint,4),
    point(x(0),y(0)), point(x(length),y(years)), point(x(mid.position),y(mid.time),blue),
    label(x(length)-13,y(years)+6,'Arrival',mint,18,'end',700),
    label(x(0)+15,y(9)-17,'Turnover',blue,18,'start',700),
    arrow(x(2.7), y(9), x(mid.position)-10, y(mid.time)-10, blue, 2),
    label(x(7.6),y(5.2),'Light',gold,18,'start',700),
    label(242, 558, 'Distance along track  /  ly', soft, 18, 'middle'),
    label(506, 102, 'Local speed and clock rate', ink, 19, 'start', 700),
    vgrid(t, v(1), v(0), 523, [0, 3, 6, 9, 12]), hgrid(v, t(0), t(years), [0, .25, .5, .75, 1]),
    line(t(years/2),v(1),t(years/2),v(0),soft,1.5,'4 6'),
    path(run.map(p=>[t(p.time),v(p.beta)]),blue,3.5),
    path(run.map(p=>[t(p.time),v(p.rate)]),mint,3.5),
    point(t(mid.time),v(mid.beta),blue),point(t(mid.time),v(mid.rate)),
    label(t(mid.time)+16,v(.84),'v / c',blue,19,'start',700),
    label(t(mid.time)+16,v(.32),'dτ / dt',mint,19,'start',700),
    label(740, 558, fixed(years,3)+' yr elapsed   •   '+fixed(onboard,3)+' yr aboard', ink, 18, 'middle')
  ])
}

{
  const beta = new Vector3(.8,0,0)
  const sky = (x, moving) => {
    const y=291,r=137
    return [
      circle(x,y,r,'#102537',grid), line(x-r-36,y,x+r+36,y,grid,1.5),
      sequence(15,i=>{
        const a=2*Math.PI*i*15/16
        const source=new Vector3(Math.cos(a),Math.sin(a),0)
        const ray=moving?boostRay(source,beta).ray:source
        const b=Math.atan2(ray.y,ray.x),color=i===0?gold:i===8/15?soft:Math.abs(source.x)<1e-6?mint:blue
        return [line(x,y,...polar(x,y,r,b),color,1.45),point(...polar(x,y,r,b),color)]
      }),
      point(x,y,ink), arrow(x-25,y,x+30,y,gold,3.5)
    ]
  }
  const angle= Math.acos(.8)
  figure('aberration', 514, 'Why stars crowd the forward sky', 'Sixteen equally spaced source directions in a plane, before and after an observer boost to 0.8 c toward the right. The two transverse sources move to 36.87 degrees from forward.', [
    line(480, 87, 480, 477, grid, 1.5),
    label(245, 105, 'Stationary observer', ink, 19, 'middle', 700),
    label(712, 105, 'Observer moving right at 0.8 c', ink, 19, 'middle', 700),
    sky(245,false), sky(712,true),
    label(245,137,'90°',mint,18,'middle',700),
    label(414,297,'0°',gold,18,'start',700),
    label(80,297,'180°',soft,18,'end',700),
    label(845,192, fixed(angle*DEG)+'°',mint,18,'start',700),
    label(882,297,'3×',gold,18,'start',700),label(545,297,'⅓×',soft,18,'end',700),
    label(245,476,'Equal spacing in the source frame',soft,18,'middle'),
    label(712,476,'Received frequency relative to the source',soft,18,'middle')
  ])
}

{
  // The two axes have the same scale. The origin is the gravitational focus, with periapsis directly above it.
  const x = 621, y = 349, scale = .00057
  const onArc = fraction => {
    const { x: offset } = arc.state(fraction * arc.duration)
    return [x + scale * offset.dot(arc.tangent), y - scale * offset.dot(arc.radial)]
  }
  const closest = arc.closestTime / arc.duration, top = y - rp * scale, radius = saturn.radius * scale
  figure('flyby', 464, 'The Saturn flyby in its orbital plane', 'The body and trajectory use one scale in the encounter plane. Blue points mark equal intervals of mission time. The periapsis is 348,000 km from the center and 287,732 km above the model surface.', [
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
  const run=sequence(200, f=>{
    const t=f*hole.duration, state=hole.state(t)
    const {lapse,gamma,rate}=observer(state.x,state.w,hole.orbit.mu)
    return {minutes:t/60,lapse,kinetic:1/gamma,rate,grav:state.grav,motion:state.kinetic}
  })
  const last=run.at(-1),peri=hole.closestTime/60
  const x=t=>87+t*4.1, y=value=>360-1460*(value-.85)
  const t=minutes=>568+minutes*3.87, h=seconds=>360-seconds*.7
  const stroke=(series,axisX,axisY,color)=>path(run.map(p=>[axisX(p.minutes),axisY(p[series])]),color,3.3)
  figure('dilation',486,'Sagittarius A* • the clock slows near periapsis', 'Over the encounter the lapse multiplies the special relativistic rate to give the ship rate. The accumulated delay reaches 243 seconds from gravity and 293 seconds from motion in the static frame convention.',[
    line(480,86,480,458,grid,1.5),
    label(30,103,'Fraction of mission rate',ink,19,'start',700),
    hgrid(y,x(0),x(90),[.85,.9,.95,1]),vgrid(x,y(1),y(.85),390,[0,30,60,90]),
    line(x(peri),y(1),x(peri),y(.85),soft,1.5,'5 5'),
    stroke('lapse',x,y,blue),stroke('kinetic',x,y,gold),stroke('rate',x,y,mint),
    label(x(0),y(.865),'Ship   0.8640',mint,18,'start',700),
    label(x(0),127,'Lapse',blue,17,'start',700),label(x(30),127,'1 / γ',gold,17,'middle',700),
    label(x(peri),127,'Periapsis',soft,17,'middle'),
    point(x(peri),y(rate)),
    label(510,103,'Accumulated delay  /  s',ink,19,'start',700),
    hgrid(h,t(0),t(90),[0,100,200,300]),vgrid(t,h(300),h(0),390,[0,30,60,90]),
    line(t(peri),h(300),t(peri),h(0),soft,1.5,'5 5'),
    stroke('grav',t,h,blue),stroke('motion',t,h,gold),
    label(t(0),182,'Motion   '+fixed(last.motion,1)+' s',gold,18,'start',700),
    label(t(0),211,'Gravity   '+fixed(last.grav,1)+' s',blue,18,'start',700),
    point(t(last.minutes),h(last.motion),gold),point(t(last.minutes),h(last.grav),blue),
    label(480,445,'Coordinate minutes since injection   •   '+fixed(last.motion+last.grav,2)+' s of total delay',ink,19,'middle')
  ])
}

{
  // Sample the renderer’s radial history, retaining the first crossing of the drawing boundary.
  const r=hole.periapsis/hole.orbit.m, scale=24, x=502, y=335
  const rays=new Float32Array(RAY_ROWS*RAY_COLUMNS)
  const trajectory=(psi,sign,color)=>{
    const end=traceRay(r,psi*RAD,rays)
    const points=[]
    for(let j=0;j<=RAY_SAMPLES;j++){
      const u=rays[(j+1)*RAY_COLUMNS]
      if(u<=0)break
      points.push(polar(x,y,scale/u,Math.PI-sign*j*ANGLE_STEP))
      if(u>=.5||1/u>19)break
    }
    if(end>0&&points.length<3)throw new Error('Missing light path')
    return path(points,color,2.6)
  }
  figure('rays',620,'Light paths at the black hole', 'Rays traced backwards from a static observer at 16 gravitational radii. Small inward angles hit the horizon. Near 17.685 degrees a ray can wrap around the photon sphere. Larger angles escape.',[
    '<defs><clipPath id="field"><rect x="32" y="85" width="896" height="462" rx="7"/></clipPath></defs>',
    '<g clip-path="url(#field)">',
    line(30,y,930,y,grid,1.5,'6 6'),line(x,85,x,547,grid,1.5,'6 6'),
    circle(x,y,scale*3,'none',soft,1.5).replace('<circle ','<circle stroke-dasharray="4 5" '),
    [8,13,16].map(d=>trajectory(d,1,gold)),[18,21,26,34].map(d=>trajectory(d,1,blue)),
    trajectory(17.71,-1,mint),
    circle(x,y,scale*2,'#010508',soft,1.2),
    '</g>',
    point(x-scale*r,y,ink),label(54,y+85,'Observer',ink,18,'start',700),
    label(49,113,'Escapes',blue,19,'start',700),label(49,140,'Captured',gold,19,'start',700),
    label(49,167,'Near critical',mint,19,'start',700),
    label(x,y+6,'2m',soft,18,'middle',700),
    label(151,496,'Photon sphere   r = 3m',soft,18),
    arrow(344,490,x-44,y+58,soft,1.8),
    label(480,590,'Static observer at r = 16m   •   Shadow half-angle   '+fixed(shadowAngle(r)*DEG,3)+'°',ink,19,'middle')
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
  const motion = parking.motion.clone(), r = motion.x
  const height = [[0, r.length() - EARTH_R]]
  for (let i = 1; i <= 18000; i++) {
    motion.advance(ellipse.period / 18000)
    if (i % 90 === 0) height.push([i / 18000, r.length() - EARTH_R])
  }
  const x = t => 86 + t * 340, y = h => 342 - (h - 195) * 10
  const b = n => 535 + n * 119, z = value => 218 - 14 * Math.log2(value / .05)
  figure('orbit', 459, 'One orbit, two numerical checks', 'Altitude oscillates between about 195 and 215 km. The numerical error is measured against an independently integrated precessing geodesic. Smaller RK4 steps rapidly reduce it.', [
    line(480, 87, 480, 422, grid, 1.5),
    label(30, 103, 'Height above Earth  /  km', blue, 19, 'start', 700),
    hgrid(y, 86, 426, [195, 200, 205, 210, 215]),
    vgrid(x, 142, 342, 373, [0, .25, .5, .75, 1]),
    path(height.map(([t, h]) => [x(t), y(h)]), blue, 3.8),
    label(256, 409, 'Fraction of the orbital period', soft, 18, 'middle'),
    label(511, 103, 'RK4 error  /  m', gold, 19, 'start', 700),
    label(930, 103, 'Log scale', soft, 17, 'end'),
    [1, .05, .0025, .000125].map(t => line(b(0), z(t), b(3), z(t), grid, 1.5)),
    path(errors.slice(0, 4).map(({ miss }, i) => [b(i), z(miss)]), gold, 3),
    errors.slice(0, 4).map(({ steps, miss }, i) => [
      point(b(i), z(miss), gold), label(b(i) + (i === 0 ? 20 : 10), z(miss) - (i === 0 ? 0 : 14), fixed(1000*miss,i===0?1:i===3?3:2), gold, 19, i === 0 ? 'start' : 'middle', 700),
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
  const V=4*C, geometry=bubbleGeometry(V)
  const x=t=>76+1.09*t, y=value=>250-value*102
  const t=meters=>579+3.25*(meters-200),v=speed=>193-speed*41
  const R=BUBBLE_RADIUS*1000, horizon=1000*geometry.horizon
  figure('bubble', 470,'Alcubierre bubble • looking along the direction of travel', 'The shift follows a smoothed top hat with radius 250 metres. For a four-c shift a forward light ray is stationary relative to the bubble near 244 metres. Farther out even that ray falls behind.',[
    line(480,86,480,431,grid,1.5),
    label(30,103,'Shape  /  f',ink,19,'start',700),
    hgrid(y,x(0),x(330),[0,.5,1]),vgrid(x,y(1),y(0),279,[0,100,200,300]),
    path(sequence(200,q=>[x(q*330),y(bubbleShape(q*.33))]),blue,3.5),
    point(x(R),y(bubbleShape(BUBBLE_RADIUS)),gold),
    label(x(R)-15,y(.5)+5,'Wall   250 m',gold,18,'end',700),
    label(48,328,'Bridge   f = 1',blue,19,'start',700),
    label(48,357,'Local speed   0',mint,19,'start',700),
    label(48,386,'Coordinate speed   4c',soft,19,'start',700),
    label(503,103,'Forward light relative to bridge  /  c',ink,19,'start',700),
    hgrid(v,t(200),t(300),[-3,-2,-1,0,1]),vgrid(t,v(1),v(-3),345,[200,225,250,275,300]),
    line(t(200),v(0),t(300),v(0),soft,1.8,'5 6'),
    path(sequence(180,q=>[t(200+100*q),v(axialLightSpeed(.2+.1*q,V,1)/C)]),mint,3.5),
    point(t(horizon),v(0),gold),label(t(horizon)+16,v(0)-11,fixed(horizon,2)+' m',gold,18,'start',700),
    label(750,383,'Distance ahead  /  m',soft,18,'middle'),
    label(480,438,'The zero marks a one-way limit for outgoing light in the steady bubble.',ink,18,'middle')
  ])
}

{
  const beta=2
  const samples=sequence(360,f=>{
    const light=warpRay(f*Math.PI,beta)
    return {theta:f*180,source:light.ratio>0?light.angle*DEG:Math.acos(-1/beta)*DEG,ratio:light.ratio}
  })
  const x=a=>83+a*1.98,y=a=>355-a*1.2,t=a=>564+a*1.98,v=d=>355-d*72
  figure('warp-sky',458,'Looking out of a bubble moving at twice light speed', 'Backwards null rays link angles at the bridge to sources outside a steady warp bubble. Sources beyond 120 degrees from forward cannot reach the observer. The frequency ratio falls to zero on the dark rear axis.',[
    line(480,86,480,423,grid,1.5),
    label(30,103,'Source angle  /  degrees',ink,19,'start',700),
    hgrid(y,x(0),x(180),[0,60,120,180]),vgrid(x,y(180),y(0),383,[0,45,90,135,180]),
    line(x(0),y(0),x(180),y(180),soft,1.5,'5 6'),
    line(x(0),y(120),x(180),y(120),gold,1.5,'4 5'),
    label(x(0)+2,y(120)-14,'120° limit',gold,18,'start',700),
    path(samples.map(p=>[x(p.theta),y(p.source)]),blue,3.5),
    point(x(90),y(90),blue),label(x(104),y(65),'Side view',blue,17,'start',700),
    label(506,103,'Received / emitted frequency',ink,19,'start',700),
    hgrid(v,t(0),t(180),[0,1,2,3]),vgrid(t,v(3),v(0),383,[0,45,90,135,180]),
    line(t(0),v(1),t(180),v(1),soft,1.5,'5 6'),
    path(samples.map(p=>[t(p.theta),v(p.ratio)]),mint,3.5),
    point(t(90),v(1)),label(t(103),v(1.4),'Unshifted',mint,17,'start',700),
    label(480,427,'Angle from forward at the bridge  /  degrees',ink,18,'middle')
  ])
}

{
  const points=transfer.filter((_,i)=>i%4===0 || transfer[i]===peak)
  const x=seconds=>78+16*seconds, y=f=>355-200*f
  const t=seconds=>590+15*seconds, v=speed=>355-speed/10
  figure('transfer',458,'The prescribed flight from the Moon to Saturn', 'A quintic progress law in logarithmic distance brings the bubble to rest at each end of the transfer. The steepest part of the distance curve corresponds to the peak coordinate speed.',[
    line(480,86,480,423,grid,1.5),
    label(30,103,'Distance  /  fraction of track',ink,19,'start',700),
    hgrid(y,x(0),x(T),[0,.25,.5,.75,1]),vgrid(x,y(1),y(0),383,[0,5,10,15,20]),
    path(points.map(p=>[x(p.t),y(p.fraction)]),mint,3.5),
    point(x(peak.t),y(peak.fraction),gold),
    label(x(peak.t)-16,y(peak.fraction)-15,fixed(peak.t)+' s',gold,18,'end',700),
    label(507,103,'Coordinate speed  /  c',ink,19,'start',700),
    hgrid(v,t(0),t(T),[0,500,1000,1500,2000]),vgrid(t,v(2000),v(0),383,[0,5,10,15,20]),
    path(points.map(p=>[t(p.t),v(p.speed)]),blue,3.5),
    point(t(peak.t),v(peak.speed),gold),label(t(peak.t)+15,v(peak.speed)+4,fixed(peak.speed,1)+' c',gold,18,'start',700),
    label(480,427,'Coordinate seconds since warp engagement   •   Full throttle',ink,18,'middle')
  ])
}

{
  // The outbound direction and the perpendicular component of the start offset span a central slice of the sphere.
  const cx = 221, cy = 268, R = 159, scale = R / GROUP_RADIUS
  const sx = cx + parallel * scale, sy = cy - perpendicular * scale, end = sx + crossing * scale
  const x = t => 552 + (t-17.7) * 1160, y = ly => 360 - 2.3 * ly
  const gap = t => (GROUP_RADIUS - route[5].fix.clone().addScaledVector(outbound,-exitPlan.sample(t).left).distanceTo(GROUP_CENTER))/LY
  near(gap(exitPlan.seconds - STEP), (GROUP_RADIUS-previous)/LY, 1e-8)
  figure('exit', 480, 'Braking to rest on the Local Group boundary', 'The final ray from the Andromeda survey point intersects the sphere at 5 million light-years from its center. The last 0.3 seconds of the warp profile bring the distance to the boundary and the shift speed to zero.', [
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
    label(502, 109, 'Distance to the sphere  /  ly', ink, 19, 'start', 700),
    hgrid(y, x(17.7), x(18), [0, 25, 50, 75, 100]), vgrid(x, y(100), y(0), 388, [17.7, 17.8, 17.9, 18]),
    path(sequence(96, u => 17.7 + .3*u).map(t => [x(t), y(gap(t))]), mint, 3.5),
    point(x(17.8), y(gap(17.8))), label(x(17.8) + 18, y(gap(17.8)) - 9, fixed(gap(17.8),1) + ' ly', mint, 18,'start',700),
    point(x(18), y(0), gold), line(x(18), y(0)-12,x(18),y(0)-49,gold,1.6),
    label(x(18), y(0)-61, 'V = 0', gold, 18, 'end', 700),
    label(726, 422, 'Time since engagement  /  s', soft, 18, 'middle'),
    label(726, 456, 'Shift and acceleration both reach zero.', ink, 17, 'middle')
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
