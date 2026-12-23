# Universe by Frank · Pilot's guide

[Quick start](#quick-start) · [Full tutorial](#full-tutorial) · [Flyby or orbit](#flyby-or-orbit) · [Feature list](#feature-list) · [Troubleshooting](#troubleshooting)

Launch from Kennedy Space Center, fly past the Moon, Saturn, Ross 248, Sagittarius A* and Andromeda, then leave the Local Group. You can fly the entire mission with a mouse or touchscreen. A guided flight takes about **4 minutes 51 seconds** at the default settings.

## Quick start

Open [the flight deck](https://frankyang0610.github.io/universe/) in a browser with WebGL 2. Start at **Prelaunch**. Check **THR 100%** on the left, **AUTO** in the center and **NEXT MOON** on the right.

<details>
<summary><strong>Optional local setup</strong></summary>

Install Node.js 22.18 or newer. From the [repository](https://github.com/FrankYang0610/universe), choose **Code → Download ZIP**, extract it and open a terminal in the folder containing **package.json**. If you already have the project, open that folder directly.

```sh
npm ci
npm run dev
```

Keep the terminal open. Visit the **Local** address printed by Vite in a browser with WebGL 2 and hardware acceleration enabled. On later visits, start the server again with `npm run dev`. Use **Ctrl+C** in the terminal to stop it.

</details>

![Five cockpit stations from left to right. Power controls the batteries, Engines controls thrust, GNC controls attitude, Nav selects the course and Drive contains the ignition switch and drive selector.](docs/guide/deck.jpg)

**Start at the far right.** On a narrow screen, tap **Drive** above the instruments. Leave the red **ABORT** guard on the left closed. The colored outlines and station labels in these pictures are guide annotations.

| 1 · Guard | 2 · Lever | 3 · Mode |
| --- | --- | --- |
| ![Closed red IGNITION guard beside the MODE dial.](docs/guide/guard.jpg) | ![With the guard lifted, the silver switch is exposed below it.](docs/guide/lever.jpg) | ![The switch is up and the pointer on MODE has turned clockwise to ON.](docs/guide/mode.jpg) |

1. **Lift the guard.** Tap the red **IGNITION** cover once.
2. **Start the countdown.** Tap the exposed silver lever once. The clock starts at **T−5**.
3. **Arm the drive.** Tap the right edge of **MODE** once to turn it from **STBY** to **ON**. You can do this during the countdown or ascent.

Keep the throttle at 100% and guidance on **AUTO**. The rocket lifts off, separates the booster and steers automatically. At **100 km** the ship can begin aligning for the lunar warp transfer.

**Check the left display.** When it reads **DRV ARMED**, the button underneath says **DISARM**. Leave it alone. The ship will follow all six legs until **Group cleared** appears at the top and **MISSION COMPLETE** appears on the right.

**Prefer the touchscreen?** From a fresh start, choose **Engines**, tap **IGNITION** twice, then tap **ARM** once. This operates the same controls as the three steps above. [See the two button states](#launch-and-ascent).

**Want to stay at the Moon?** Before launch, tap **TGT → ORBIT** on the right display. Then start the same flight. [Follow the orbital tutorial](#flyby-or-orbit) to release and continue.

## Full tutorial

[Launch and ascent](#launch-and-ascent) · [Six-leg flight](#six-leg-flight) · [Flyby or orbit](#flyby-or-orbit) · [Drive profiles](#drive-profiles) · [Relativity](#read-the-clocks-and-the-sky) · [Galactic center](#the-galactic-center) · [Manual flight](#manual-flight) · [Change course](#change-course) · [Star map](#star-map) · [Mission completion](#mission-completion)

### Launch and ascent

On a wide screen you can reach all five stations at once. On a narrow screen, tap a station name to slide the console into view. The message strip below the window gives the next instruction, identifies a control under the pointer or reports an event.

**How to read the instructions.** In **GNC → ATT**, find the center station labeled **GNC** in the [cockpit picture](docs/guide/deck.jpg), then press **ATT** along its bottom edge. The bottom keys change pages. The side keys operate controls. You can also tap the action names along the bottom of the live screen.

| Find the switch on a narrow screen | Check the first destination on **Nav → NAV** |
| --- | --- |
| ![Drive selected in the station strip. The ignition guard and MODE selector are at lower right.](docs/guide/stations.jpg) | ![Ground track at pad 39A with a dashed predicted path, Moon as the next target and leg 01 of 06.](docs/guide/track.jpg) |
| Tap **Drive** for the guard and selector, or **Engines** for the touchscreen launch sequence. | **01 / 06** and **NEXT MOON** confirm the default plan. The dashed amber line predicts the ground track from your current controls. |

At the pad, check **GNC → ATT**. The green **AUTO** at the upper right is the current guidance mode. **MANUAL** at the bottom is the action you can take. If the upper right already says **MANUAL**, tap **GUIDE** once to restore **AUTO**.

| Ready | Armed | Ascent |
| --- | --- | --- |
| ![ENG page with throttle at 100 percent, zero thrust, IGNITION and ARM highlighted.](docs/guide/engines.jpg) | ![DRV ARMED in green above a button now labeled DISARM.](docs/guide/armed.jpg) | ![Stage one burning with falling propellant, 83.9 percent thrust, 1.68 g and 31.8 kPa of dynamic pressure.](docs/guide/burn.jpg) |

- **Ready.** The blue **THR** bar shows how much thrust you request. Zero actual **THRUST** is normal before ignition.
- **Armed.** Use **MODE**, **ARM** or **GO** once. Each toggles the same drive, so a second press can disarm it.
- **Ascent.** Watch **STG 1** fall as the booster burns fuel. Here, automatic control has reduced actual thrust to 83.9% while the demand stays at 100%.

Follow the [three launch steps](#quick-start). To cancel during countdown, flip the ignition lever again. This also disarms the drive. After liftoff, the same lever cuts or relights the engine.

Watch **Q**, the dynamic pressure of the airflow, in kilopascals (kPa). The **Max Q passed** message tells you the pressure has started to fall. A reading above 60 kPa ends the flight. Leave **SEP** alone for automatic booster separation. Open **GNC → LOG** to see these events and the 100 km crossing.

### Six-leg flight

The left screen changes from rocket telemetry to transfer data. **Aligning** means the ship is pointing at the planned entry. **Engines → DRV** shows clearance, pointing error and charge. Keep the error under **5°** until charge reaches 100%. **AUTO** handles this on the planned route.

| Transfer to an encounter | Pass a body |
| --- | --- |
| ![Saturn transfer with a green ship, amber entry marker, distance to entry and time to approach.](docs/guide/cruise.jpg) | ![Moon flyby showing the green flown path meeting the amber forecast near PE, 4,863 km above the surface.](docs/guide/lunar-pass.jpg) |
| **SHIP** is your position. **ENTRY** marks the start of free fall. **APPROACH** gives the estimated time to that state at the current profile rate. | **PE** marks periapsis, the closest approach. Green shows the path flown. Amber shows the remaining arc. The timer changes from **T−** to **T+** as you pass PE. |

The toolbar reads **Warp transit** at or below light speed and **Warp cruise** above **1 c**. The lunar transfer stays below light speed. **Sublight** identifies the 1 g interstellar flight. During a **Flyby** the vessel follows a free-fall trajectory. **Survey** carries the ship past an observation point at a steady local speed.

Use the following times to catch each pass. They are minutes and seconds since the five-second countdown began at **1×**, with full throttle, **Automatic time scaling** enabled and no pauses. They refer to your playing time. The two physical clocks run independently of this schedule.

| Arrival and time | What to watch |
| --- | --- |
| 01 · Moon **0:55** | Compare altitude on the right with the predicted low point at **PE**. |
| 02 · Saturn **1:39** | Watch the rings sweep across the window. Read the local flyby speed on the left. |
| 03 · Ross 248 **2:30** | From **2:00** the 1 g engine accelerates and then brakes. Compare the clocks while the forward star field compresses. |
| 04 · Sagittarius A* **3:14** | Watch for the bent image of the disk. Compare **LAPSE** with the ship clock rate near closest approach at **3:28**. |
| 05 · Andromeda **4:20** | On **NAV**, watch the arrow coast 21,120 km in 8.8 seconds at 2,400 km/s. **NEXT** names the exit. |
| 06 · Local Group exit **4:51** | Cross the mission boundary on the outbound track toward KKH98. Look for **Group cleared**. |

| Moon | Ross 248 | Andromeda |
| --- | --- | --- |
| ![The Moon seen through the forward window near closest approach.](docs/guide/moon.jpg) | ![The red dwarf Ross 248 during the third pass.](docs/guide/ross.jpg) | ![Andromeda's disk during the galactic survey.](docs/guide/andromeda.jpg) |

![Saturn and its rings. The three screens report speed, attitude and the Schwarzschild flyby with its nearest point marked PE.](docs/saturn.jpg)

**Read the Saturn instruments together.** The left screen shows **22.88 km/s** relative to Saturn. The center **RANGE** is **348,002 km** to its center. The right **ALTITUDE** is **287,734 km** above the reference surface. The difference gives Saturn's modeled radius. [Recover the speed from the other two screens](MATHS.md#the-saturn-example).

### Flyby or orbit

**For a first orbital flight, leave the Moon selected.** Set the arrival on the right display before engaging the drive. On a phone, select the **Nav** station. These controls operate directly on the glass.

| Choose an arrival on **TGT** | Inspect the plan on **GNC → ORB** |
| --- | --- |
| ![The Moon target page with ORBIT selected, PE set to 4,863 km and a predicted entry speed of 498 m/s.](docs/guide/arrival.jpg) | ![The center display predicts the lunar periapsis and apoapsis heights, radial period and periapsis speed.](docs/guide/solution.jpg) |

1. Tap **TGT** below the right display, or tap **TARGET** on the **NAV** page. **FLYBY** is the default. Select **ORBIT** to stay around the body. The game computes a new arrival state immediately.
2. Use **−** or **+** beside **PE** to change the closest altitude. Each tap changes the distance from the center by a quarter of the default radius. The minimum is the route's planned radius and the maximum is three times that value. A higher setting changes the entry speed. On a bound orbit it also changes the farthest altitude and period.
3. Start ignition, then arm the drive once. If already in space, tap **GO**. Once alignment begins the solution is locked. During the transfer, **ORB** shows the planned arrival and **NAV** displays the remaining distance. **BRAKING** means the drive is already reducing speed.
4. Watch **NAV** switch to the encounter plane. The short cyan segment leads to the entry. The dashed amber curve is the planned free-fall path. The green arrow follows the ship, and the solid green line records the part of the current pass or orbit already flown.

| **FLYBY** on approach | **ORBIT** on approach |
| --- | --- |
| ![The Moon transfer joins the open amber path at IN and will pass the marked PE before escaping.](docs/guide/approach.jpg) | ![The ship approaches the far side of the ellipse tangentially at AP.](docs/guide/insertion.jpg) |
| **IN** marks entry. The rocket reaches the Moon's open path at about 1.62 km/s. After **PE** the spacecraft recedes and automatically aligns for Saturn. | **AP** marks apoapsis. The rocket reaches the bound path at about 498 m/s, moving sideways. Follow **ORBIT 1**, then **ORBIT 2**. The next leg waits for you. |

| Watch the current cycle on **NAV** | Verify the orbit on **ORB** |
| --- | --- |
| ![The Moon is at the focus of an ellipse. The arrow has moved away from AP toward PE.](docs/guide/elliptic.jpg) | ![The Moon orbit page reports an eccentricity of one third, a 24 hour 33 minute period and positive apsis altitudes.](docs/guide/elements.jpg) |

**Check the result.** With the default lunar radius, **PE** is 4,863 km above the surface and **AP** is 11,463 km. The radial period is 24 h 33 min of mission time. With automatic scaling on, successive cycles take 42 pilot seconds at 1×. At Sagittarius A* they take 64 seconds. The two charts use different orientations. **NAV** keeps a fixed direction in the orbital plane. **ORB** rotates with the current radius.

**To leave orbit**, tap **GO** once or use **RELEASE**. Guidance releases the spacecraft into a coast. The toolbar changes to **Inertial** and gravity keeps acting. A standard arrival loads the next leg with **FLYBY** restored. Review **TGT**, then tap **GO** again to leave. If the local body blocks the course, you may see **Orbit wait** even after alignment starts. Leave the drive armed to resume automatically when the target clears the limb, or tap **GO** again to cancel and coast. For a custom destination, choose a new course before reengaging.

| During the wait | Once clear |
| --- | --- |
| ![The target is Saturn. INHIBIT shows MOON IN WAY and the drive remains armed.](docs/guide/lunar-wait.jpg) | ![The target is still Saturn. The arrival plan is locked and the alignment error is down to 0.1 degrees.](docs/guide/lunar-clear.jpg) |

**Try a blocked departure.** In a default lunar orbit, watch the left **CYCLE** gauge. At about 75%, tap **GO** twice in quick succession. If the Moon crosses the route to Saturn during the turn, open **TGT** to see **MOON IN WAY**. Wait a few seconds and reopen **TGT** after the display switches to **NAV**. The drive is aligning again. [See the calculation behind the wait](MATHS.md#how-fast-can-the-orbit-advance-while-waiting).

**Availability.** The Moon, planets, Sun, Ross 248 and Sagittarius A* have modeled gravitational fields. For a target without a modeled mass, the ship drifts through a survey. On [the survey display](docs/guide/survey.jpg), **FROM FIX** counts up from the start of the drift and **SURVEY LEFT** counts down to the next leg. The Local Group boundary has a dedicated braking target. [Explore the arrival geometry and derivations](MATHS.md#handoff-between-a-track-and-an-encounter).

### Drive profiles

On **Engines → DRV**, choose the drive before alignment. **PLAN** follows the default route. **1 G** or **WARP** replaces the profile for the selected leg. The plan resumes after that encounter. If the ship is already aligning or moving under drive power, tap **STOP** first. Recheck the target before arming again.

| Choose a profile | Check a warp transfer |
| --- | --- |
| ![The drive page at the pad with PLAN, 1 G and WARP highlighted. The lunar flight takes 16 coordinate seconds at full demand.](docs/guide/profiles.jpg) | ![A moving bubble with a 855 c coordinate shift. The amber line marks a null point 211.7 meters ahead. The local velocity at the center is zero.](docs/guide/wall.jpg) |

1. **PLAN** uses warp for the Moon, Saturn, the Galactic center, Andromeda and the exit. It uses constant proper acceleration toward Ross 248. Leave it selected to experience both types of flight.
2. **1 G** sets the forward acceleration limit to one standard gravity. **THR** scales acceleration. At zero demand the ship coasts until braking is needed. The controller reserves room for automatic 1 g braking. Long trips include a coast at 0.99 c.
3. **WARP** follows a prescribed Alcubierre bubble. **THR** changes the rate of progress. The left page shows the shape of the wall. [See the full cockpit during warp](docs/guide/warp.jpg). **SHIFT** is the bubble's coordinate speed. **LOCAL v/c** is the speed relative to the local frame inside the bubble. It reads zero in mid-cruise. Watch **LOCAL DRIFT** rise as the field hands over to the receiving orbit. The amber line appears when a forward light ray can no longer gain ground at the marked distance.
4. **ARM** queues departure on the pad or during ascent. In space the same control engages the selected drive. **DISARM** cancels a queued departure. **STOP** cuts a live transfer or releases a flyby to free flight. **RELEASE** leaves a bound orbit under free propagation.

Try a direct comparison. From the pad choose **Nav → RTE → 03 ROSS 248 → LOAD**. Tap **DRV → 1 G**, read the two estimated times, then tap **WARP** and compare them. Select **PLAN** again for the standard profile. Estimates cover the planned transfer to the next entry state. They exclude launch, alignment and the pass.

### Read the clocks and the sky

Press **REL** below the center display. **CLOCKS** compares **MISSION / T**, the elapsed coordinate time across all flight segments, with **SHIP / τ**, the elapsed time aboard. Tap the time on the toolbar to switch it between **T+** and **τ+**. Both begin at liftoff.

![The Ross 248 transfer during the acceleration phase. The left display shows 1 g and the center shows the clocks falling out of step.](docs/guide/torch.jpg)

| Check the automatic braking | Watch velocity change the sky |
| --- | --- |
| ![The sublight drive in BRAKING at minus 1 g. Local speed exceeds 0.98 c.](docs/guide/braking.jpg) | ![The LIGHT page during the Ross transfer. Directions crowd toward the velocity arrow and the front frequency rises.](docs/guide/optics.jpg) |

- **LOCAL v/c** gives speed divided by light speed. **LORENTZ** grows as the ship approaches light speed. **LAPSE** tells you how fast a local stationary clock runs in a static gravity field. Divide **LAPSE** by **LORENTZ** to get **dτ/dt**, ship seconds per mission second.
- **CLOCK DIFFERENCE** is cumulative. **GRAVITY DELAY** and **MOTION DELAY** split it using the game's reference frames. On the standard 1 g leg, about **12.117 years** pass in the transfer frame and **4.906 years** on board.
- **LIGHT** shows how source directions and frequencies change relative to the velocity arrow. A ratio above one indicates higher frequency. **SIDE RAY** shows where a source originally 90° from forward appears. During warp this page switches to [the bubble's optical and energy readings](docs/guide/warp-light.jpg).
- **ATTITUDE** returns to the steering sphere. **EVENTS** opens the log. If **ATT** was visible, the center screen automatically brings up **REL** at the start of the 1 g leg, during the black hole encounter and at completion.

### The Galactic center

![The Sagittarius A* flyby from the cockpit. The orbiting disk appears both in front of the shadow and arched over it.](docs/guide/sagittarius.jpg)

On **Nav → NAV**, follow the dashed path toward **PE**. Light from the far side of the disk can reach the eye from above or below the hole. The two sides of the gas disk differ in brightness as the gas rotates. This view uses a nonrotating black hole, a simulated disk and a widening camera. [See how the rays are traced](MATHS.md#light-around-a-black-hole).

| **REL → CLOCKS** at closest approach | **REL → LIGHT** in the same region |
| --- | --- |
| ![In the strong field the lapse is about 0.935 and the clock rate about 0.864.](docs/guide/black-hole-clocks.jpg) | ![Front, rear and stationary frequency ratios including the receiver's gravitational shift.](docs/guide/receiver.jpg) |

Near periapsis a stationary clock would gain about 0.935 seconds per mission second. The moving ship gains about 0.864. Over the whole 28-second playback of the pass, the difference between the two onboard time readouts grows by roughly **666 seconds**. Watch the delay counters for small changes when the years display appears steady.

For an uninterrupted first flight continue to [Mission completion](#mission-completion). The exercises below are for a second flight.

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
3. Watch **LOCK ERROR** for the total angle between the ship and the fix. When it turns green below **5°**, tap **ARM** or **GO** once. Keep the error below 5° while the drive charges. Aim as close to zero as possible.
4. When **Warp transit** appears, press **DIR** to let guidance finish the approach. Switch to **NAV** to watch the lunar pass.

| Correct left with **Y−** | Ready to engage |
| --- | --- |
| ![Moon target with DELTA YAW at minus 11.2 degrees and total lock error at 9.3 degrees in amber.](docs/guide/aim-offset.jpg) | ![After the correction, yaw, pitch and lock error all read zero. The GO control is at bottom right.](docs/guide/aim-locked.jpg) |

**Why are the angles different?** The first picture calls for a yaw change of −11.2° at the current pitch. That corresponds to a 9.3° angle in space. Use the signed deltas to choose which way to steer and the total error to check the lock.

**To stop a transfer**, press the **GO** bezel key again or tap **STOP**. A 1 g cutoff preserves the ship's momentum. A warp cutoff displays **Releasing** while the field decays over up to 1.25 seconds. Allow room to coast. Local drift survives, and near a body gravity continues to act. Releasing a flyby puts the ship into free fall at its current velocity.

**Manual control in space.** During warp the field turns toward the nose. Pointing error slows the transfer and an error above 38° starts a cutoff. Press **DIR** or **GDE** to recouple. The drive first releases the old field, then replans from your current motion. During a 1 g burn steering rotates the cabin. The drive solves for thrust and braking directions, and changing throttle updates the plan. Use **STOP**, select a new destination and press **GO** to change course.

### Change course

Try skipping to Ross 248. From the pad, load this course before launching. In flight, loading a different course interrupts the current transfer and leaves you coasting.

| 1 · Choose a leg | 2 · Check the target and engage |
| --- | --- |
| ![RTE page with Ross 248 highlighted in row 03. The old 01 of 06 route remains active until LOAD is pressed.](docs/guide/route.jpg) | ![TGT page confirming Ross 248 and leg 03 of 06 with ALIGN, GO and the two arrival modes.](docs/guide/target.jpg) |
| Open **Nav → RTE** or tap **ROUTE**. Tap **03 ROSS 248**, then **LOAD**. The physical buttons **PRV**, **NXT** and **SET** do the same job. | Verify **03 / 06** and **ROSS 248**. In space, tap **ALIGN** or **DIR**, then **ARM** or **GO** once. At the pad, arm the drive and start ignition. |

A highlighted row is a preview. **LOAD** changes the active leg. A standard stop keeps the rest of the itinerary, so this choice takes you on to Sagittarius A*, Andromeda and the exit. Tap **NAV** to return to the live track.

### Star map

**Exercise 4 · Fly to Jupiter.** Start a new flight at the pad. Open **Star map** from the toolbar or press the top-left **MAP** key on **Nav**. The simulation pauses while the chart is open.

1. Search for **Jupiter** and select the result. You can also open **Solar System** and select the planet directly.
2. Check the object's name, **Ship range** and **Source**. The chart measures range to the center. The route list uses nominal fixes. During a gravitational transfer **NAV** measures distance to the computed entry state.
3. Tap **Set course**. Check for **DIRECT** on the right display. Tap **GO** once, start ignition and leave **AUTO** on.
4. Expect **Orbit wait** if Earth blocks the track. Leave the drive armed while orbital motion opens a clear path. The ship will align and depart automatically.
5. After **Flyby complete**, the ship enters **Inertial** flight. Choose a standard leg on **RTE**, tap **LOAD**, then use **DIR** and **GO** to resume the main route.

![Jupiter selected in the Solar System view. The panel shows a range of 5.25 AU, JPL Horizons as the source and the Set course button above the flight plan.](docs/guide/jupiter-map.jpg)

Drag the chart to rotate it. Scroll, pinch or use **+** and **−** to change range. **Center ship** moves the chart origin to the vehicle. **Reset view** restores the current scale's starting view. Close with **×** to leave the course unchanged.

| Earth blocks departure | Jupiter flyby complete |
| --- | --- |
| ![Warp drive still armed with clearance marked OCCULTED while Earth blocks the course.](docs/guide/occulted.jpg) | ![The ORB page now uses Jupiter's gravity and shows ESCAPE and an unbound orbit.](docs/guide/jupiter-orbit.jpg) |
| **OCCULTED** means a body blocks the course. The drive can stay armed during ascent or in a safe parking orbit. | **ESCAPE** and **UNBOUND** are normal after this pass. The plotted open curve is the ship's local trajectory as it leaves Jupiter. |

### Mission completion

The ship completes the mission as it crosses the dashed boundary, **5 million light-years from the midpoint of the Milky Way and Andromeda**. The right display shows **6.243 million light-years from Earth** on the standard route. The two distances use different origins.

| **Engines → ENG** · Flight results | **Nav → NAV** · Boundary crossing |
| --- | --- |
| ![End-of-flight readouts for peak speed and load, with Restart, Aft view, Events and Map controls.](docs/guide/summary.jpg) | ![The green ship reaches the dashed Local Group limit with MISSION COMPLETE on the navigation display.](docs/guide/exit.jpg) |

On the final leg, **NAV** labels the destination **LIMIT**. Guidance schedules braking so the warp shift or the 1 g drive speed reaches zero at this point. Selecting a galaxy beyond the sphere also gives you a course that ends at the limit. **PEAK SPEED** records the highest travel speed reached, including the warp shift. On the standard flight, **25.41T c** means 25.41 trillion times light speed in the prescribed warp geometry. **PEAK LOAD** records the highest launch load, about **4.01 g**.

| **DRV** · Review both drives | **REL** · Compare the elapsed clocks |
| --- | --- |
| ![Final drive record. Peak local v/c is 0.987457 and peak warp shift is 25.41 trillion c.](docs/guide/record.jpg) | ![The full cockpit at the exit with 12.12118 years of mission time and 4.91029 years aboard.](docs/guide/boundary.jpg) |

Choose **AFT VIEW** to look back, **EVENTS** to review the flight, or **MAP** to see the full track across the Local Group. **RESTART** asks for confirmation before clearing your flight. To explore another destination, start a fresh mission.

[Back to quick start](#quick-start) · [Feature list](#feature-list) · [Troubleshooting](#troubleshooting)

## Feature list

[Toolbar](#toolbar-and-views) · [Hardware](#power-and-drive-hardware) · [Lamps](#annunciators) · [Engines](#engines) · [GNC](#gnc) · [Nav](#nav) · [Map scales](#chart-scales) · [Keyboard](#optional-keyboard-shortcuts)

| Flight capability | Where to try it |
| --- | --- |
| Two-stage launch | [Launch and ascent](#launch-and-ascent) covers ignition, automatic staging, pressure limiting and the live ground track. The flight model accounts for changing mass, thrust, drag, gravity and Earth's rotation. |
| Orbit and free flight | [Manual flight](#manual-flight) shows how to reach orbit, read the low and high points of the orbit, change attitude and steer toward a fix. The flight computer predicts your path from the current position and velocity. |
| Interstellar travel | [Six-leg flight](#six-leg-flight) follows an automatic route with [1 g and warp profiles](#drive-profiles), gravitational flybys and a galactic survey. |
| Arrival guidance | [Flyby or orbit](#flyby-or-orbit) covers the selectable periapsis, approach preview, insertion at apoapsis, repeated cycles and release to coast. |
| Relativity instruments | [Compare clocks](#read-the-clocks-and-the-sky), local velocities, frequency ratios, aberration and warp geometry. The drive record separates local speed from peak shift. |
| Black hole | [The Galactic center](#the-galactic-center) features a [Schwarzschild flyby](docs/guide/black-hole-orbit.jpg), a [live trajectory](docs/guide/black-hole-nav.jpg), bent light rays, a rotating disk and gravity-dependent clock rates. |
| Navigation and diversion | [Change course](#change-course) skips to another leg. The [star map](#star-map) lets you search catalogs, inspect object coordinates and fly a custom course. |
| Cockpit systems | [Power and drive hardware](#power-and-drive-hardware) covers animated switches, rotary controls, power routing, tank relief, abort and trim. All three displays have working touch controls and adjustable brightness. |
| Review and replay | [Mission completion](#mission-completion) shows where to find peak speed, peak load, recent events and the flight track, then start another mission. |

### Toolbar and views

![Top bar with the mission phase, clock and rate followed by the star map, settings, camera, audio, pause and full-screen icons.](docs/guide/toolbar.jpg)

| Control | What it does |
| --- | --- |
| Phase and clock | Shows the phase and **T−** countdown. Tap the clock to switch between **T+** coordinate time and **τ+** ship time after liftoff. Long flights include elapsed years and days. |
| Rate beside the clock | Cycles the base rate through **1× → 2× → 5× → 10× → 1×**. The number shown includes automatic acceleration. Hover to check the base rate. |
| Ringed planet · **Star map** | Pauses flight for chart inspection, target selection and route planning. |
| Sliders · **Controls** | Opens volume, **Reduce motion**, **Automatic time scaling**, optional shortcuts and **Restart flight**. Use **Back to cockpit** to close. |
| Camera · **Change view** | Switches between the cockpit and an unobstructed forward view. From either exterior view, use the camera to return. |
| Speaker | Mutes or restores sound. Adjusting the volume slider also unmutes audio. |
| Pause | Freezes or resumes flight. Resume before trying to steer or turn a dial. Opening and closing a menu preserves a manual pause. |
| Full screen | Enters or leaves full screen when supported by the browser. |
| Window | Drag to look around. Release to return to the ship's viewing direction. |

**Reduce motion** suppresses engine shake, reduces drive effects and makes station changes immediate. **Automatic time scaling** compresses ascent, an armed orbital wait, sublight journeys and gravitational encounters. The clock rate tapers into each free-fall segment and eases back down as a flyby ends. Keep this enabled for a normal playthrough. With it off at 1×, a year of coordinate time takes a year to play.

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
| **ABORT** | Open the left guard, then flip the switch. At the pad it cancels the countdown and disarms the drive. During alignment, cruise or a flyby it cuts the transfer. During ordinary ascent or coast it terminates the flight. Reset a latched switch before relaunching or rearming. |
| **ROLL**, **PITCH**, **YAW** | Set a sustained angular rate in 0.5°/s steps up to ±9°/s. Changing trim selects manual control. |
| **IGNITION** | Open the right guard and flip the switch. The action depends on flight phase. See [Engine actions](#engine-actions). |
| **MODE** | **ON** arms or engages the selected drive. Returning to **STBY** or **OFF** disarms or cuts it. This selector controls the transfer drive independently of the rocket engine. |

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
| **IGN** · Open the guard or operate ignition. | **ARM** · Arm, engage, disarm or cut the drive. |
| **T+** · Raise throttle. Hold for continuous adjustment. | **VNT** · Open the tank relief valve. |
| **T−** · Lower throttle. Hold for continuous adjustment. | **APU** · Toggle auxiliary power. |
| **MAX** · Set demand to 100%. | **TST** · Test the annunciator lamps. |
| **MIN** · Set demand to zero. | **B+** · Brighten this display. |
| **SEP** · Release the attached booster during ascent at or above 1 km. | **B−** · Dim this display. |

| Bottom key | Page and readouts |
| --- | --- |
| [ENG](docs/guide/engines.jpg) | Thrust, load in g, stage propellant, throttle, drive state and Q. Drag the blue **THR** strip to set demand. In space the page changes to [transfer speed and leg progress](docs/guide/transfer.jpg), flyby velocity or results. |
| [TKN](docs/guide/tanks.jpg) | Wet mass, stage fuel, thrust, tank pressure or open vent, and acceleration. |
| [PWR](docs/guide/buses.jpg) | Bus selector, voltage, batteries, auxiliary supply and powered displays. |
| [DRV](docs/guide/profiles.jpg) | Choose **PLAN**, **1 G** or **WARP**. Inspect time estimates, clearance, charge, [sublight acceleration](docs/guide/braking.jpg), [bubble data](docs/guide/wall.jpg) or the final drive record. |
| [SYS](docs/guide/checks.jpg) | Electrical status, guidance, stage latch, ignition guard, peak Q and caution state. |

#### Engine actions

The leftmost on-screen action changes with flight phase. **THR −** and **THR +** change demand. The rightmost action shows what the next **ARM** tap will do. **DISARM** cancels a pending departure. **STOP** disengages the current transfer. **PROFILE** opens **DRV** while the drive is running.

| Phase | Ignition action |
| --- | --- |
| Prelaunch | The first tap exposes the switch. The next starts the countdown. Demand must be at least 75% at ignition and liftoff. |
| Countdown | **HOLD** cancels the countdown and disarms the drive. |
| Ascent | **CUTOFF** stops the engine. **RELIGHT** restarts it while propellant remains. |
| Near-Earth coast | Below 1,500 km, a restart with upper-stage propellant selects manual flight. Use **GO** for a drive departure. |
| Alignment, cruise or flyby | **STOP** cuts the transfer. During a distant coast, **DRIVE** requests another transfer. |
| Captured orbit | **RELEASE** keeps the state and returns to a coast. **GO** engages the next departure. |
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
| [ORB](docs/guide/orbit.jpg) | Current orbit from position and velocity, including apsides, inclination, eccentricity and period. In transit to a massive body it shows the [arrival solution](docs/guide/solution.jpg). |
| [ASC](docs/guide/ascent-plot.jpg) | Recorded altitude and speed against mission time for the first 500 seconds of ascent. |
| [VEC](docs/guide/vectors.jpg) | Position and local velocity or warp shift along the X, Y and Z axes. Check the origin in the header. Compare a warp transfer with the [Jupiter-centered view](docs/guide/jupiter-vectors.jpg). |
| [REL](docs/guide/sublight-clocks.jpg) | Mission and ship time, clock difference, local speed, Lorentz factor, lapse and rate. Tap **LIGHT** for [frequency and angle changes](docs/guide/optics.jpg) or [warp diagnostics](docs/guide/warp-light.jpg). |

On **ATT**, the screen row provides **MANUAL / GUIDE**, **TRIM 0**, a velocity selector and **EVENTS**. **SPEED** uses airspeed during ascent. **LOCAL VEL** uses the local static frame, so the pad shows about 408 m/s from Earth's rotation. During warp, **SHIFT** shows coordinate travel and **LOCAL VEL** reads zero. Tap **SPEED** to return to the normal flight readout.

Press **LOG** on the right bezel or tap **EVENTS** for the [flight log](docs/guide/log.jpg). The newest event appears first. Press **ATT** to return to the steering sphere.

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
| [NAV](docs/guide/track.jpg) | Ground track, transfer plot, approach, flyby, bound orbit or mission results. Tap **ROUTE**, **TARGET** or **STAR MAP**. |
| [RTE](docs/guide/route.jpg) | Six-leg flight plan. Tap a row or **PREV / NEXT**, then **LOAD**. |
| [TGT](docs/guide/target.jpg) | **FLYBY / ORBIT**, **PE − / +**, predicted speed and turn angle or apoapsis for modeled masses. **DIR** or steering shows yaw and pitch corrections. Other targets show sky coordinates. Check lock error or the [departure inhibit](docs/guide/direct.jpg). |
| [SKY](docs/guide/tracker.jpg) | Named stars in the viewing direction with aberration or warp deflection. Near the black hole this instrument remains a catalog reference and omits the gravitational lens. Use **STAR MAP** to select a catalog target. |
| [MAP](docs/guide/jupiter-map.jpg) | Interactive three-dimensional chart with search, object information, source, distance and the flight plan. |

### Chart scales

| Scale | What to look for |
| --- | --- |
| **Cislunar** | Earth, the Moon and the local trajectory. Earth is the launch origin. |
| **Solar System** | The Sun, planets, Moon and Pluto. Choose a destination such as Mars or Jupiter. |
| **Nearby stars** | HYG stellar positions. Search named entries such as Ross 248 or Proxima Centauri. |
| **Milky Way** | Sagittarius A* at the galactic center, nearby galaxies and an approximate outline of the disk. |
| **Local Group** | Andromeda, other nearby galaxies and the dashed mission boundary. |
| **2MRS** | Large-scale galaxy distribution from redshift estimates. These background points provide context and cannot be loaded as individual destinations. |

Select a marker, a search result or a flight-plan entry to inspect it. **Set course** commits your selection. **Return to course** closes the map when the active target is already selected. Named destinations outside the six-leg plan usually produce one pass followed by a coast. Crossing the exit boundary ends the mission first.

**Read the chart.** The green **SHIP** marker shows your position. The dotted amber line shows the planned route. Markers are enlarged so you can see them at astronomical distances. Right ascension and declination give the direction from the ship to the selected object. Only named stars and selected nearby stars are available as stellar targets.

**Units.** **AU** is an astronomical unit. **ly**, **kly** and **Mly** are light-years, thousands of light-years and millions of light-years. **Mpc** is a megaparsec. **c** denotes the speed of light. **Q** is dynamic pressure, **g** is acceleration relative to standard gravity, and **TR** is trim in degrees per second.

The sky and map use real catalogs and a fixed Solar System snapshot from **2026-04-12 11:10 UTC**. The simulator computes powered ascent, special relativistic motion, proper time, single-body Schwarzschild flybys and bound orbits. The warp bubble, endpoint transitions, ideal drives, survey drift, time scaling and 5 Mly exit sphere are game conventions. See [flight equations and derivations](MATHS.md) and [sky and map data](docs/DATA.md) for assumptions, sources and limitations.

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
| **Orbit wait** or **EARTH IN WAY** | Check **DRV**. If **ARMED**, wait for the track to clear. If the drive rejected an unsafe path and is disarmed, wait for clearance or select another target before engaging again. |
| **Aligning** persists or **Course deviation** appears | Check **TGT**. Charge builds below 5° of pointing error. In cruise a deviation over 38° cuts the drive. Clear trim, tap **DIR** and engage **GO** only if the drive has cut out. |
| The ship keeps turning | Release any held steering control and press **ZRO**. If **MANUAL** is still showing at the top right of **GNC**, tap **GUIDE** to restore **AUTO**. If only the view moved, release the window drag. |
| The route changed but the ship is stationary | Confirm **LOAD** or **Set course**. Check that the game is running and throttle is above zero. Resume with **GO** if the drive is idle. |
| My 1 g trip appears to take years | Turn on **Controls → Automatic time scaling**. Check that **THR** is positive. The displayed elapsed years are part of the simulation. |
| **Stop drive before changing profile** | Tap **DRV → STOP**, choose the profile and arm again. Recheck clearance and the course. |
| The bubble is moving but **LOCAL v/c** reads zero | This is expected during central cruise. Read **SHIFT** for travel rate, or choose **1 G** before the next departure. |
| **ORBIT** keeps counting and the next leg never starts | Tap **RELEASE** or **GO** once, check the next target and press **GO** again. |
| I cannot change **PE** | Choose an arrival before engagement. If already in transit, cut the drive, wait for the coast and replan. Survey targets and the outer limit have no orbit controls. |
| **Terminated** | Open **EVENTS** to review the cause. Confirm **Restart flight** and retry with full throttle and automatic guidance. Ground impact, excessive dynamic pressure and a crew abort can end a launch. |

[Quick start](#quick-start) · [Full tutorial](#full-tutorial) · [Feature list](#feature-list) · [Project setup](README.md) · [Imagery credits](docs/ART.md)

*All images are in-game captures from Universe by Frank. Selected views include station labels and control outlines added for this guide. The timing table uses the default 1× setting. Some screenshots show accelerated practice flights.*
