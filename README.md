# Universe by Frank

**[Play Universe by Frank in your browser](https://frankyang0610.github.io/universe/)**

Fly a two-stage rocket from Kennedy Space Center to intergalactic space. The simulator runs in a WebGL 2 browser. Each instrument is live, and the full flight can be flown with a mouse or touchscreen.

**[Illustrated pilot's guide](GUIDES.md)** · [Quick start](GUIDES.md#quick-start) · [Full tutorial](GUIDES.md#full-tutorial) · [Feature list](GUIDES.md#feature-list) · [Troubleshooting](GUIDES.md#troubleshooting) · **[Flight mathematics](MATHS.md)**

![The pilot's view from LC-39A at dawn](docs/cockpit.jpg)

## Start locally

Use Node.js 22.18 or newer and a browser with hardware acceleration enabled. From the project directory, run the following commands.

```sh
npm ci
npm run dev
```

Open [the local flight deck](http://127.0.0.1:5173/) or the URL printed by Vite if that port is busy. The first load reads the textures, catalogues and fonts from the local server. No API keys or external data requests are needed during a flight.

## First flight

1. Look to the lower right of the cockpit. On narrow screens, tap **Drive** to move across the console.
2. Lift the red **IGNITION** guard, then flip the exposed switch. Flipping it again cancels the five-second countdown. The **IGNITION** area of the left display also accepts this two-tap sequence.
3. Turn the **MODE** knob clockwise from **STBY** to **ON** by dragging up, scrolling up or tapping its right side. The **ARM** key on the left bezel and **GO** on the right operate the same drive.
4. Keep guidance in **AUTO** and throttle at 100%. The two stages burn under automatic control until departure. The drive needs 100 km of altitude, an unobstructed course and a pointing lock. If Earth obscures the destination, guidance continues the burn and can wait in a parking orbit.
5. Watch the right display for the Moon, Saturn, Ross 248, Sagittarius A* and Andromeda encounters. The last leg heads toward KKH98 and ends on crossing the Local Group mission boundary. The default trip takes about four minutes and 51 seconds at the initial settings.

**To enter lunar orbit**, open **TGT** on the right display before launch. Choose **ORBIT**, adjust **PE** with **− / +**, then follow the same launch sequence. Watch **NAV** for insertion and **ORB** for the fitted orbit. Tap **GO** once to coast and again to depart for Saturn. Leave **FLYBY** selected to continue automatically. [See the illustrated approach and orbit controls](GUIDES.md#flyby-or-orbit).

Tap **T+** to switch the toolbar to **τ+**, the elapsed time aboard. Use the rate control beside that clock to cycle the pilot multiplier through 1×, 2×, 5× and 10×. The displayed multiplier includes automatic acceleration during ascent, parking waits, sublight flight and flybys. **Controls** provides volume, motion reduction, automatic time scaling and restart. The star map and settings pause the simulation while open. The pause button can also freeze the flight between operations.

![The pilot's view near Saturn's periapsis with Ross 248 selected as the next destination](docs/saturn.jpg)

## Fly from the console

| Station | Operation |
| --- | --- |
| Power | Toggle the two battery switches, set the power bus or press **APU** to provide auxiliary power. Lift the **ABORT** guard before operating the abort lever. **PRESS REL** vents the active tank for three simulation seconds. |
| Engines | On **ENG**, drag the **THR** strip or hold **T+** or **T−**. **MAX** and **MIN** select the stops. **DRV** selects **PLAN**, **1 G** or **WARP** before engagement. **TKN**, **PWR** and **SYS** show tank, bus and engineering data. **SEP** releases the booster above 1 km. |
| GNC | Drag the attitude sphere to steer after liftoff. Hold **P±**, **Y±** or **R±** to turn. The cyan diamond marks the aim direction, the green marker indicates velocity and amber shows the launch thrust axis. **REL** compares clocks and optical shifts. **ORB**, **ASC** and **VEC** show orbital elements, ascent history and state vectors. The right **LOG** key opens mission events. |
| Navigation | Use **RTE**, select a destination and tap **LOAD**. **DIR** couples alignment, **GO** engages or cuts the drive, and **NAV** returns to the trajectory. **SKY** opens the star tracker. The dashed track is the forecast and green is the flown path. |
| Drive | Drag, scroll or tap either side of the roll, pitch and yaw dials to set trim in degrees per second. Manual inputs disengage guidance. Press **ZRO** to clear trim and **GDE** to recouple. |
| Window | Drag the exterior view to look around. Release to face forward. **CAM** and **AFT** switch to unobstructed views. The camera icon returns to the cockpit. |

Use **MAP** or **Star map** to rotate the chart, change its scale, search for an object and choose **Set course**. Selecting a standard stop loads the remainder of its flight plan. Other destinations default to a single pass followed by inertial flight unless the mission boundary is crossed first. To resume the itinerary, select a leg on **RTE**, load it and engage **GO**. The map reports distance to an object's centre, while the route list shows a nominal fix and **NAV** follows the calculated approach.

Keyboard shortcuts are optional. Space controls ignition, F operates the drive, G couples guidance, W/S adjusts throttle, the arrows steer, and Q/E applies roll. N opens the chart, H opens controls, X changes the multiplier, V switches views, P pauses, M mutes and R opens the restart confirmation.

## Flight and sky model

The simulator runs at 120 fixed pilot steps per second. It starts with Earth's rotation and integrates thrust, propellant consumption, a rotating atmosphere and Mach-dependent drag. Without an armed departure, automatic guidance takes the rocket into parking orbit. The ground-track forecast flies an independent copy of the current vehicle.

| Model | What you can verify in the cockpit |
| --- | --- |
| [Trajectory matching](MATHS.md#handoff-between-a-track-and-an-encounter) | The drive solves for a moving entry state. **FLYBY** follows an open geodesic. **ORBIT** reaches apoapsis with the transverse speed required to stay bound. |
| [Special relativity](MATHS.md#special-relativity) | A 1 g burn and braking maneuver cover 10.33 ly to Ross 248. **REL → CLOCKS** shows about 12.117 years in the transfer frame and 4.906 years aboard for this leg. **LIGHT** explains the crowding and color shifts of the forward sky. |
| [General relativity](MATHS.md#general-relativity) | Timelike geodesics determine coasts, flybys and both clock rates in a single Schwarzschild exterior. **ORB** fits the current orbit. **VEC** shows the active frame. At the Galactic center the window traces null geodesics and repeated images of the disk. |
| [Alcubierre warp](MATHS.md#alcubierre-warp) | A prescribed bubble carries the ship. **DRV** separates coordinate shift from local speed and marks the forward null point. **REL → LIGHT** shows the wall expansion and required negative energy density. |
| [Mission record](GUIDES.md#mission-completion) | Open **DRV** at the exit to compare the highest local speed with the highest coordinate shift and check the cumulative clock difference. |

![Sagittarius A* seen from the cockpit, with live clock rates and a computed flyby trajectory](docs/guide/sagittarius.jpg)

**Scope.** The game joins static one-body fields and flat transfer regions with finite transitions that match position and coordinate velocity. It assumes an unlimited 1 g engine, prescribed warp geometry and a frozen bubble for optical calculations. It does not solve for matter that could create a warp drive. The black hole is nonrotating and its disk is illustrative. Other unmodeled stellar and galactic masses use inertial survey passes. The [maths guide](MATHS.md) derives the equations and identifies the approximations.

The sky and chart use a common ICRF-aligned frame with a fixed Solar System snapshot at 2026-04-12 11:10 UTC. The catalogues include 109,400 HYG stars, 146 nearby galaxy references and 43,332 distant 2MRS redshift estimates. The mission limit is a 5 million light-year sphere centred halfway between the Milky Way and Andromeda. See [data, units and approximations](docs/DATA.md) and [art, imagery and licensing](docs/ART.md).

## Verify or build

```sh
npm test
node scripts/maths.mjs --check
node scripts/warp.mjs --check
npm run build
npm run test:browser
npm run preview
```

The browser test runs the production build at a nested URL, checks local asset requests, flies the standard route and a custom course, and saves captures to the ignored `test-results/` directory. It uses installed Chrome on macOS when available. Otherwise install the Playwright browser with `npx playwright install chromium` or set `BROWSER_CHANNEL=chrome` to use an installed Chrome.

The offline tests check the formula syntax in [MATHS.md](MATHS.md). After publishing to `main`, run `node tests/maths.test.mjs --github` to open the public GitHub preview in Chromium, expand the derivations and compare each rendered expression with the local source.

Serve the contents of `dist/` over HTTP for a production deployment. The build uses relative asset paths and supports a URL prefix. Vite preview normally uses [port 4173](http://127.0.0.1:4173/).

## GitHub Pages

Each push to `main` runs the [Pages workflow](.github/workflows/pages.yml). It installs the locked dependencies, tests the flight model, builds the site and publishes only `dist/`. The flight simulation and WebGL rendering run in the browser. You can check the [deployment history](https://github.com/FrankYang0610/universe/actions/workflows/pages.yml) or run the workflow manually on `main` to publish again.
