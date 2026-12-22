# Universe by Frank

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
3. Turn the **MODE** knob clockwise from **STBY** to **ON** by dragging up, scrolling up or tapping its right side. The **FTL** key on the left bezel and **GO** on the right operate the same drive.
4. Keep guidance in **AUTO** and throttle at 100%. The two stages burn under automatic control until departure. The drive needs 100 km of altitude, an unobstructed course and a pointing lock. If Earth obscures the destination, guidance continues the burn and can wait in a parking orbit.
5. Watch the right display for the Moon, Saturn, Ross 248 and Andromeda encounters. The last leg heads toward KKH98 and ends on crossing the Local Group mission boundary. The default trip takes about four minutes at the initial settings.

Use the rate control beside the mission clock to cycle the pilot multiplier through 1×, 2×, 5× and 10×. The displayed multiplier includes temporary ascent, orbital waiting and flyby acceleration. **Controls** provides volume, motion reduction, automatic ascent timing and restart. The star map and settings pause the simulation while open. The pause button can also freeze the flight between operations.

![The pilot's view near Saturn's periapsis with Ross 248 selected as the next destination](docs/saturn.jpg)

## Fly from the console

| Station | Operation |
| --- | --- |
| Power | Toggle the two battery switches, set the power bus or press **APU** to provide auxiliary power. Lift the **ABORT** guard before operating the abort lever. **PRESS REL** vents the active tank for three simulation seconds. |
| Engines | On **ENG**, drag the **THR** strip or hold **T+** or **T−**. **MAX** and **MIN** select the stops. **TKN**, **PWR**, **DRV** and **SYS** show tank, bus, field and engineering data. **SEP** releases the booster above 1 km. |
| GNC | Drag the attitude sphere to steer after liftoff. Hold **P±**, **Y±** or **R±** to turn. The cyan diamond marks the aim direction, the green marker indicates velocity and amber shows the launch thrust axis. **ORB**, **ASC**, **VEC** and **LOG** show orbital elements, ascent history, state vectors and mission events. |
| Navigation | Use **RTE**, select a destination and tap **LOAD**. **DIR** couples alignment, **GO** engages or cuts the drive, and **NAV** returns to the trajectory. **SKY** opens the star tracker. The dashed track is the forecast and green is the flown path. |
| Drive | Drag, scroll or tap either side of the roll, pitch and yaw dials to set trim in degrees per second. Manual inputs disengage guidance. Press **ZRO** to clear trim and **GDE** to recouple. |
| Window | Drag the exterior view to look around. Release to face forward. **CAM** and **AFT** switch to unobstructed views. The camera icon returns to the cockpit. |

Use **MAP** or **Star map** to rotate the chart, change its scale, search for an object and choose **Set course**. Selecting a standard stop loads the remainder of its flight plan. Other destinations produce a single pass followed by inertial flight unless the mission boundary is crossed first. To resume the itinerary, select a leg on **RTE**, load it and engage **GO**. The map reports distance to an object's centre, while the navigation display plots a nearby aim point chosen for clearance.

Keyboard shortcuts are optional. Space controls ignition, F operates the drive, G couples guidance, W/S adjusts throttle, the arrows steer, and Q/E applies roll. N opens the chart, H opens controls, X changes the multiplier, V switches views, P pauses, M mutes and R opens the restart confirmation.

## Flight and sky model

The flight loop runs at 120 fixed steps per second with additional integration slices during time-compressed ascent. The rocket starts with Earth's rotational velocity. Thrust, propellant mass flow, inverse-square gravity, atmospheric density, Mach-dependent drag and dynamic pressure determine the burn. A forecast integrates a copy of the current vehicle state. Coasting uses velocity Verlet integration. With the drive disarmed, the default burn targets low Earth orbit.

During a flyby, **ORB** shows the osculating conic in the active body's gravity field. **VEC** lists position and velocity relative to that body in ICRF-aligned axes. During a field transfer, **ORB** switches to course and approach data, and **VEC** reports the Earth-centred position and the transfer velocity. On **ATT**, **DRIFT** displays the inertial velocity retained when the field disengages.

The interstellar drive is fictional. It follows a throttle-controlled acceleration and deceleration law along a selected track. The drive provides the velocity change at encounter entry. Flybys of Solar System bodies and Ross 248 solve a two-body Kepler hyperbola using a fixed body centre. Ross 248 uses an assumed mass of 0.13 solar masses. Other stars and galaxies use field-driven survey passes. The simulator does not model relativistic travel, continuous many-body ephemerides or a physically sharp galaxy group boundary.

The sky and chart use a common ICRF-aligned frame with a fixed Solar System snapshot at 2026-04-12 11:10 UTC. The catalogues include 109,400 HYG stars, 146 nearby galaxy references and 43,332 distant 2MRS redshift estimates. The mission limit is a 5 million light-year sphere centred halfway between the Milky Way and Andromeda. See [data, units and approximations](docs/DATA.md) and [art, imagery and licensing](docs/ART.md).

## Verify or build

```sh
npm test
npm run build
npm run test:browser
npm run preview
```

The browser test runs the production build at a nested URL, checks local asset requests, flies the standard route and a custom course, and saves captures to the ignored `test-results/` directory. It uses installed Chrome on macOS when available. Otherwise install the Playwright browser with `npx playwright install chromium` or set `BROWSER_CHANNEL=chrome` to use an installed Chrome.

Serve the contents of `dist/` over HTTP for a production deployment. The build uses relative asset paths and supports a URL prefix. Vite preview normally uses [port 4173](http://127.0.0.1:4173/).
