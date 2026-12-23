import assert from 'node:assert/strict'
import test from 'node:test'
import { Console, keys, knobLayout } from '../src/flight/console.ts'
import { Mission, STEP, neutral } from '../src/flight/mission.ts'
import { route } from '../src/flight/universe.ts'

function rig() {
  const events=[], actions=[], sounds=[]
  const f=new Mission((_,msg)=>events.push(msg))
  const panel=new Console(f,name=>actions.push(name),tone=>sounds.push(tone))
  const hold=id=>panel.down(keys.find(k=>k.id===id))
  const press=id=>{hold(id);panel.release(id);panel.update(0)}
  const advance=seconds=>{
    for(let i=0;i<Math.round(seconds/STEP);i++){
      f.step(STEP,panel.apply(neutral()));panel.update(STEP)
    }
  }
  return {f,panel,press,hold,advance,events,actions,sounds}
}

test('Three displays have 51 distinct engraved controls, with five working knobs',()=>{
  assert.equal(keys.length,51)
  assert.equal(new Set(keys.map(k=>k.id)).size,51)
  assert.equal(knobLayout.length,5)
  for(const k of keys){
    const {press,panel}=rig()
    assert.ok(k.help&&k.label)
    press(k.id)
    assert.equal(panel.held.size,0)
    if(k.page!==undefined&&k.label!=='MAP')assert.equal(panel.pages[k.display],k.page)
  }
})
test('Guard, ignition, abort interlock and countdown cancellation work without keyboard events',()=>{
  const {f,panel,advance}=rig()
  panel.lever(1);assert.ok(panel.covers[1]);assert.equal(f.phase,'pad')
  panel.lever(1);advance(3);assert.equal(f.phase,'countdown')
  assert.ok(panel.switches[1]);panel.lever(1)
  assert.equal(f.phase,'pad')
  panel.lever(0);panel.lever(0);panel.lever(1);panel.toggleDrive()
  assert.equal(f.phase,'pad');assert.equal(f.armed,false)
  panel.lever(0);panel.lever(1);advance(6);assert.equal(f.phase,'ascent')
  panel.lever(0);assert.equal(f.phase,'lost')
  panel.reset();assert.deepEqual(panel.covers,[false,false]);assert.equal(f.phase,'pad')
})
test('A live bus is required for ignition and navigation. Backup power bypasses an isolated battery.',()=>{
  const {f,panel,press}=rig()
  panel.engine();panel.toggleDrive()
  panel.power(0);assert.ok(panel.powered)
  panel.power(1);assert.equal(panel.powered,false)
  assert.equal(f.armed,false);assert.equal(f.phase,'pad');assert.equal(panel.volts,0)
  panel.engine();panel.toggleDrive();assert.equal(f.phase,'pad');assert.equal(f.armed,false)
  press('0r2');assert.ok(panel.powered);assert.ok(panel.apu)
  panel.dial('bus',-2);assert.equal(panel.bus,0)
  press('0r2');assert.equal(panel.powered,false)
  panel.power(1);panel.dial('bus',3);assert.ok(panel.powered)
  assert.equal(panel.knobValue('bus'),'BAT 2')
  panel.engine();assert.equal(f.phase,'countdown')
})
test('Trim selects manual control, deflects the ship, resets and respects the stops',()=>{
  const {panel,f,advance,press}=rig()
  panel.dial('roll',5);panel.dial('pitch',2);panel.dial('yaw',-82)
  assert.equal(f.assisted,false);assert.deepEqual(f.trim,{roll:2.5,pitch:1,yaw:-9})
  panel.engine();advance(6)
  assert.ok(f.bank>1&&f.heading<40&&f.pitch>.7)
  press('1l5');assert.deepEqual(f.trim,{roll:0,pitch:0,yaw:0})
  press('1l0');assert.ok(f.assisted)
})
test('Bezel buttons actuate throttle, brightness, pressure relief and the lamps',()=>{
  const {panel,f,advance,press,hold,sounds}=rig()
  hold('0l2');advance(1);panel.release('0l2')
  assert.ok(f.throttle>.5&&f.throttle<.6)
  const throttled=f.throttle;advance(1);assert.equal(f.throttle,throttled)
  press('0l3');assert.equal(f.throttle,1)
  press('1r5');assert.ok(panel.brightness[1]<1&&panel.brightness[0]===1)
  press('0r1');assert.ok(panel.vent>0)
  press('0r3');assert.ok(panel.lamps.every(Boolean))
  advance(4);assert.equal(panel.vent,0);assert.equal(panel.lightTest,0)
  assert.ok(sounds.includes('down')&&sounds.includes('up'))
})
test('The right bezel loads new fixes and activates each camera, simulation and map control',()=>{
  const {panel,press,f,actions}=rig()
  press('2b1');press('2l1');assert.equal(panel.selected,route.length-1)
  press('2l3');assert.equal(f.target.target,route.at(-1).target)
  press('2l2');press('2l3');assert.equal(f.target.target,route[0].target)
  for(const id of ['2r0','2r1','2r2','2r3','2b4','2l0'])press(id)
  assert.deepEqual(actions,['view','aft','rate','pause','map','map'])
})
test('A full flight can be conducted using the physical ignition and mode switches alone',()=>{
  const {panel,f,advance}=rig()
  panel.lever(1);panel.lever(1);panel.dial('mode',1)
  advance(36)
  assert.ok(f.inSpace&&f.navigating);assert.equal(panel.mode,2)
  advance(265)
  assert.equal(f.phase,'complete');assert.equal(panel.mode,1)
  assert.equal(panel.switches[1],false)
})

test('Tank relief loses actual propellant, depressurizes the tank and closes even on the pad',()=>{
  const {f,panel,advance}=rig(),b=f.rocket
  const mass=b.mass,second=b.mainFuel
  panel.relief();advance(1)
  assert.ok(b.tankPressure<270&&b.tankPressure>240)
  assert.ok(b.vented>0&&panel.lamps[5])
  assert.equal(b.mainFuel,second)
  assert.ok(Math.abs(b.mass+b.vented-mass)<1e-7)
  advance(2.1)
  assert.equal(panel.vent,0)
  const low=b.tankPressure,vented=b.vented
  advance(10)
  assert.equal(b.vented,vented)
  assert.ok(b.tankPressure>low&&b.tankPressure<315)
})
test('The six annunciators open the associated pages, supply auxiliary power and acknowledge warnings',()=>{
  const {panel}=rig()
  panel.lamp(0);assert.equal(panel.pages[0],2)
  panel.lamp(1);assert.equal(panel.pages[0],4)
  panel.lamp(2);assert.ok(panel.apu&&panel.lamps[2])
  panel.warn=true;assert.ok(panel.lamps[3])
  panel.lamp(3);assert.equal(panel.pages[1],5);assert.equal(panel.warn,false)
  panel.lamp(4);assert.equal(panel.pages[1],0)
  panel.lamp(5);assert.equal(panel.pages[0],1)
  panel.lamp(2);assert.equal(panel.apu,false)
})

test('Losing bus power during a masked departure cancels the wait and coasts at real time',()=>{
  const {f,panel,advance,press}=rig()
  f.setArrival(true)
  panel.toggleDrive()
  f.launch()
  for(let i=0;i<120/STEP&&!(f.inOrbit&&f.passTime>=.75);i++)advance(STEP)
  assert.ok(f.inOrbit&&f.passTime>=.75)
  press('2l5')
  press('2l5')
  advance(1.5)
  assert.ok(f.waiting&&f.masked&&f.clockRate>100)
  const v=f.coordinateVelocity
  panel.power(0)
  panel.power(1)
  assert.ok(!panel.powered&&!f.armed)
  assert.equal(f.coordinateVelocity.distanceTo(v),0)
  advance(2)
  assert.equal(f.clockRate,1)
  assert.equal(f.phase,'hold')
  assert.equal(f.focus,route[0].target)
})
