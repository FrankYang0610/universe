# Universe by Frank · Pilot's guide

[Quick start](#quick-start) · [Full tutorial](#full-tutorial) · [Feature list](#feature-list) · [Troubleshooting](#troubleshooting)

Launch from Kennedy Space Center, fly past the Moon, Saturn, Ross 248 and Andromeda, then leave the Local Group. You can fly the entire mission with a mouse or touchscreen. A guided flight takes about **3 minutes 40 seconds** at the default settings.

## Quick start

Open [the flight deck](http://127.0.0.1:5173/) if the local server is running. Start at **Prelaunch**. Check **THR 100%** on the left, **AUTO** in the center and **NEXT MOON** on the right.

<details>
<summary><strong>First time here? Start the game on your computer</strong></summary>

Install Node.js 22.18 or newer. From the [repository](https://github.com/FrankYang0610/universe), choose **Code → Download ZIP**, extract it and open a terminal in the folder containing **package.json**. If you already have the project, open that folder directly.

```sh
npm ci
npm run dev
```

Keep the terminal open. Visit the **Local** address printed by Vite in a browser with WebGL 2 and hardware acceleration enabled. On later visits, start the server again with `npm run dev`. Use **Ctrl+C** in the terminal to stop it.

</details>

![Five cockpit stations from left to right. Power controls the batteries, Engines controls thrust, GNC controls attitude, Nav selects the course and Drive contains the ignition switch and FTL selector.](docs/guide/deck.jpg)

**Start at the far right.** On a narrow screen, tap **Drive** above the instruments. Leave the red **ABORT** guard on the left closed. The colored outlines and station labels in these pictures are guide annotations.

| 1 · Guard | 2 · Lever | 3 · Mode |
| --- | --- | --- |
| ![Closed red IGNITION guard beside the MODE dial.](docs/guide/guard.jpg) | ![With the guard lifted, the silver switch is exposed below it.](docs/guide/lever.jpg) | ![The switch is up and the pointer on MODE has turned clockwise to ON.](docs/guide/mode.jpg) |

1. **Lift the guard.** Tap the red **IGNITION** cover once.
2. **Start the countdown.** Tap the exposed silver lever once. The clock starts at **T−5**.
3. **Arm the drive.** Tap the right edge of **MODE** once to turn it from **STBY** to **ON**. You can do this during the countdown or ascent.

Keep the throttle at 100% and guidance on **AUTO**. The rocket lifts off, separates the booster and steers automatically. At **100 km**, the faster-than-light drive (**FTL**) can start aligning.

**Check the left display.** When it reads **FTL ARMED**, the button underneath says **DISARM**. Leave it alone. The ship will follow all five legs until **Group cleared** appears at the top and **MISSION COMPLETE** appears on the right.

**Prefer the touchscreen?** From a fresh start, choose **Engines**, tap **IGNITION** twice, then tap **ARM FTL** once. This operates the same controls as the three steps above. [See the two button states](#launch-and-ascent).

## Full tutorial

[Launch and ascent](#launch-and-ascent) · [Five-leg flight](#five-leg-flight) · [Manual flight](#manual-flight) · [Change course](#change-course) · [Star map](#star-map) · [Mission completion](#mission-completion)

### Launch and ascent

On a wide screen you can reach all five stations at once. On a narrow screen, tap a station name to slide the console into view. The message strip below the window gives the next instruction, identifies a control under the pointer or reports an event.

**How to read the instructions.** In **GNC → ATT**, find the center station labeled **GNC** in the [cockpit picture](docs/guide/deck.jpg), then press **ATT** along its bottom edge. The bottom keys change pages. The side keys operate controls. You can also tap the action names along the bottom of the live screen.

| Find the switch on a narrow screen | Check the first destination on **Nav → NAV** |
| --- | --- |
| ![Drive selected in the station strip. The ignition guard and MODE selector are at lower right.](docs/guide/stations.jpg) | ![Ground track at pad 39A with a dashed predicted path, Moon as the next target and leg 01 of 05.](docs/guide/track.jpg) |
| Tap **Drive** for the guard and selector, or **Engines** for the touchscreen launch sequence. | **01 / 05** and **NEXT MOON** confirm the default plan. The dashed amber line predicts the ground track from your current controls. |

At the pad, check **GNC → ATT**. The green **AUTO** at the upper right is the current guidance mode. **MANUAL** at the bottom is the action you can take. If the upper right already says **MANUAL**, tap **GUIDE** once to restore **AUTO**.

| Ready | Armed | Ascent |
| --- | --- | --- |
| ![ENG page with throttle at 100 percent, zero thrust, IGNITION and ARM FTL highlighted.](docs/guide/engines.jpg) | ![FTL ARMED in green above a button now labeled DISARM.](docs/guide/armed.jpg) | ![Stage one burning with falling propellant, 96.5 percent thrust, 2.23 g and 29.0 kPa of dynamic pressure.](docs/guide/burn.jpg) |

- **Ready.** The blue **THR** bar shows how much thrust you request. Zero actual **THRUST** is normal before ignition.
- **Armed.** Use **MODE**, **ARM FTL** or **GO** once. Each toggles the same drive, so a second press can disarm it.
- **Ascent.** Watch **STG 1** fall as the booster burns fuel. Here, automatic control has reduced actual thrust to 96.5% while the demand stays at 100%.

Follow the [three launch steps](#quick-start). To cancel during countdown, flip the ignition lever again. This also disarms FTL. After liftoff, the same lever cuts or relights the engine.

Watch **Q**, the dynamic pressure of the airflow, in kilopascals (kPa). The **Max Q passed** message tells you the pressure has started to fall. A reading above 60 kPa ends the flight. Leave **SEP** alone for automatic booster separation. Open **GNC → LOG** to see these events and the 100 km crossing.

### Five-leg flight

The left screen changes from rocket telemetry to transfer data. **Aligning** means the ship is pointing at the aim point. **Engines → DRV** shows clearance, pointing error and charge. Keep the error under **5°** until charge reaches 100%. **AUTO** handles this on the planned route.

| Transfer to a fix | Pass a body |
| --- | --- |
| ![Saturn transfer with a green ship, amber fix, distance to the fix and time to approach.](docs/guide/cruise.jpg) | ![Moon flyby showing the green flown path meeting the amber forecast near PE, 4,863 km above the surface.](docs/guide/lunar-pass.jpg) |
| **SHIP** is your position. **FIX** is an aim point beside the destination. **APPROACH** estimates time to the flyby at the current throttle. | **PE** marks periapsis, the closest approach. Green shows the path flown. Amber shows the remaining arc. The timer changes from **T−** to **T+** as you pass PE. |

The top bar changes from **Transfer** to **FTL cruise** when speed exceeds **1 c**, the speed of light. The short lunar leg can stay below light speed. A **Flyby** is a pass, with no landing required. Keep guidance coupled to watch the next destination come into view.

The times below are **minutes and seconds since ignition** on a guided run at **1×**, with full throttle, automatic timing enabled and no pauses. The **T+** clock measures simulated mission time. A few seconds of a flyby can advance it by hours.

| Leg and time | What to watch |
| --- | --- |
| 01 · Moon **0:53** | The right screen switches to a lunar flyby. Compare your current altitude with the height at PE. |
| 02 · Saturn **1:31** | Watch the rings move across the window. The left screen gives Saturn-relative speed and names Ross 248 as the next stop. |
| 03 · Ross 248 **2:17** | The distance scale changes to light-years. Watch **FRAME** change to Ross 248 during the pass. |
| 04 · Andromeda **3:08** | The ship surveys the galaxy under field power. Watch for **Andromeda survey** before the final turn. |
| 05 · Local Group exit **3:39** | Cross the mission boundary on the outbound track toward KKH98. Look for **Group cleared**. |

| Moon | Ross 248 | Andromeda |
| --- | --- | --- |
| ![The Moon seen through the forward window near closest approach.](docs/guide/moon.jpg) | ![The red dwarf Ross 248 during the third pass.](docs/guide/ross.jpg) | ![Andromeda's disk during the galactic survey.](docs/guide/andromeda.jpg) |

![Saturn framed in the windshield. The three screens report relative speed, attitude and a hyperbolic flyby with its nearest point marked PE.](docs/saturn.jpg)

**Read the Saturn instruments together.** The left screen shows **22.85 km/s** relative to Saturn. The center **RANGE** is **349,887 km** to its center. The right **ALTITUDE** is **289,619 km** above the reference surface. The difference is Saturn's modeled radius. The next leg begins automatically.

For your first uninterrupted trip, continue to [Mission completion](#mission-completion). The next exercises are for a second flight.

### Manual flight

**Exercise 1 · Establish a parking orbit.** Choose **Controls → Restart flight**, confirm, then launch with **MODE** left at **STBY**. Keep **AUTO** and 100% throttle. At 100 km the drive becomes available, and the rocket continues its burn. Wait for **Coast** and **Orbit established**, about a minute after ignition with automatic timing enabled.

| **GNC → ASC** · Ascent profile | **GNC → ORB** · Parking orbit |
| --- | --- |
| ![The blue altitude line flattens near 195 km as the green speed line continues to climb.](docs/guide/ascent-plot.jpg) | ![Earth orbit with periapsis at 195.1 km, apoapsis at 215.2 km and a period of 1 hour 28 minutes 27 seconds.](docs/guide/orbit.jpg) |
| Read altitude in blue against the left scale and speed in green against the 0–10 km/s scale. Leveling off while gaining speed is expected. | **PE** is the low point and **AP** the high point. A typical guided orbit reaches about **195 × 215 km**. The period is in simulated time. |

**Exercise 2 · Take the controls.** Return to **ATT**. Start with a short movement at 1×. In an unpowered coast, turning the cabin changes where you look while gravity continues to curve your path.

1. Drag the central sphere slightly right and up, then release. This commands yaw and pitch and switches the top-right status to **MANUAL**. Dragging the window instead lets you look around without steering.
2. Hold **R+** briefly to roll. Try **R−** to reverse it. **P±** and **Y±** on the left edge control pitch and yaw.
3. On **Drive**, turn **YAW** one notch. Return to **GNC** and watch **TR**. A nonzero trim commands a continuing turn after you release the dial.
4. Tap **ZRO** or **TRIM 0** to clear all trim, stop rotation and level roll. Tap **GUIDE** if still in manual mode. Confirm **AUTO** at the top right.

| **ATT** · Manual steering | **LOG** · Verify the recovery |
| --- | --- |
| ![Attitude sphere in MANUAL with the GDE and ZRO keys and the on-screen TRIM 0 control highlighted.](docs/guide/manual.jpg) | ![Mission events listing manual control, trim centered and guidance coupled in time order, newest first.](docs/guide/log.jpg) |
| The cyan diamond is the target direction. The green circle marks velocity. The amber cross marks the thrust axis during launch. | **Guidance coupled** confirms the return to automatic control. The newest entry is at the top. |

**Exercise 3 · Line up for the Moon.** Stay in the parking orbit from Exercise 1. Press **DIR** on the left edge of **Nav**. Guidance points the ship at the lunar fix and opens **TGT**. Let **LOCK ERROR** settle near zero. To depart automatically, press **GO** once. To practice a manual departure, do the following before pressing **GO**.

1. Briefly hold **Y+** on **GNC**, then release it. Check **MANUAL** and read **DELTA YAW** on **Nav → TGT**.
2. Match the sign of the correction. A negative yaw calls for **Y−** and a positive yaw for **Y+**. Use **P−** or **P+** for **DELTA PITCH** in the same way. Make short inputs and let the rotation settle.
3. Watch **LOCK ERROR** for the total angle between the ship and the fix. When it turns green below **5°**, tap **FTL** or **GO** once. Keep the error below 5° while the field charges. Aim as close to zero as possible.
4. When **Transfer** appears, press **DIR** to let guidance finish the approach. Switch to **NAV** to watch the lunar pass.

| Correct left with **Y−** | Ready to engage |
| --- | --- |
| ![Moon target with DELTA YAW at minus 11.2 degrees and total lock error at 9.3 degrees in amber.](docs/guide/aim-offset.jpg) | ![After the correction, yaw, pitch and lock error all read zero. The FTL control is at bottom right.](docs/guide/aim-locked.jpg) |

**Why are the angles different?** The first picture calls for a yaw change of −11.2° at the current pitch. That corresponds to a 9.3° angle in space. Use the signed deltas to choose which way to steer and the total error to check the lock.

**To stop a transfer**, tap **GO** again or choose **CUT FTL**. The ship keeps its underlying inertial velocity. During transfer, tap **DRIFT** on **GNC → ATT** to see the velocity you would retain.

### Change course

Try skipping to Ross 248. From the pad, load this course before launching. In flight, loading a different course interrupts the current transfer and leaves you coasting.

| 1 · Choose a leg | 2 · Check the target and engage |
| --- | --- |
| ![RTE page with Ross 248 highlighted in row 03. The old 01 of 05 route remains active until LOAD is pressed.](docs/guide/route.jpg) | ![TGT page confirming Ross 248 and leg 03 of 05 with ALIGN, FTL and the GO bezel key highlighted.](docs/guide/target.jpg) |
| Open **Nav → RTE** or tap **ROUTE**. Tap **03 ROSS 248**, then **LOAD**. The physical buttons **PRV**, **NXT** and **SET** do the same job. | Verify **03 / 05** and **ROSS 248**. In space, tap **ALIGN** or **DIR**, then **FTL** or **GO** once. At the pad, arm FTL and start ignition. |

A highlighted row is a preview. **LOAD** changes the active leg. A standard stop keeps the rest of the itinerary, so this choice takes you on to Andromeda and the exit. Tap **NAV** to return to the live track.

### Star map

**Exercise 4 · Fly to Jupiter.** Start a new flight at the pad. Open **Star map** from the toolbar or press the top-left **MAP** key on **Nav**. The simulation pauses while the chart is open.

1. Search for **Jupiter** and select the result. You can also open **Solar System** and select the planet directly.
2. Check the object's name, **Ship range** and **Source**. The chart measures range to the center. The navigation display measures distance to the offset flyby fix.
3. Tap **Set course**. Check for **DIRECT** on the right display. Tap **FTL** once, start ignition and leave **AUTO** on.
4. Expect **Orbit wait** if Earth blocks the track. Leave the drive armed while orbital motion opens a clear path. The ship will align and depart automatically.
5. After **Flyby complete**, the ship enters **Inertial** flight. Choose a standard leg on **RTE**, tap **LOAD**, then use **DIR** and **GO** to resume the main route.

![Jupiter selected in the Solar System view. The panel shows a range of 5.25 AU, JPL Horizons as the source and the Set course button above the flight plan.](docs/guide/jupiter-map.jpg)

Drag the chart to rotate it. Scroll, pinch or use **+** and **−** to change range. **Center ship** moves the chart origin to the vehicle. **Reset view** restores the current scale's starting view. Close with **×** to leave the course unchanged.

| Earth blocks departure | Jupiter flyby complete |
| --- | --- |
| ![Field drive still armed with clearance marked OCCULTED while Earth blocks the course.](docs/guide/occulted.jpg) | ![The ORB page now uses Jupiter's gravity and shows ESCAPE and an unbound orbit.](docs/guide/jupiter-orbit.jpg) |
| **OCCULTED** means Earth is in the way. The drive can stay armed during ascent or in a safe parking orbit. | **ESCAPE** and **UNBOUND** are normal after this pass. The plotted open curve is the ship's local trajectory as it leaves Jupiter. |

### Mission completion

The ship completes the mission as it crosses the dashed boundary, **5 million light-years from the midpoint of the Milky Way and Andromeda**. The right display shows **6.243 million light-years from Earth** on the standard route. The two distances use different origins.

| **Engines → ENG** · Flight results | **Nav → NAV** · Boundary crossing |
| --- | --- |
| ![End-of-flight readouts for peak speed and load, with Restart, Aft view, Events and Map controls.](docs/guide/summary.jpg) | ![The green ship reaches the dashed Local Group limit with MISSION COMPLETE on the navigation display.](docs/guide/exit.jpg) |

The drive shuts down at the boundary, so the live speed falls to zero. **PEAK SPEED** preserves the highest field speed reached. In this run, **40.86T c** means 40.86 trillion times the speed of light in the fictional drive model. **PEAK LOAD** records the highest load during rocket ascent, here **4.01 g**.

Choose **AFT VIEW** to look back, **EVENTS** to review the flight, or **MAP** to [see the full track across the Local Group](docs/guide/boundary.jpg). **RESTART** asks for confirmation before clearing your flight. To explore another destination, start a fresh mission.

[Back to quick start](#quick-start) · [Feature list](#feature-list) · [Troubleshooting](#troubleshooting)

## Feature list

[Toolbar](#toolbar-and-views) · [Hardware](#power-and-drive-hardware) · [Lamps](#annunciators) · [Engines](#engines) · [GNC](#gnc) · [Nav](#nav) · [Map scales](#chart-scales) · [Keyboard](#optional-keyboard-shortcuts)

| Flight capability | Where to try it |
| --- | --- |
| Two-stage launch | [Launch and ascent](#launch-and-ascent) covers ignition, automatic staging, pressure limiting and the live ground track. The flight model accounts for changing mass, thrust, drag, gravity and Earth's rotation. |
| Orbit and free flight | [Manual flight](#manual-flight) shows how to reach orbit, read the low and high points of the orbit, change attitude and steer toward a fix. The flight computer predicts your path from the current position and velocity. |
| Interstellar travel | [Five-leg flight](#five-leg-flight) follows an automatic route with throttle-controlled field transfers, gravitational flybys and a galactic survey. |
| Navigation and diversion | [Change course](#change-course) skips to another leg. The [star map](#star-map) lets you search catalogs, inspect object coordinates and fly a custom course. |
| Cockpit systems | [Power and drive hardware](#power-and-drive-hardware) covers animated switches, rotary controls, power routing, tank relief, abort and trim. All three displays have working touch controls and adjustable brightness. |
| Review and replay | [Mission completion](#mission-completion) shows where to find peak speed, peak load, recent events and the flight track, then start another mission. |

### Toolbar and views

![Top bar with the mission phase, clock and rate followed by the star map, settings, camera, audio, pause and full-screen icons.](docs/guide/toolbar.jpg)

| Control | What it does |
| --- | --- |
| Phase and clock | Shows the flight state, **T−** countdown or **T+** mission time in hours, minutes and seconds. |
| Rate beside the clock | Cycles the base rate through **1× → 2× → 5× → 10× → 1×**. The number shown includes automatic acceleration. Hover to check the base rate. |
| Ringed planet · **Star map** | Pauses flight for chart inspection, target selection and route planning. |
| Sliders · **Controls** | Opens volume, **Reduce motion**, **Accelerate ascent**, optional shortcuts and **Restart flight**. Use **Back to cockpit** to close. |
| Camera · **Change view** | Switches between the cockpit and an unobstructed forward view. From either exterior view, use the camera to return. |
| Speaker | Mutes or restores sound. Adjusting the volume slider also unmutes audio. |
| Pause | Freezes or resumes flight. Resume before trying to steer or turn a dial. Opening and closing a menu preserves a manual pause. |
| Full screen | Enters or leaves full screen when supported by the browser. |
| Window | Drag to look around. Release to return to the ship's viewing direction. |

**Reduce motion** suppresses engine shake, reduces drive effects and makes station changes immediate. **Accelerate ascent** controls automatic time compression during ascent and an armed parking-orbit wait. Local flybys keep their own time compression.

### Power and drive hardware

| **Power** · Left end | **Drive** · Right end |
| --- | --- |
| ![Power panel with four annunciators, battery toggles, guarded abort switch, bus selector and tank pressure relief.](docs/guide/power.jpg) | ![Drive panel with HYD and PRESS lamps, roll, pitch and yaw trim dials, ignition guard and mode selector.](docs/guide/drive.jpg) |

Turn any knob by dragging up or right to increase, down or left to decrease, scrolling over it, or tapping either edge. Tap the center of a trim dial to zero that axis. Tap a raised red cover to close the guard. The metal switch below it operates separately.

| Hardware | Function and limits |
| --- | --- |
| **BATT 1**, **BATT 2** | Connect or isolate each battery. The **PWR** page shows which sources are online. |
| **PWR BUS** | Select **OFF**, **BAT 1**, **AUTO** or **BAT 2**. **AUTO** can use either connected battery. The auxiliary power unit can supply the displays independently. |
| **PRESS REL** | Vents the active tank for three simulated seconds. Pressure and propellant mass drop, then pressure recovers. Use **TKN** to watch it. |
| **ABORT** | Open the left guard, then flip the switch. At the pad it cancels the countdown and disarms FTL. During alignment, cruise or a flyby it cuts the transfer. During ordinary ascent or coast it terminates the flight. Reset a latched switch before relaunching or rearming. |
| **ROLL**, **PITCH**, **YAW** | Set a sustained angular rate in 0.5°/s steps up to ±9°/s. Changing trim selects manual control. |
| **IGNITION** | Open the right guard and flip the switch. The action depends on flight phase. See [Engine actions](#engine-actions). |
| **MODE** | **ON** arms or engages the field. Returning to **STBY** or **OFF** disarms or cuts it. This selector controls FTL independently of the rocket engine. |

**Practice a power change on the pad.** Open **Engines → PWR**, tap **APU** to bring auxiliary power online and turn **PWR BUS** to **OFF**. The screens stay lit on auxiliary power. Return the bus to **AUTO** with both batteries connected, then tap **APU** again. Confirm **3 ONLINE**. Losing all power in flight cuts the engine or drive. After restoring power, check the current flight phase before relighting or engaging the drive.

### Annunciators

All six lamps are also buttons. **TST** lights them briefly for a check. The meanings below describe the normal indications outside that test.

| Lamp | Meaning and action |
| --- | --- |
| **PWR** | The electrical bus is live. Tap to inspect the **PWR** page. |
| **HEAT** | Dynamic pressure exceeds 32 kPa. Tap to inspect **SYS** and peak Q. |
| **APU** | Auxiliary power is online. Tap to toggle it, even with a dark bus. |
| **ALERT** | A caution, failure or latched abort needs attention. Tap to acknowledge the warning and open **LOG**. A latched abort must also be reset. |
| **HYD** | A flight is active, starting at countdown. Tap to return to **ATT**. |
| **PRESS** | The tank vent is open or dynamic pressure exceeds 36 kPa. Tap to open **TKN** and inspect tank pressure. |

### Engines

The three displays each have **six keys on the left, six on the right and five along the bottom**. The tables follow the physical order of all 51 keys. In each page list, select a page code to see its cockpit image.

| Left edge, top to bottom | Right edge, top to bottom |
| --- | --- |
| **IGN** · Open the guard or operate ignition. | **FTL** · Arm, engage, disarm or cut the drive. |
| **T+** · Raise throttle. Hold for continuous adjustment. | **VNT** · Open the tank relief valve. |
| **T−** · Lower throttle. Hold for continuous adjustment. | **APU** · Toggle auxiliary power. |
| **MAX** · Set demand to 100%. | **TST** · Test the annunciator lamps. |
| **MIN** · Set demand to zero. | **B+** · Brighten this display. |
| **SEP** · Release the attached booster during ascent at or above 1 km. | **B−** · Dim this display. |

| Bottom key | Page and readouts |
| --- | --- |
| [ENG](docs/guide/engines.jpg) | Thrust, load in g, stage propellant, throttle, FTL state and Q. Drag the blue **THR** strip to set demand. In space the page changes to [transfer speed and leg progress](docs/guide/transfer.jpg), flyby velocity or results. |
| [TKN](docs/guide/tanks.jpg) | Wet mass, stage fuel, thrust, tank pressure or open vent, and acceleration. |
| [PWR](docs/guide/buses.jpg) | Bus selector, voltage, batteries, auxiliary supply and powered displays. |
| [DRV](docs/guide/field.jpg) | Selector, field state, altitude or line-of-sight clearance, lock error, charge and speed. |
| [SYS](docs/guide/checks.jpg) | Electrical status, guidance, stage latch, ignition guard, peak Q and caution state. |

#### Engine actions

The leftmost on-screen action changes with flight phase. **THR −** and **THR +** change demand. The rightmost action shows what the next FTL tap will do. **DISARM** cancels a pending departure. **CUT FTL** ends an active transfer and returns the ship to inertial flight.

| Phase | Ignition action |
| --- | --- |
| Prelaunch | The first tap exposes the switch. The next starts the countdown. Demand must be at least 75% at ignition and liftoff. |
| Countdown | **HOLD** cancels the countdown and clears the FTL arm. |
| Ascent | **CUTOFF** stops the engine. **RELIGHT** restarts it while propellant remains. |
| Near-Earth coast | Below 1,500 km, a restart with upper-stage propellant selects manual flight. Use **GO** for an FTL departure. |
| Alignment, cruise or flyby | **STOP** cuts the transfer. During a distant coast, **DRIVE** requests another transfer. |
| Mission complete or terminated | **RESTART** opens the reset confirmation. **AFT VIEW**, **EVENTS** and **MAP** let you review the flight. |

### GNC

**Guidance, navigation and control (GNC)** occupies the center display. The side keys work across its pages. On the pad, each tap of a pitch, yaw or roll key sets one notch of trim. After liftoff, hold these keys to turn or drag the sphere on **ATT** to steer.

| Left edge, top to bottom | Right edge, top to bottom |
| --- | --- |
| **GDE** · Toggle guidance. Coupling clears trim. | **R−** · Roll left. |
| **P+** · Pitch up. | **R+** · Roll right. |
| **P−** · Pitch down. | **VEL** · Switch velocity reference. |
| **Y−** · Yaw left. | **LOG** · Open the event log and acknowledge a warning. |
| **Y+** · Yaw right. | **B+** · Brighten this display. |
| **ZRO** · Clear trim and rotation rates, then level roll. | **B−** · Dim this display. |

| Bottom key | Page and readouts |
| --- | --- |
| [ATT](docs/guide/guidance.jpg) | Attitude sphere, target, thrust and velocity markers, range or altitude, speed, throttle, angles and trim. The sphere follows the thrust axis during launch and cabin attitude in space. |
| [ORB](docs/guide/orbit.jpg) | Current orbit from position and velocity, including apsides, inclination, eccentricity and period. During field transit this page shows the course, distance, speed, drive state and approach time. |
| [ASC](docs/guide/ascent-plot.jpg) | Recorded altitude and speed against mission time for the first 500 seconds of ascent. |
| [VEC](docs/guide/vectors.jpg) | Position and velocity along the X, Y and Z axes. Check the origin in the header. Compare a field transfer with the [Jupiter-centered view](docs/guide/jupiter-vectors.jpg). |
| [LOG](docs/guide/log.jpg) | Recent mission events with simulated timestamps, newest first. |

The on-screen row provides **MANUAL / GUIDE**, **TRIM 0**, a velocity selector and **EVENTS**. **ECI VEL** gives Earth-centered inertial velocity, so the pad can have speed from Earth's rotation. **LOCAL VEL** uses the current body's frame. **DRIFT** shows the velocity retained beneath the transfer field. Tap **SPEED** to return to the normal readout.

### Nav

| Left edge, top to bottom | Right edge, top to bottom |
| --- | --- |
| **MAP** · Open the full star map. | **CAM** · Switch to the forward camera. |
| **PRV** · Highlight the previous leg. | **AFT** · Look behind the ship. |
| **NXT** · Highlight the next leg. | **SIM** · Cycle the base time multiplier. |
| **SET** · Load the highlighted leg. | **II** · Pause or resume flight. |
| **DIR** · Couple guidance and open the target solution. During an in-space coast, point the ship toward the fix. | **B+** · Brighten this display. |
| **GO** · Toggle the drive for the loaded course. | **B−** · Dim this display. |

| Bottom key | Page and available actions |
| --- | --- |
| [NAV](docs/guide/track.jpg) | Ground track, transfer plot, flyby path or mission results. Tap **ROUTE**, **TARGET** or **STAR MAP**. |
| [RTE](docs/guide/route.jpg) | Five-leg flight plan. Tap a row or **PREV / NEXT**, then **LOAD**. |
| [TGT](docs/guide/target.jpg) | Target, right ascension, declination, required yaw and pitch changes, lock error or [FTL inhibit](docs/guide/direct.jpg). Tap **ROUTE**, **ALIGN** or the drive action. |
| [SKY](docs/guide/tracker.jpg) | Star tracker projected along the viewing direction. Use **STAR MAP** to select a catalog target. |
| [MAP](docs/guide/jupiter-map.jpg) | Interactive three-dimensional chart with search, object information, source, distance and the flight plan. |

### Chart scales

| Scale | What to look for |
| --- | --- |
| **Cislunar** | Earth, the Moon and the local trajectory. Earth is the launch origin. |
| **Solar System** | The Sun, planets, Moon and Pluto. Choose a destination such as Mars or Jupiter. |
| **Nearby stars** | HYG stellar positions. Search named entries such as Ross 248 or Proxima Centauri. |
| **Milky Way** | The galactic center, nearby galaxies and an approximate outline of the disk. |
| **Local Group** | Andromeda, other nearby galaxies and the dashed mission boundary. |
| **2MRS** | Large-scale galaxy distribution from redshift estimates. These background points provide context and cannot be loaded as individual destinations. |

Select a marker, a search result or a flight-plan entry to inspect it. **Set course** commits your selection. **Return to course** closes the map when the active target is already selected. Named destinations outside the five-leg plan usually produce one pass followed by a coast. Crossing the exit boundary ends the mission first.

**Read the chart.** The green **SHIP** marker shows your position. The dotted amber line shows the planned route. Markers are enlarged so you can see them at astronomical distances. Right ascension and declination give the direction from the ship to the selected object. Only named stars and selected nearby stars are available as stellar targets.

**Units.** **AU** is an astronomical unit. **ly**, **kly** and **Mly** are light-years, thousands of light-years and millions of light-years. **Mpc** is a megaparsec. **c** denotes the speed of light. **Q** is dynamic pressure, **g** is acceleration relative to standard gravity, and **TR** is trim in degrees per second.

The sky and map use real catalogs and a fixed Solar System snapshot from **2026-04-12 11:10 UTC**. The simulator computes powered ascent, gravitational coasting and selected two-body flybys. FTL, survey passes, time compression and the 5 Mly exit sphere are game conventions. Read [Sky and map data](docs/DATA.md) for the coordinate frame, sources and limitations.

### Optional keyboard shortcuts

| Keys | Action |
| --- | --- |
| **Space** | Operate ignition directly. A second press during countdown cancels it. |
| **F** / **G** | Toggle the drive / toggle guidance. |
| **W** / **S** | Increase / decrease throttle. |
| **↑** / **↓** | Pitch up / down. |
| **←** / **→** or **A** / **D** | Yaw left / right. |
| **Q** / **E** | Roll left / right. |
| **N** / **H** | Open the star map / flight controls. |
| **V** / **X** | Change view / cycle the base rate. |
| **P** / **M** | Pause or resume / mute or unmute. |
| **R** | Open the restart confirmation. |

With a knob focused, use the arrows to adjust it or **Home** to center it. On the throttle strip, **Home** sets zero and **End** sets full demand. The cockpit releases held inputs when the window loses focus.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The browser cannot connect | Keep `npm run dev` running and use the exact local URL printed in the terminal. If WebGL 2 is unavailable, enable browser hardware acceleration and reload. |
| The controls are out of sight | Tap the camera icon to return from an exterior view. On a narrow screen, select **Drive** for ignition or **Engines** for the touchscreen buttons. |
| The panels are dark or **Bus offline** appears | Press the **APU** lamp. Set **PWR BUS** to **AUTO** and reconnect at least one battery. Confirm **PWR** lights before switching the APU off. |
| No countdown starts | Resume if paused. Check power, reset the **ABORT** switch, press **MAX** and flip the exposed ignition lever. An open guard alone leaves the ship at **Prelaunch**. |
| **Set course** is unavailable | Select a destination at least 10,000 km away. Earth is the launch origin. After the flight ends, restart before choosing a new course. |
| **Coast** after launch | The drive may be on standby. Load the desired course, confirm **AUTO** and press **GO** once. |
| **Orbit wait** or **EARTH OCCULTATION** | Check **DRV**. If **ARMED**, wait for the track to clear. If the drive rejected an unsafe path and is disarmed, wait for clearance or select another target before engaging again. |
| **Aligning** persists or **Course deviation** appears | Check **TGT**. Charge builds below 5° of pointing error. In cruise a deviation over 38° cuts the field. Clear trim, tap **DIR** and engage **GO** only if the drive has cut out. |
| The ship keeps turning | Release any held steering control and press **ZRO**. If **MANUAL** is still showing at the top right of **GNC**, tap **GUIDE** to restore **AUTO**. If only the view moved, release the window drag. |
| The route changed but the ship is stationary | Confirm **LOAD** or **Set course**. Check that the game is running and throttle is above zero. Resume with **GO** if the drive is idle. |
| **Terminated** | Open **EVENTS** to review the cause. Confirm **Restart flight** and retry with full throttle and automatic guidance. Ground impact, excessive dynamic pressure and a crew abort can end a launch. |

[Quick start](#quick-start) · [Full tutorial](#full-tutorial) · [Feature list](#feature-list) · [Project setup](README.md) · [Imagery credits](docs/ART.md)

*All images are in-game captures from Universe by Frank. Selected views include station labels and control outlines added for this guide. The timing table uses the default 1× setting. Some screenshots show accelerated practice flights.*
