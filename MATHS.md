# Universe by Frank · The maths of a flight

[Flight experiments](#flight-experiments) · [Choose a question](#choose-a-question) · [Reproduce the figures](#reproduce-the-figures) · [Pilot's guide](GUIDES.md)

A pilot can cross 10.33 light-years in **4.91 years of ship time** while every local speed stays below light speed. A different drive can cover a much greater distance in seconds with **zero** local speed during its central cruise. Follow the clocks, look through the window and reconstruct both trips from their equations.

## The Saturn example

**Read the left screen with the other two.** At the instant shown, the center instrument gives a range of **348,002 km**. The right instrument shows **287,734 km** of altitude. Switch the center instrument to **ORB** to find a periapsis height of **287,732 km** and an eccentricity of **3.80**. How fast is the ship moving?

![The Saturn pass from the pilot's seat. The left gauge shows 22.88 km/s, the center gives range and the right plots the path near periapsis.](docs/saturn.jpg)

Subtract altitude from range to recover Saturn's reference radius, $`R=60{,}268`$ km. Add that to the periapsis height to get $`r_p=348{,}000`$ km. The orbit fit also supplies the eccentricity $`e=3.80`$. With the [gravitational parameter](docs/DATA.md) $`\mu=37{,}940{,}584.8418`$ km³/s², define two lengths and an energy constant.

```math
\begin{aligned}
m&=\mu/c^2 \\[2pt]
P&=r_p(1+e) \\[2pt]
K&=\frac{\mu(e^2-1)(P-4m)}{P[P-(3+e^2)m]} .
\end{aligned}
```

The result is $`K=305.26907`$ km²/s². At the range $`r`$ on the center screen, a static local observer measures

```math
\begin{aligned}
v&=\sqrt{\frac{K+2\mu/r}{1+K/c^2}} \\[2pt]
&\simeq 22.87613\ \mathrm{km/s}.
\end{aligned}
```

That rounds to **22.88 km/s**. A fraction of a pilot second later, the unrounded speed at periapsis reaches **22.8762 km/s**. Gravity here is weak enough that a Newtonian calculation gives the same readout. Try [the same geometry at Sagittarius A*](#a-pass-by-sagittarius-a) to see what changes in a strong field.

## Choose a question

| Cockpit observation | Where to start |
| --- | --- |
| [The rocket is moving on the pad](#the-moving-launch-pad) | Coordinates, rotation and local velocity |
| [Ross 248 is 10.33 light-years away](#the-sky-catalogs) | Equatorial angles, distance modulus and catalog limits |
| [The two clock readings drift apart](#three-clocks) | Pilot steps, coordinate time and proper time |
| [A steady 1 g takes years to reach a star](#special-relativity) | Lorentz transformations, four-velocity, rapidity and braking |
| [Stars crowd the forward window](#aberration-and-doppler-shift) | Photon directions, frequency and exposure |
| [Saturn bends the flight path](#general-relativity) | The Schwarzschild metric, geodesics, thrust and radial motion |
| [The ship swings around a black hole](#a-pass-by-sagittarius-a) | Angular momentum, encounter time and gravitational delay |
| [The far side of the disk appears above the hole](#light-around-a-black-hole) | Null rays, the photon sphere, rotating emitters and redshift |
| [The booster throttles itself](#powered-ascent) | Mass flow, atmosphere, pressure and feedback |
| [The rocket levels off](#guidance-and-attitude) | Terminal guidance, rotations and pointing error |
| [The dashed track predicts the ascent](#integration-and-prediction) | Runge–Kutta integration on a rotating Earth |
| [The next periapsis shifts](#reading-an-orbit) | Recovering a relativistic orbit and measuring numerical error |
| [The drive waits for Jupiter](#routes-and-clearance) | Aim points and minimum clearance |
| [Two approaches to the same Moon](#handoff-between-a-track-and-an-encounter) | B-plane targeting, velocity matching and orbit insertion |
| [Arrival slows without a jump](#smooth-automatic-time-scaling) | Separate playback time from physical acceleration |
| [The shift exceeds light speed](#alcubierre-warp) | Spacetime geometry, expansion and wall energy |
| [Light can fall behind the ship](#light-in-the-bubble) | Axial null points and a ray table for the window |
| [The warp arrival time changes](#the-warp-flight-plan) | A distance law with smooth starts and stops |
| [The exit is 6.243 million light-years from Earth](#leaving-the-local-group) | Intersecting a sphere centered elsewhere |
| [The chart and the window look different](#from-space-to-pixels) | Orthographic and perspective projection, apparent size and precision |
| [Earth curves away at the horizon](#the-horizon-and-shadows) | Ray intersections, quadratic roots and shader lighting |
| [A switch feels mechanical](#the-responsive-cockpit) | Exponential response, bilinear interpolation, signals and sound |

**Scope.** The simulation joins static one-body exteriors, flat interstellar transfers and a prescribed warp geometry. The planner matches position and coordinate velocity at moving boundaries. Short interpolated regions join the local clock and motion models. Rocket stages consume propellant. The ideal 1 g drive, orbit insertion and warp field have no engineered energy or fuel supply. The model omits moving ephemerides, a global many-body spacetime, cosmological expansion and black hole spin.

**Reading the equations.** Bold letters are vectors. For a position $`\mathbf r`$, its length is $`r=\lVert\mathbf r\rVert`$ and its direction is $`\hat{\mathbf r}=\mathbf r/r`$ when $`r \gt 0`$. The time variable is identified in each section. The metric signature is $`(-,+,+,+)`$. Trigonometric functions take radians unless a degree sign appears. Each longer derivation folds away.

<details>
<summary><strong>Math primer · What do the symbols tell the pilot?</strong></summary>

**Length and direction.** A vector such as $`(3,4,0)`$ km specifies displacement along three perpendicular axes. Its length is $`\sqrt{3^2+4^2}=5`$ km. Dividing by 5 gives the direction $`(0.6,0.8,0)`$.

**Dot product.** For vectors $`\mathbf a`$ and $`\mathbf b`$ separated by angle $`\theta`$, add the products of matching components.

<div align="center">

$`\displaystyle
\begin{aligned}
\mathbf a\cdot\mathbf b&=a_xb_x+a_yb_y+a_zb_z \\[2pt]
&=ab\cos\theta .
\end{aligned}`$

</div>

Taking a dot product with a unit vector measures how much motion points that way. With local velocity $`(3,4,0)`$ km/s and up $`(0,0,1)`$, the climb rate is zero even though the speed is 5 km/s. This is the distinction between climbing and gaining orbital speed.

**Cross product.** The vector $`\mathbf a\times\mathbf b`$ is perpendicular to both inputs. Its direction follows the right-hand rule and its length is $`ab\sin\theta`$. For two unit directions, the dot product gives the cosine of the angle and the cross product length gives its sine. Both appear in the [Earth visibility test](#which-pixels-belong-to-earth).

**Rates and accumulation.** A derivative gives an instantaneous rate. An integral adds up small changes. For altitude $`h`$ and vertical speed $`v_r`$,

<div align="center">

$`\displaystyle
\begin{aligned}
v_r&=\frac{dh}{dt} \\[2pt]
h(t)-h(0)&=\int_0^t v_r(s)\,ds .
\end{aligned}`$

</div>

Holding a vertical speed of 0.5 km/s for 20 s gains 10 km. When the rate varies, the simulator advances the state in short steps. During a [flyby](#turning-points-and-the-shape-of-a-flyby) the code also integrates time per unit angle.

**Functions used throughout.** $`\ln`$ is the natural logarithm and $`\log_{10}`$ is base ten. The exponential $`e^x`$ undoes $`\ln x`$. In the orbit sections, a standalone $`e`$ denotes eccentricity. The operation $`\mathrm{clamp}(x,a,b)`$ returns the nearest value to $`x`$ in $`[a,b]`$. A throttle request of 1.2 clamped to $`[0,1]`$ becomes 1.

</details>

**What the numbers mean.** All flight examples below use this repository's simulator. Catalog entries and gravitational parameters have [documented sources](docs/DATA.md). The rocket, its controllers, the drive profiles and the mission boundary are design choices. Solar System centers stay at their **2026-04-12 11:10 UTC** positions throughout the flight. Earth and the planet artwork can still rotate.

## The moving launch pad

Open **GNC → ATT** before ignition. The normal speed is zero. Tap **VEL** beside the screen and the display changes to about **408 m/s**. You have changed the reference frame while sitting in the same seat.

![Two views of LC-39A. A meridian section gives the 28.6084 degree latitude and the local tangent plane shows a 45 degree heading and the eastward velocity.](docs/maths/frames.svg)

World positions use kilometers in a Cartesian system centered on Earth. The axes are parallel to the International Celestial Reference Frame (ICRF). Positive $`X`$ points to right ascension 0 h, positive $`Y`$ to 6 h and positive $`Z`$ to the north celestial pole. At LC-39A the latitude is $`\phi=28.6084^\circ`$ and east-positive longitude is $`\lambda=-80.6042^\circ`$.

The game's Earth is a sphere with radius $`R_E=6371`$ km. The initial eye height is $`h_c=0.085`$ km. The pad moves around the spin axis on a circle of radius $`(R_E+h_c)\cos\phi`$. Its angular speed is $`\omega=7.292115\times10^{-5}`$ rad/s.

```math
\begin{aligned}
\mathbf v_0 &= (\boldsymbol\omega\times\mathbf r_0)/\alpha_0 \\[2pt]
v_0 &= \omega(R_E+h_c)\cos\phi/\alpha_0 \\[2pt]
&=0.407867\ \mathrm{km/s}
\end{aligned}
```

Here $`\alpha_0=\sqrt{1-2GM_E/(r_0c^2)}`$ converts coordinate time to a local static clock. At the precision displayed, the correction is invisible. The atmosphere rotates with Earth. A [velocity transformation](#the-local-speed-limit) into its frame gives zero airspeed at launch, so **SPEED** and aerodynamic pressure both start at zero.

<details>
<summary><strong>Derive the launch position and the east, north and up directions</strong></summary>

Use the spherical Earth and the fixed start epoch. Let $`J=2461142.965277778`$ be the Julian date from the [Solar System snapshot](src/data/solar.json). The code approximates Greenwich mean sidereal angle in degrees using

<div align="center">

$`\displaystyle
\begin{aligned}
D&=J-2451545 \\[2pt]
A&=280.46061837 \\[2pt]
B&=360.98564736629 \\[2pt]
\theta_0&=(A+BD)\bmod 360 \\[2pt]
&\approx 8.169816^\circ .
\end{aligned}`$

</div>

Add the site longitude and convert the resulting angle $`\ell=\theta_0+\lambda`$ to radians. The horizontal component of a unit radial vector has length $`\cos\phi`$, and its vertical component is $`\sin\phi`$.

<div align="center">

$`\displaystyle
\hat{\mathbf U}=
\begin{pmatrix}
\cos\phi\cos\ell \\[2pt]
\cos\phi\sin\ell \\[2pt]
\sin\phi
\end{pmatrix}`$

</div>

The position is $`\mathbf r_0=(R_E+h_c)\hat{\mathbf U}`$. The cross product of the spin axis with this direction is tangent to the latitude circle. Normalize it to obtain east, then complete the orthonormal basis.

<div align="center">

$`\displaystyle
\begin{aligned}
\hat{\mathbf E}
&=\frac{\hat{\mathbf Z}\times\hat{\mathbf U}}{\lVert\hat{\mathbf Z}\times\hat{\mathbf U}\rVert} \\[2pt]
\hat{\mathbf N}&=\hat{\mathbf U}\times\hat{\mathbf E}
\end{aligned}`$

</div>

This construction works away from the poles, where the east direction would need a separate convention. The pad position rounds to $`(1688.03,-5332.45,3050.61)`$ km. A heading of $`45^\circ`$ points equally north and east in the local tangent plane. The initial thrust axis points up.

</details>

**Two height conventions.** The launch altimeter uses $`r-R_E-h_c`$ so it reads zero at the pad. Orbital apsides and the geometric horizon use height above the reference sphere. Expect an 85 m difference even at the same position.

[Launch frame](src/flight/universe.ts) · [Initial velocity](src/flight/spacetime.ts) · [Atmosphere](src/flight/booster.ts) · [Attitude screen](src/render/avionics.ts)

## The sky catalogs

A star needs a direction and a distance. Right ascension $`\alpha`$ goes around the equator in 24 hours, so each hour represents $`15^\circ`$. Declination $`\delta`$ measures the angle above or below the equator. The same spherical construction used for the pad gives the star's unit direction.

```math
\mathbf u(\alpha,\delta)=
\begin{pmatrix}
\cos\delta\cos\alpha \\[2pt]
\cos\delta\sin\alpha \\[2pt]
\sin\delta
\end{pmatrix}
```

For a heliocentric catalog distance $`d`$ in parsecs, convert to kilometers and **add the Sun's geocentric position**. To view the star from the moving ship, subtract the ship position.

```math
\begin{aligned}
\mathbf r_\star &= \mathbf r_\odot + d\,K_{\rm pc}\,\mathbf u \\[2pt]
\mathbf b &= \mathbf r_\star - \mathbf r_{\rm ship}
\end{aligned}
```

Here $`K_{\rm pc}=149597870.7\times648000/\pi`$ km per parsec. One astronomical unit (AU) is 149,597,870.7 km. One light-year (ly) is $`c\times31{,}557{,}600`$ seconds with $`c=299{,}792.458`$ km/s. The prefixes **k** and **M** scale distances by $`10^3`$ and $`10^6`$.

| The catalog gives | The app computes |
| --- | --- |
| **JPL Horizons** positions and velocities | A fixed set of geocentric Solar System centers. The flight loop reads the positions and holds them fixed. |
| **HYG 4.1** angles, stellar distances, magnitudes and colors | 109,400 stellar points and a named subset of 460 entries. A point's apparent brightness changes as the ship travels. |
| **Sagittarius A*** radio direction and Galactic center distance | A single position shared by the black hole and the Milky Way center. The mass sets the physical length scale of the [black hole pass](#a-pass-by-sagittarius-a). |
| **Nearby Galaxies** distance moduli | 144 distances in parsecs. Separate references for the Milky Way and Andromeda bring the local layer to 146 entries. |
| **2MRS** radial velocities above 700 km/s | 43,332 background positions with approximate distances in megaparsecs. These points supply context on the widest chart. |

**Try Ross 248.** The [named entry](src/data/stars.json) has right ascension 23.698379 h, declination $`44.174924^\circ`$ and distance 3.1686 pc. Its heliocentric Cartesian coordinates are about $`(2.26549,-0.17927,2.20804)`$ pc. The ship at the pad sees it at **10.33 ly**, near **23 h 41 m 54 s**, **+44° 10′ 30″**.

| Select Ross 248 on **Nav → TGT** | Inspect nearby directions on **Nav → SKY** |
| --- | --- |
| ![The Ross 248 target solution gives right ascension, declination and steering corrections.](docs/guide/target.jpg) | ![The star tracker projects named catalog directions into the forward view.](docs/guide/tracker.jpg) |

<details>
<summary><strong>Recover the angles and derive the distance modulus</strong></summary>

For a nonzero sight vector $`\mathbf b=(x,y,z)`$, use two-argument arctangents to preserve the quadrant.

<div align="center">

$`\displaystyle
\begin{aligned}
\alpha&=\mathrm{atan2}(y,x)\bmod 2\pi \\[2pt]
\delta&=\mathrm{atan2}(z,\sqrt{x^2+y^2})
\end{aligned}`$

</div>

Multiply $`\alpha`$ by $`12/\pi`$ for hours and $`\delta`$ by $`180/\pi`$ for degrees. At a celestial pole the right ascension is geometrically indeterminate.

Assume an isotropic emitter with no extinction. The same luminosity spreads over a sphere of area $`4\pi d^2`$, so the ratio of fluxes at $`d`$ and at 10 pc is $`(10/d)^2`$ for $`d`$ in parsecs. Magnitude differences use $`-2.5\log_{10}`$ of a flux ratio. With apparent magnitude $`m`$ and absolute magnitude $`M`$ at 10 pc,

<div align="center">

$`\displaystyle
\begin{aligned}
m-M&=-2.5\log_{10}\left[\left(\frac{10}{d}\right)^2\right] \\[2pt]
&=5\log_{10}d-5 \\[2pt]
d&=10^{1+(m-M)/5}.
\end{aligned}`$

</div>

The [stellar shader](src/render/shaders/catalog.vert.glsl) uses the forward equation with a natural logarithm. Its coefficient $`2.17147241`$ is $`5/\ln 10`$. Doubling distance adds about 1.505 magnitudes. The shader then chooses point size, tint and opacity for legibility.

The [nearby galaxy converter](scripts/catalog.mjs) runs the inverse relation. For KKH98, distance modulus 27.01 gives about **2,523,481 pc**. The [2MRS converter](scripts/redshifts.mjs) uses a separate approximation, $`d_{\rm Mpc}=v_r/70`$ for radial velocity in km/s. A peculiar velocity of 350 km/s shifts that estimate by 5 Mpc. This illustrates why a redshift-derived location can be uncertain.

</details>

[Catalog sources, licenses and limitations](docs/DATA.md) · [Coordinate transforms](src/flight/universe.ts) · [Stellar data conversion](scripts/catalog.mjs)

## Three clocks

At the end of the standard flight, **290.50 pilot seconds** have passed since the countdown began. Mission time reads **12.12118 yr** and ship time reads **4.91029 yr**. Select **REL → CLOCKS** on the center instrument. Press the time at the top of the window to switch its reference between **T+** and **τ+**.

| Time | What it measures |
| --- | --- |
| Pilot time | The simulation consumes $`1/120`$ s steps. Countdown, aiming and charge use this scale. The browser adds at most 0.25 s per frame, multiplied by the selected 1×, 2×, 5× or 10× rate. |
| Coordinate time $`t`$ | After liftoff the mission clock accumulates the coordinate durations of successive flight segments. A Julian year is 31,557,600 s. This is a convention for comparing legs, independent of any single physical clock on Earth. |
| Proper time $`\tau`$ | The ship clock integrates the spacetime interval along the actual path. The launch engine burns fuel on this clock. |

At 2× a 1/60 s frame contributes four pilot steps. The accumulator keeps its fractional remainder. Pausing or opening the star map freezes the flight. Hidden tabs skip advances. If your machine cannot draw four frames a second, the cap makes the flight take longer in real time.

**Automatic time scaling** chooses how much coordinate time to visit per pilot step. The 1 g leg to Ross 248 takes an underlying 12.117 years even though its full-throttle playback takes 30 pilot seconds. Turn scaling off and one pilot second advances one coordinate second. The ratio $`d\tau/dt`$ at the same physical state is unchanged.

| REL on the 1 g leg | REL on the black hole pass |
| --- | --- |
| ![Mission and ship clocks, local speed, Lorentz factor and accumulated delays just after turnover on the Ross leg.](docs/guide/sublight-clocks.jpg) | ![Near Sagittarius A*, both the lapse and the motion reduce the clock rate. The cumulative gravity delay has risen to 148.820 seconds.](docs/guide/black-hole-clocks.jpg) |

At each event a reference observer measures a local physical speed $`v`$. In a static Schwarzschild exterior the reference is a stationary observer at the same radius. In flat space it is at rest in the transfer frame. In warp it moves normally to the spatial slices. With lapse $`\alpha`$ and Lorentz factor $`\gamma`$,

```math
\begin{aligned}
\beta&=v/c,\quad \gamma=(1-\beta^2)^{-1/2} \\[2pt]
\frac{d\tau}{dt}&=\frac{\alpha}{\gamma} \\[2pt]
1-\frac{d\tau}{dt}&=(1-\alpha)+\alpha(1-1/\gamma).
\end{aligned}
```

The last line defines **GRAVITY DELAY** and **MOTION DELAY** for the display. Their sum is the elapsed clock difference. The split depends on our reference observers. A stationary clock in flat space and a clock at the bubble center both have $`\alpha=\gamma=1`$.

<details>
<summary><strong>Keep a nanosecond delay when the two clocks show years</strong></summary>

In a spherical field let $`m=GM/c^2`$ and $`r`$ be the areal radius. The variable $`q=\gamma v`$ is specific momentum. Rationalize the tiny differences in the rates before adding them up.

<div align="center">

$`\displaystyle
\begin{aligned}
1-\alpha&=\frac{2m/r}{1+\alpha} \\[2pt]
1-\frac{1}{\gamma}&=\frac{q^2/c^2}{\gamma(\gamma+1)} .
\end{aligned}`$

</div>

A clock near Earth loses about 0.70 ns per coordinate second from gravity alone. Taking the difference of two year-long readings can erase this effect. The integrator accumulates the two delays separately. For each accumulated quantity $`s`$, it retains a compensation $`e`$ initialized to zero. A step adding $`d`$ uses

<div align="center">

$`\displaystyle
\begin{aligned}
y&=d-e,\quad z=s+y \\[2pt]
e&=(z-s)-y,\quad s\gets z .
\end{aligned}`$

</div>

The residual feeds roundoff back into the next step. The 1 g drive integrates proper time analytically in flat space and the encounter table integrates the small rate deficits directly.

</details>

**A recurring function.** For two thresholds $`a`$ and $`b`$, the simulator clips a fraction to $`[0,1]`$ and uses a cubic to ease between endpoints.

```math
\begin{aligned}
u&=\mathrm{clamp}\left(\frac{x-a}{b-a},0,1\right) \\[2pt]
S(a,b,x)&=3u^2-2u^3
\end{aligned}
```

During automatic ascent the multiplier for height $`h`$ in km above the pad is

```math
\begin{aligned}
w(h)={}&1+6S(0.015,0.42,h) \\[2pt]
&+6S(80,148,h).
\end{aligned}
```

It rises from 1 to 7 and then to 13. Each powered step is divided into $`\lceil w\Delta t/0.0333\rceil`$ slices. At 13× this gives four slices of about 0.0271 s. In a safe, armed Earth orbit waiting for a clear path, automatic timing advances 120 mission seconds per pilot second. Warp runs directly in coordinate seconds.

<details>
<summary><strong>Derive the smooth transition from its endpoint conditions</strong></summary>

For a transition with zero slope at both ends, try the lowest-degree polynomial with four free coefficients, $`P(u)=Au^3+Bu^2+Cu+D`$. The conditions $`P(0)=P'(0)=0`$ give $`C=D=0`$. At the other end,

<div align="center">

$`\displaystyle
\begin{aligned}
P(1)=1&\Rightarrow A+B=1 \\[2pt]
P'(1)=0&\Rightarrow 3A+2B=0.
\end{aligned}`$

</div>

Thus $`A=-2`$ and $`B=3`$. The derivative $`6u(1-u)`$ vanishes at both joins. This lets a constant region meet the transition without a sudden change of slope. Reversing the thresholds also works in the JavaScript helper. The engine uses that option as the countdown decreases.

</details>

[Frame accumulator](src/main.ts) · [Phase timing in `Mission.step`](src/flight/mission.ts) · [`smooth` and `clamp`](src/flight/universe.ts)

### Smooth automatic time scaling

A continuous velocity in kilometers per mission second can still look discontinuous on the screen. If $`s`$ is pilot time and $`t`$ is coordinate time, the apparent rate is $`(d\mathbf x/dt)(dt/ds)`$. The simulator changes **both factors** continuously on a guided arrival. Switching off automatic scaling makes $`dt/ds=1`$.

For a transfer lasting $`D`$ coordinate seconds in $`T\le D`$ pilot seconds, set $`u=s/T`$. The base transfer clock uses

```math
\begin{aligned}
t(s)&=s+(D-T)I_n(u) \\[2pt]
I_n(u)&=K_n\int_0^u z^n(1-z)^n\,dz \\[2pt]
K_n&=\frac{(2n+1)!}{(n!)^2}.
\end{aligned}
```

The normalized integral equals 0 at the start and 1 at the end. Its integrand vanishes at both ends. Consequently $`dt/ds=1`$ at both joins and $`dt/ds\ge1`$ everywhere. Larger $`n`$ gives finer control near the edges. We use 4, 6 or 9 as the coordinate duration crosses $`10^9`$ and $`10^{12}`$ seconds. A midflight throttle replan inherits the current rate and tapers the excess while preserving the total interval.

<details>
<summary><strong>Normalize the transfer clock and derive the flyby plateau</strong></summary>

Repeated integration by parts gives $`1/K_n`$ for the definite integral over the unit interval. Expanding $`(1-z)^n`$ gives a finite sum. With $`j=n+k+1`$, each term is $`(-1)^k\binom{n}{k}u^j/j`$ before normalization. The implementation evaluates the shorter half and uses the symmetry $`I_n(1-u)=1-I_n(u)`$. If a pilot switches automatic scaling back on, a monotone inverse recovers the current point on this clock.

A flyby instead spends most of its time at one rate $`R`$. Over each end interval of length $`h`$ the excess above 1× uses the quintic $`Q(u)=10u^3-15u^4+6u^5`$. Its first two derivatives vanish at both joins. Since $`\int_0^1Q(u)\,du=1/2`$, the two ramps together contribute one full interval of excess rate.

<div align="center">

$`\displaystyle
\begin{aligned}
D&=T+(R-1)(T-h) \\[2pt]
R&=\frac{D-h}{T-h}.
\end{aligned}`$

</div>

The normal ramp is 1.35 pilot seconds. Flybys take 16 pilot seconds, or 28 at Sagittarius A*. **ORBIT** ramps up once and then keeps going, with one radial cycle every 42 pilot seconds, or 64 at Sagittarius A*. The first cycle includes an extra fraction of a second for the initial ramp. On release the clock returns to 1× as the vehicle continues to coast. No change of playback rate changes the geodesic or the ratio of ship time to coordinate time at the same event.

</details>

<details>
<summary><strong>Give a very short approach enough time to see the target</strong></summary>

A direct 1 g transfer to Sagittarius A* can compress the final approach to less than one pilot second. To keep the body in view, find the coordinate time $`A`$ still to fly when the remaining transfer displacement is $`5r_p`$. The planner searches backward along the actual final burn. Let $`h`$ be the smaller of 6 pilot seconds and $`0.28T`$. If the unadjusted approach would be shorter than $`h`$, set $`B=2(A-h)`$ and $`S=D-T-B`$. Apply the change only if $`0 \lt B \lt 0.75(D-T)`$.

With the argument of each $`I`$ clipped to $`[0,1]`$, use two overlapping terms.

<div align="center">

$`\displaystyle
\begin{aligned}
u_1&=s/(T-h) \\[2pt]
u_2&=(s-T+2h)/(2h) \\[2pt]
t(s)&=s+S I_n(u_1)+B I_3(u_2).
\end{aligned}`$

</div>

At $`s=T-h`$ the first integral has reached 1 and the second is halfway through its interval. The coordinate time left is $`h+B/2=A`$. At $`s=T`$ both terms have reached 1, so $`t(T)=D`$. Neither term can make the clock run backward and both derivatives vanish at the outer endpoints. A replan first reserves the integral of the incoming rate taper. Turning time scaling off bypasses the schedule.

The resulting **APPROACH** or **INSERTION** view begins inside $`4r_p`$ of the planned entry. In the default 1 g Ross 248 flight it lasts about 5.5 pilot seconds. The change stretches the view of the approach while preserving the total 30 pilot seconds and the physical solution.

</details>

[Playback and inverse clock](src/flight/playback.ts)

## Special relativity

On the way from Saturn to Ross 248 open **DRV** on the left display and **REL** in the center. Watch the drive change from **ACCELERATING** to **BRAKING** while the star field is pulled forward. The pilot still sees the destination ahead. Braking reverses the applied acceleration along the track.

![The pilot accelerating toward Ross 248 at 0.98654 c. The left display reports the applied 1 g and the center compares mission time with ship time.](docs/guide/torch.jpg)

### The local speed limit

In an inertial frame a massive ship follows a timelike path. Divide the [proper time interval](https://sites.science.oregonstate.edu/coursewikis/GSR/book/content/proper) by $`dt^2`$.

```math
\begin{aligned}
-c^2d\tau^2&=-c^2dt^2+d\mathbf x^2 \\[2pt]
d\tau&=dt\sqrt{1-v^2/c^2} \\[2pt]
U&=(\gamma c,\mathbf q),\quad \mathbf q=\gamma\mathbf v .
\end{aligned}
```

The squared length of $`U`$ is $`-c^2`$. Consequently $`\gamma=\sqrt{1+q^2/c^2}`$ and $`\mathbf v=\mathbf q/\gamma`$. Any finite specific momentum gives $`v \lt c`$. At $`0.8c`$, $`\gamma=5/3`$ and 10 s of coordinate time gives 6 s on board. The engine keeps the momentum as state. The 0.99 c planning limit is a selected cruise speed below the physical limit.

<details>
<summary><strong>Derive a boost and transform the velocity of the air</strong></summary>

Let a second frame move at speed $`u`$ in the positive $`x`$ direction. Its origin satisfies $`x=ut`$. Linearity and the light rays $`x=\pm ct`$ require a common factor $`A`$ in

<div align="center">

$`\displaystyle
\begin{aligned}
x'&=A(x-ut) \\[2pt]
t'&=A(t-ux/c^2).
\end{aligned}`$

</div>

Substitution into $`c^2t'^2-x'^2`$ yields $`A^2(1-u^2/c^2)(c^2t^2-x^2)`$. Preserving the interval with forward time fixes $`A=\gamma_u`$. The perpendicular coordinates are unchanged. See [the Lorentz transformation](https://galileo.phys.virginia.edu/classes/252/lorentztrans.html).

Divide the spatial differential by the transformed time differential. With $`D_u=1-\mathbf u\cdot\mathbf v/c^2`$ and the components along and across $`\mathbf u`$,

<div align="center">

$`\displaystyle
\begin{aligned}
v'_{\parallel}&=(v_{\parallel}-u)/D_u \\[2pt]
\mathbf v'_\perp&=\mathbf v_\perp/(\gamma_u D_u).
\end{aligned}`$

</div>

Set $`\mathbf u`$ to the local velocity of Earth's rotating atmosphere. When both velocities agree, the rocket has zero airspeed. For opposite velocities of magnitude $`0.8c`$ the relative speed is $`1.6c/1.64=0.97561c`$.

</details>

### Constant proper acceleration

The ideal interstellar drive supplies up to $`g=0.00980665`$ km/s² of acceleration as felt aboard. With signed proper acceleration $`a`$ along a fixed line, the specific momentum obeys $`dq/dt=a`$. The one-dimensional result below is a reference case for the vector solver.

![On the left the Ross 248 track stays inside a light cone. On the right the speed rises as the fraction of mission time recorded by the ship falls.](docs/maths/worldline.svg)

For a segment starting at $`q_0`$ and ending at $`q_1`$, let $`\gamma_i=\sqrt{1+q_i^2/c^2}`$. The following forms also work for a coast by using the continuous limit.

```math
\begin{aligned}
q_1 &= q_0+a\Delta t \\[2pt]
\Delta x&=\Delta t\,\frac{q_0+q_1}{\gamma_0+\gamma_1} \\[2pt]
\Delta\tau&=\frac{c}{a}\left[\mathrm{asinh}(q/c)\right]_{q_0}^{q_1}.
\end{aligned}
```

For $`a=0`$, $`\Delta\tau=\Delta t/\gamma_0`$. At full throttle, a rest-to-rest leg of length $`L`$ needs two equal burns if it fits under the speed limit. The peak has $`\gamma_p=1+gL/(2c^2)`$.

| Ross 248, default flight | Computed value |
| --- | ---: |
| Departure-to-entry distance | 10.334485 ly |
| Coordinate time, both burns | 12.116992 yr |
| Proper time, both burns | 4.906116 yr |
| Peak $`\gamma`$ | 6.334120 |
| Peak local speed | 0.987457 c |
| Ship seconds per coordinate second at peak | 0.157875 |

<details>
<summary><strong>Use rapidity to integrate acceleration, distance and ship time</strong></summary>

Write $`\beta=\tanh\eta`$, $`\gamma=\cosh\eta`$ and $`q=c\sinh\eta`$. The four-velocity and its derivative in one spatial dimension become

<div align="center">

$`\displaystyle
\begin{aligned}
U &= c(\cosh\eta,\sinh\eta) \\[2pt]
\frac{dU}{d\tau}&=c\frac{d\eta}{d\tau}(\sinh\eta,\cosh\eta).
\end{aligned}`$

</div>

The second vector has positive squared length $`c^2(d\eta/d\tau)^2`$. The signed acceleration in the rocket frame is $`a=c\,d\eta/d\tau`$. Since $`dt/d\tau=\cosh\eta`$, differentiating $`q`$ gives $`dq/dt=a`$. Integrating $`dx/d\tau=c\sinh\eta`$ then gives

<div align="center">

$`\displaystyle
\begin{aligned}
\Delta x&=\frac{c^2}{a}(\gamma_1-\gamma_0) \\[2pt]
&=\frac{(q_1-q_0)(q_1+q_0)}{a(\gamma_1+\gamma_0)}.
\end{aligned}`$

</div>

Cancel $`q_1-q_0=a\Delta t`$ to obtain the stable distance equation above. Proper time is $`c\Delta\eta/a`$. For short intervals use the hyperbolic half-angle identity

<div align="center">

$`\displaystyle
\tanh\frac{\eta_1-\eta_0}{2}=
\frac{q_1-q_0}{c(\gamma_1+\gamma_0)} .`$

</div>

The proof follows by expanding the difference of the two hyperbolic sines and the sum of the two hyperbolic cosines. This avoids subtracting nearly identical rapidities. For the delay in just one step, let $`z`$ denote the right-hand side and set $`\delta_i=q_i^2/[c^2(1+\gamma_i)]`$. The little difference between mission time and proper time becomes

<div align="center">

$`\displaystyle
\begin{aligned}
A&=\mathrm{atanh}(z)/z-1 \\[2pt]
\frac{\Delta t-\Delta\tau}{\Delta t}
&=\frac{\delta_0+\delta_1-2A}{\gamma_0+\gamma_1}.
\end{aligned}`$

</div>

For $`|z| \lt 10^{-3}`$ the code uses $`A\simeq z^2/3+z^4/5+z^6/7`$, including $`A=0`$ on a coast. The controller splits any step that spans a change of acceleration. It also keeps a compensated drive timer. This allows a 1/120 s step after a pilot switches off automatic time scaling millions of years into a journey.

</details>

### A transfer between two moving states

The scalar calculation above gives a useful check. The actual flight leaves Saturn at about 19.57 km/s and must reach Ross 248 with a different speed **and direction**. The solver works with three-component specific momentum $`\mathbf q=\gamma\mathbf v`$. Here $`\mathbf v`$ is the transfer coordinate derivative. In the flat section it is also the local physical velocity. The target is the [entry state of the encounter](#handoff-between-a-track-and-an-encounter).

The planner varies a trial peak vector $`\mathbf q_p`$. It integrates the burn from $`\mathbf q_0`$ to $`\mathbf q_p`$, a possible coast, and the braking segment to $`\mathbf q_1`$. The residual $`\mathbf R`$ is the sum of the three integrated displacements minus the required vector $`\mathbf D`$. A damped Newton iteration estimates its three Jacobian columns by central differences and solves for the correction. A trial step is halved when it increases the miss. An invalid solution inhibits engagement.

```math
\begin{aligned}
\mathbf R={}&\Delta\mathbf x_{\rm burn}+\Delta\mathbf x_{\rm coast}\\[2pt]
&+\Delta\mathbf x_{\rm brake}-\mathbf D .
\end{aligned}
```

At the 0.99 c limit, the trial magnitude beyond the cap controls coast duration. A throttle change before braking restarts this calculation with the current position and momentum. At zero throttle the planner can coast and reserve the terminal maneuver. Braking has priority once it begins. The default leg has no speed-limited coast. The two burns take **6.058972 yr** and **6.058021 yr**. Their difference comes from matching the endpoint velocities.

<details>
<summary><strong>Integrate a non-collinear burn with bounded proper acceleration</strong></summary>

Parameterize a burn with a constant vector $`\mathbf b=d\mathbf q/dt`$. Then $`\mathbf q(t)=\mathbf q_0+t\mathbf b`$. The four-velocity is $`U=(c\gamma,\mathbf q)`$, so the four-acceleration is $`A=\gamma\,dU/dt`$. Its time component is $`\mathbf q\cdot\mathbf b/c`$ and its spatial component is $`\gamma\mathbf b`$. With the $`(-,+,+,+)`$ convention,

<div align="center">

$`\displaystyle
\begin{aligned}
a^2&=\gamma^2\lVert\mathbf b\rVert^2-
(\mathbf q\cdot\mathbf b)^2/c^2 \\[2pt]
&=\lVert\mathbf b\rVert^2+\lVert\mathbf q\times\mathbf b\rVert^2/c^2 .
\end{aligned}`$

</div>

Because $`\mathbf q\times\mathbf b`$ is constant, each segment has constant proper acceleration magnitude. For $`\Delta\mathbf q=\mathbf q_1-\mathbf q_0`$, choose the duration

<div align="center">

$`\displaystyle
\begin{aligned}
W&=\lVert\mathbf q_0\times\Delta\mathbf q\rVert/c \\[2pt]
\Delta t&=\sqrt{\lVert\Delta\mathbf q\rVert^2+W^2}/a .
\end{aligned}`$

</div>

Split $`\mathbf q`$ into a component along $`\Delta\mathbf q`$ and a constant transverse vector $`\mathbf q_\perp`$. The integral of the parallel velocity follows from $`d\gamma/dt=(\mathbf q\cdot\mathbf b)/(\gamma c^2)`$. The transverse displacement is simply $`\mathbf q_\perp\Delta\tau`$. For the proper-time integral, substitute $`q_\parallel=\sqrt{c^2+\lVert\mathbf q_\perp\rVert^2}\sinh\eta`$. The half-angle identity from the scalar case still applies.

<div align="center">

$`\displaystyle
\begin{aligned}
S&=\gamma_0+\gamma_1 \\[2pt]
z&=\lVert\Delta\mathbf q\rVert/(cS) \\[2pt]
A_z&=\mathrm{atanh}(z)/z-1 \\[2pt]
\Delta\tau&=2\Delta t(1+A_z)/S \\[2pt]
\Delta\mathbf x&=\frac{\Delta t}{S}(\mathbf q_0+\mathbf q_1+2A_z\mathbf q_\perp).
\end{aligned}`$

</div>

At zero increment take $`A_z=0`$. These formulas give ordinary uniform drift. Tests independently integrate $`\mathbf q/\gamma`$ with Simpson quadrature and check the four-acceleration norm. The production calculation samples the final segment backward from the target to retain the last few kilometers accurately.

</details>

**Local overlap.** The analytic solution is a flat-spacetime thrust model. At each endpoint a short region, at most 40% of the endpoint radius or 20% of the transfer length, fades the local gravity parameter with the cubic transition. The planner preserves the coordinate velocity there and converts it back to the local frame. The clock adds the gravity delay and the difference between curved and flat motion delays to the exact flat integral. The 1 g bound refers to the ideal flat-space drive calculation. These overlaps approximate the change of chart and do not integrate a self-consistent thrust field in a many-body spacetime.

[Vector drive planner and exact integrals](src/flight/burn.ts) · [Velocities and boosts](src/flight/spacetime.ts) · [Independent quadrature](tests/trajectory.test.mjs)

### Aberration and Doppler shift

**REL → LIGHT** displays a circle of equally spaced source directions and their apparent locations in the moving frame. The arrow shows velocity. Forward sources shift toward higher frequencies and occupy a smaller cone. At $`0.8c`$ a source that was perpendicular to the flight path appears just $`36.87^\circ`$ from forward.

![Two circles of sky directions, first at rest then moving at 0.8 c. A side ray moves to 36.87 degrees. The forward frequency triples and the rear frequency drops to one third.](docs/maths/aberration.svg)

Point $`\mathbf n`$ **from the observer to the source**. The photon travels along $`-\mathbf n`$. With $`\boldsymbol\beta=\mathbf v/c`$, the frequency ratio $`D`$ and new angle follow from the same Lorentz boost.

```math
\begin{aligned}
D&=\gamma(1+\boldsymbol\beta\cdot\mathbf n) \\[2pt]
\cos\theta'&=\frac{\cos\theta+\beta}{1+\beta\cos\theta}.
\end{aligned}
```

At the front and rear $`D=\gamma(1\pm\beta)`$. In a spherical field a stationary source at infinity adds a factor $`1/\alpha`$ at the receiver. These readings describe ideal ray directions relative to velocity. An actual source can be occulted.

<details>
<summary><strong>Derive the vector aberration formula and the apparent concentration</strong></summary>

Use units with time component $`ct`$. The null wave vector is proportional to $`\nu(1,-\mathbf n)`$. Transform its time component with the boost above. The minus sign on the propagation direction gives the plus sign in $`D`$. Transform the parallel component, leave the transverse part alone and divide by the new frequency. Writing $`b=\boldsymbol\beta\cdot\mathbf n`$ gives

<div align="center">

$`\displaystyle
\begin{aligned}
k&=\gamma\left(1+\frac{\gamma b}{1+\gamma}\right) \\[2pt]
\mathbf n'&=\frac{\mathbf n+k\boldsymbol\beta}{D}.
\end{aligned}`$

</div>

The identity $`(\gamma-1)/\beta^2=\gamma^2/(\gamma+1)`$ keeps the formula defined at rest. A reverse boost uses $`-\boldsymbol\beta`$. Differentiating $`\cos\theta'`$ with respect to $`\cos\theta`$ yields $`1/D^2`$. The azimuth is fixed, so the apparent solid angle changes as $`d\Omega'=d\Omega/D^2`$.

</details>

The [star shader](src/render/shaders/catalog.vert.glsl) projects individual sources forward. The [sky shader](src/render/shaders/observer.glsl) traces each window direction backward. Both use the same transformation. Displayed stellar magnitude includes a $`-5\log_{10}(D/\alpha)`$ term plus exposure compensation. The color palette approximates a shifted spectrum with compressed brightness. Distances come from the fixed catalog and the pilot's current position. Retarded stellar positions and full spectral transport are outside the model.

## General relativity

### A clock and a ruler near a mass

Near one spherical, nonrotating body, the simulator uses the [Schwarzschild exterior](https://sites.science.oregonstate.edu/physics/coursewikis/GGR/book/ggr/schwgeo.html). Let $`\mu=GM`$, $`m=\mu/c^2`$ and $`r`$ be areal radius, so a sphere has area $`4\pi r^2`$. The Schwarzschild radius is $`r_s=2m`$. The exterior chart requires $`r \gt r_s`$.

```math
\begin{aligned}
F&=1-2m/r,\quad \alpha=\sqrt F \\[2pt]
ds^2&=-Fc^2dt^2+\frac{dr^2}{F}+r^2d\Omega^2 \\[2pt]
d\Omega^2&=d\theta^2+\sin^2\theta\,d\phi^2 .
\end{aligned}
```

A stationary observer measures elapsed time $`\alpha\,dt`$ and radial distance $`dr/\alpha`$. A moving ship also has special relativistic time dilation relative to that observer. Multiplying the two factors gives $`d\tau/dt=\alpha/\gamma`$. At rest at $`r=16m`$, the clock rate is $`\sqrt{7/8}=0.935414`$. In the flyby the ship is moving, so the rate is lower still.

### The state integrated by the engine

The [worldline](src/flight/spacetime.ts) stores $`\mathbf x=r\mathbf n`$ in body-centered coordinates and $`\mathbf w=d\mathbf x/d\tau`$. Its Cartesian-looking components encode axes and areal radius. A local radial ruler stretches the radial component. Define $`w_r=\mathbf w\cdot\mathbf n`$ and write $`\mathbf q`$ for physical specific momentum in the local static frame.

```math
\begin{aligned}
\mathbf q &= \mathbf w+(\alpha^{-1}-1)w_r\mathbf n \\[2pt]
\gamma &= \sqrt{1+q^2/c^2} \\[2pt]
\mathbf v &= \mathbf q/\gamma \\[2pt]
\frac{d\mathbf x}{dt}&=\frac{\alpha}{\gamma}\mathbf w.
\end{aligned}
```

**LOCAL VEL** measures $`\lVert\mathbf v\rVert`$. A trajectory derivative uses the last line. One more conversion takes $`\mathbf v`$ into the frame of the rotating air during ascent.

<details>
<summary><strong>Use time and angle symmetries to obtain the radial equation</strong></summary>

Choose the free orbit's plane as the equatorial plane. In this derivation a dot means $`d/d\tau`$. Half the metric applied to the four-velocity gives the Lagrangian

<div align="center">

$`\displaystyle
2\mathcal L=-Fc^2\dot t^2+\dot r^2/F+r^2\dot\phi^2 .`$

</div>

Neither $`t`$ nor $`\phi`$ appears explicitly, so their conjugate momenta are conserved. Define the dimensionless specific energy $`E`$ and specific angular momentum magnitude $`H`$ by

<div align="center">

$`\displaystyle
\begin{aligned}
E&=F\dot t=\alpha\gamma \\[2pt]
H&=r^2\dot\phi=\lVert\mathbf x\times\mathbf w\rVert .
\end{aligned}`$

</div>

Insert these into $`2\mathcal L=-c^2`$ and multiply by $`F`$.

<div align="center">

$`\displaystyle
\begin{aligned}
\dot r^2&=c^2E^2-F(c^2+H^2/r^2) \\[2pt]
K&=c^2(E^2-1) \\[2pt]
\dot r^2&=K+\frac{2\mu}{r}-\frac{H^2}{r^2}
+\frac{2mH^2}{r^3}.
\end{aligned}`$

</div>

The last term is essential in strong gravity. To retain accuracy when $`E`$ is very close to 1, combine $`\dot r^2+H^2/r^2=w^2`$ before evaluating $`K`$.

<div align="center">

$`\displaystyle
K=w^2-\frac{2\mu}{r}\left(1+\frac{H^2}{c^2r^2}\right).`$

</div>

Finally, use $`\gamma=E/\alpha`$ in $`v^2/c^2=1-\gamma^{-2}`$. Rearranging gives $`v^2=(K+2\mu/r)/(1+K/c^2)`$, the [opening speed calculation](#the-saturn-example).

</details>

### Free fall and commanded thrust

In free fall the engine integrates

```math
\frac{d\mathbf w}{d\tau}
=-\frac{\mu\mathbf n}{r^2}
\left(1+\frac{3H^2}{c^2 r^2}\right).
```

This equation is for the **proper-time derivative** of $`\mathbf w`$. Applying its factor directly to an ordinary coordinate acceleration would give the wrong orbit. In the weak-field, low-speed limit the clock rate approaches one, $`H/(rc)`$ becomes small and inverse-square acceleration remains.

<details>
<summary><strong>Recover the three-dimensional equation from the radial potential</strong></summary>

Differentiate the radial equation with fixed $`K`$ and $`H`$. Cancel $`2\dot r`$ and extend the result continuously through the turning points.

<div align="center">

$`\displaystyle
\ddot r=-\frac{\mu}{r^2}+\frac{H^2}{r^3}-\frac{3mH^2}{r^4}.`$

</div>

The radial part of $`\ddot{\mathbf x}`$ is $`\ddot r-r\dot\phi^2`$. Subtract $`H^2/r^3`$ and use $`m=\mu/c^2`$. Conservation of $`r^2\dot\phi`$ removes the transverse part. This supplies the vector equation used for both Earth and a freely coasting ship near a massive target.

</details>

<details>
<summary><strong>Transform an accelerometer command into the integrator's variables</strong></summary>

Let $`\mathbf a_0`$ be the non-gravitational acceleration in the instantaneous rest frame. Choose that frame by a pure boost of the local static axes. The four-acceleration is $`(0,\mathbf a_0)`$ in the ship frame. Boost back to the static frame and use $`\mathbf q=\gamma\mathbf v`$ to obtain its spatial part.

<div align="center">

$`\displaystyle
\mathbf A=\mathbf a_0+
\frac{\mathbf q(\mathbf q\cdot\mathbf a_0)}{c^2(\gamma+1)}.`$

</div>

A static radial basis vector converts to the coordinate radial basis with factor $`\alpha`$. Add the following to the right-hand side of $`d\mathbf w/d\tau`$.

<div align="center">

$`\displaystyle
\mathbf A_{\rm chart}=\mathbf A+
(\alpha-1)(\mathbf n\cdot\mathbf A)\mathbf n .`$

</div>

Multiply the full equation by $`\alpha/\gamma`$ to advance in coordinate time. The local boost and the gravitational connection now enter through separate terms. The code reconstructs the temporal component through the four-velocity normalization.

</details>

### Turning points and the shape of a flyby

Use a radial phase $`\chi`$ with $`\chi=0`$ at periapsis, and assign a length $`P=r_p(1+e)`$. The game advances two angles. $`\chi`$ tracks radius, while $`\phi`$ is the physical azimuth in the orbital plane. The [Darwin parametrization](https://arxiv.org/pdf/1512.01556#page=3) keeps the radial turning point regular. Here $`P`$ is dimensional. Many references instead use $`p=P/m`$.

```math
\begin{aligned}
r(\chi)&=\frac{P}{1+e\cos\chi} \\[2pt]
B&=6+2e\cos\chi \\[2pt]
\frac{d\phi}{d\chi}&=(1-Bm/P)^{-1/2}.
\end{aligned}
```

A bound orbit has $`0\le e \lt 1`$. An open flyby uses $`e \gt 1`$ over the range where the radius stays positive. Ordinary planned passes use $`e=3.8`$. The Sagittarius A* pass uses $`e=1.4`$. The pilot can select a bound arrival with $`e=1/3`$ or an open pass. Both are solved before departure.

![The Saturn trajectory in its own orbital plane. Equal time markers separate near the closest approach at 348,000 km.](docs/maths/flyby.svg)

<details>
<summary><strong>Factor the cubic to derive angular momentum, energy and the two angles</strong></summary>

Write $`z=1/r`$ and use $`dz/d\phi=-\dot r/H`$. The radial equation becomes

<div align="center">

$`\displaystyle
\begin{aligned}
\left(\frac{dz}{d\phi}\right)^2
&=2mz^3-z^2 \\[2pt]
&\quad+\frac{2\mu z+K}{H^2}.
\end{aligned}`$

</div>

Two roots are $`z_\pm=(1\pm e)/P`$. For a flyby the negative root is an algebraic device. Matching the quadratic coefficient fixes the third root $`z_3=1/(2m)-2/P`$. Match the linear and constant coefficients of $`2m(z-z_+)(z-z_-)(z-z_3)`$.

<div align="center">

$`\displaystyle
\begin{aligned}
D_P &= P-(3+e^2)m \\[2pt]
H^2 &= \mu P^2/D_P \\[2pt]
K &= \frac{\mu(e^2-1)(P-4m)}{P D_P} \\[2pt]
E &= \sqrt{1+K/c^2} .
\end{aligned}`$

</div>

Substitute $`z=(1+e\cos\chi)/P`$. The first two factors give $`-e^2\sin^2\chi/P^2`$. Cancel the same squared derivative factor from $`(dz/d\phi)^2`$.

<div align="center">

$`\displaystyle
\left(\frac{d\chi}{d\phi}\right)^2
=1-Bm/P .`$

</div>

Choose increasing azimuth and invert. The branch used by the simulator requires $`D_P \gt 0`$ and $`P \gt (6+2e)m`$. The code rejects forbidden and plunging parameter combinations in the encounter planner.

</details>

<details>
<summary><strong>Locate the ship at a requested time without stepping through hours of flight</strong></summary>

Set $`J=d\phi/d\chi`$. From $`H=r^2d\phi/d\tau`$ and $`E=Fdt/d\tau`$,

<div align="center">

$`\displaystyle
\begin{aligned}
d\tau/d\chi&=r^2 J/H \\[2pt]
dt/d\chi&=(E/F)\,r^2 J/H \\[2pt]
dr/d\tau&=H e\sin\chi/(P J).
\end{aligned}`$

</div>

For a flyby set $`r_i=2.8r_p`$ and choose the inbound root $`\chi_i=-\arccos[(P/r_i-1)/e]`$. The outbound endpoint uses the positive root at the same radius. A bound trajectory covers $`[-\pi,\pi]`$. The [encounter table](src/flight/geodesic.ts) integrates the angle, coordinate time and two clock delays in 1,024 panels. For each integrand $`g`$ the panel rule is

<div align="center">

$`\displaystyle
\begin{aligned}
h&=(b-a)/6 \\[2pt]
z&=(a+b)/2 \\[2pt]
S&=g(a)+4g(z)+g(b) \\[2pt]
\int_a^b g\,d\chi&\simeq hS .
\end{aligned}`$

</div>

For a requested time $`t_*`$, binary search locates a panel. Interpolation seeds two Newton corrections $`\chi\gets\chi-(t(\chi)-t_*)/(dt/d\chi)`$. The normal $`\mathbf n`$ and tangent $`\mathbf t`$ at the solved angle give

<div align="center">

$`\displaystyle
\mathbf x=r\mathbf n,\qquad
\mathbf w=\dot r\,\mathbf n+(H/r)\mathbf t .`$

</div>

The incoming direction and the perpendicular projection of the nominal offset define the plane. The [asymptotic angle or apoapsis condition](#handoff-between-a-track-and-an-encounter) fixes the orientation of its periapsis. The tests integrate the original vector equation independently to check the table.

</details>

## A pass by Sagittarius A*

The fourth route entry targets the Galactic center. The game takes a mass of **4.152 million solar masses** and a distance of **8,178 pc** from the noise-model fit in [GRAVITY Collaboration, 2019, Table 1](https://arxiv.org/pdf/1904.05721#page=4). Its radio position comes from [Xu et al., 2022](https://arxiv.org/abs/2210.03390). We freeze that direction in the catalog. These observations set the location and scale. The nonrotating spacetime, encounter plane and luminous disk are simulation choices.

![The curved images of the disk above and below the black hole, seen from the cockpit. The central display compares both clocks and the right display shows the geodesic.](docs/guide/sagittarius.jpg)

At this mass $`r_s`$ is about **12,261,894 km**. The plan takes the ship to $`r_p=8r_s=16m`$. That is about 98.10 million km from the center. The local speed reaches **114,918 km/s**. The ship clock ticks just **0.863961 s** per coordinate second at periapsis.

![Over about 121 coordinate minutes the two rate factors decline and recover. The gravity and motion delays continue growing throughout.](docs/maths/dilation.svg)

| During the pass | Result |
| --- | ---: |
| Coordinate duration | 7,259.830 s |
| Proper duration | 6,593.383 s |
| Delay assigned to gravity | 297.892 s |
| Delay assigned to motion | 368.555 s |
| Flight playback with automatic timing | 28 s |

The graph starts its counters at entry. **REL** keeps its counters running from liftoff, so it includes previous legs. The clock-rate curve rises again after periapsis while accumulated delays keep increasing.

| **ORB** reports the fitted orbit | **NAV** follows the current position |
| --- | --- |
| ![Orbit instrument showing the open Schwarzschild orbit at Sagittarius A*.](docs/guide/black-hole-orbit.jpg) | ![The green measured arc ends at the ship and the dashed amber arc continues past periapsis.](docs/guide/black-hole-nav.jpg) |

## Light around a black hole

Trace the light **backward from the eye**. First undo the ship's Lorentz boost. At the resulting static observer let $`\psi`$ be the angle from the inward radial direction and $`R=r/m`$. The dimensionless impact parameter $`b`$ and inverse radius $`u`$ satisfy

```math
\begin{aligned}
b&=\frac{R\sin\psi}{\sqrt{1-2/R}} \\[2pt]
u(0)&=1/R,\quad u'(0)=\cos\psi/b \\[2pt]
u''&=3u^2-u .
\end{aligned}
```

Here a prime denotes the derivative with respect to the ray's orbital angle $`\phi`$. Near a radial ray the code uses a small nonzero denominator and handles outward escape separately.

![Backward light paths from a static observer at 16 gravitational radii. Some paths cross the horizon, others escape after circling the photon sphere.](docs/maths/rays.svg)

For a static observer at $`16m`$, the shadow has half-angle **17.685°**. It changes with observer radius. The moving pilot sees a further aberration and the bright disk can cover part of the shadow. The radius $`2m`$ marks the horizon. The radius $`3m`$ marks the unstable circular light orbit. The disk model starts at $`6m`$.

<details>
<summary><strong>Derive the ray equation, the critical impact parameter and the shadow</strong></summary>

Use an affine parameter $`\lambda`$ along a null ray. The energy and angular momentum constants are $`\mathcal E=F c^2 dt/d\lambda`$ and $`\mathcal J=r^2d\phi/d\lambda`$. Define $`b=c|\mathcal J|/(m|\mathcal E|)`$. Setting $`ds^2=0`$ in the orbital plane and writing $`u=m/r`$ gives

<div align="center">

$`\displaystyle
(u')^2=b^{-2}-u^2+2u^3.`$

</div>

Differentiate once to recover $`u''=3u^2-u`$. A static local tetrad scales energy by $`1/\alpha`$. The ratio of transverse to total local momentum is $`\sin\psi=b\alpha/R`$, which gives the initial data. An inward ray begins with increasing $`u`$.

The maximum of $`u^2(1-2u)`$ occurs at $`u=1/3`$, since its derivative is $`2u(1-3u)`$. At that unstable circular solution $`1/b^2=1/27`$. For observers outside the photon sphere, inward rays with $`b \lt 3\sqrt3`$ enter the hole. The [shadow edge](https://arxiv.org/pdf/2205.05855#page=3) is therefore

<div align="center">

$`\displaystyle
\sin\psi_{\rm edge}=\frac{3\sqrt3}{R}\sqrt{1-2/R}.`$

</div>

To locate a ray that exits the integration grid between samples, the solver integrates $`d\phi/du`$ over the remaining short interval down to $`u=0`$.

</details>

<details>
<summary><strong>Why the disk begins at six gravitational radii</strong></summary>

Set the radial proper acceleration of a circular timelike geodesic to zero in the [radial equation](#free-fall-and-commanded-thrust). It gives

<div align="center">

$`\displaystyle
\begin{aligned}
H^2 &= \frac{\mu r^2}{r-3m} \\[2pt]
\frac{dt}{d\tau}&=(1-3m/r)^{-1/2} \\[2pt]
\Omega_{\rm disk}&=\frac{d\phi}{dt}=\sqrt{\mu/r^3}.
\end{aligned}`$

</div>

To test stability, displace the radius by $`\epsilon`$ at fixed $`H`$. Differentiate the radial acceleration at the circular solution. To first order,

<div align="center">

$`\displaystyle
\ddot\epsilon=-\frac{\mu(r-6m)}{r^3(r-3m)}\epsilon .`$

</div>

The sign changes at $`6m`$, the innermost stable circular orbit for this geometry. The simulated emission extends from there to $`15m`$. Its outer edge, color and density pattern are artistic choices.

</details>

<details>
<summary><strong>Find repeated disk images and their received frequencies</strong></summary>

Let $`\mathbf n`$ point from the center to the camera and $`\mathbf t`$ be the ray's transverse unit direction. Any point's radial direction along the ray is

<div align="center">

$`\displaystyle
\mathbf p(\phi)=\mathbf n\cos\phi+\mathbf t\sin\phi.`$

</div>

A disk with unit normal $`\mathbf k`$ is crossed where $`\mathbf k\cdot\mathbf p=0`$. Use the first root in $`[0,\pi)`$ and the next two roots spaced by $`\pi`$. At each crossing, read $`u=m/r`$ from the light-path table. Discard crossings beyond the emitter or outside the annulus. This is how light from the far side can reach the observer from above and below.

Frequency follows from contracting the photon four-momentum with the emitter's and observer's four-velocities. For the orbiting gas, the time factor is $`1/\sqrt{1-3u}`$ and the dimensionless angular frequency is $`u^{3/2}`$. Let $`b_z=b(\mathbf n\times\mathbf t)\cdot\mathbf k`$ use the **backward** ray direction. Physical photon propagation reverses the angular momentum sign. Thus the emitted frequency relative to infinity is $`(1+b_z u^{3/2})/\sqrt{1-3u}`$. The final frequency ratio is

<div align="center">

$`\displaystyle
g_{\rm ray}=\frac{D}{\alpha_{\rm eye}}\,
\frac{\sqrt{1-3u}}{1+b_z u^{3/2}} .`$

</div>

The shader weights emission by $`g_{\rm ray}^4`$ and compresses the result for the screen. The disk pattern orbits with the circular angular velocity. This is a thin-disk visualization with approximate absorption, limited image orders and one simulation time for the gas. It omits ray-dependent travel delays, plasma dynamics and spin.

</details>

**Rendering budget.** The [ray solver](src/flight/light.ts) traces 2,048 launch angles distributed quadratically in $`\psi`$. It stores the endpoint and 193 radius samples per ray, spaced by $`\pi/64`$ up to $`3\pi`$. The [lens shader](src/render/shaders/lens.glsl) interpolates this table at the current observer radius. Very near the critical angle a ray can exceed the angle budget. Such unresolved rays lose their background. The sky behind the lens uses [2MRS directions and a diffuse background](docs/ART.md). The lens fades into the ordinary sky between $`320m`$ and $`940m`$. The inbound warp view blends optical models as an approximation to this transition.

## Powered ascent

The booster starts with **563,500 kg**. That includes 411,000 kg of first-stage propellant, a 28,000 kg casing, 109,000 kg of upper-stage propellant and 15,500 kg of dry upper stage. The engine burns fuel and the vehicle sheds the casing at separation. Both changes matter to the acceleration.

### Mass flow and thrust

In this section $`m`$ denotes mass in kg. Let $`I_{\rm sp}`$ be specific impulse in seconds and $`g_0=9.80665`$ m/s². The effective exhaust velocity is $`v_e=g_0 I_{\rm sp}`$. During a coordinate slice $`\Delta t`$ the controller samples the initial clock rate to estimate $`\Delta\tau\simeq\Delta t\,\alpha/\gamma`$. Actual throttle $`u`$ selects a mass flow per proper second.

```math
\begin{aligned}
\Delta m&=\min(m_{\rm fuel},u\dot m_{\max}\Delta\tau) \\[2pt]
F_T&=\frac{\Delta m}{\Delta\tau}\,v_e \\[2pt]
m_{\rm mid}&=m_{\rm start}-\frac{\Delta m}{2}
\end{aligned}
```

The first stage uses $`\dot m_{\max}=2830`$ kg/s and $`I_{\rm sp}=286+34(1-e^{-h/7.2})`$ with $`h`$ in km above the pad. At sea level and full throttle, $`v_e=2804.70`$ m/s, $`F_T=7.9373`$ MN and $`F_T/(m g_0)=1.436`$. Gravity consumes much of that initial acceleration. The upper stage uses 371 s and chooses its maximum flow to give 1.20 MN.

<details>
<summary><strong>Derive thrust and the ideal rocket equation from momentum</strong></summary>

Use the low-speed, nonrelativistic exhaust approximation appropriate to a chemical rocket. Consider a short burn in one dimension with no external forces. The vehicle initially has mass $`m`$ and speed $`v`$. Expel a positive amount $`\Delta m`$ backward at speed $`v_e`$ relative to the rocket. To first order, momentum conservation gives

<div align="center">

$`\displaystyle
\begin{aligned}
mv={}&(m-\Delta m)(v+\Delta v) \\[2pt]
&+\Delta m(v-v_e) .
\end{aligned}`$

</div>

Cancel $`mv`$ and discard the second-order product $`\Delta m\,\Delta v`$. Then $`m\Delta v\approx v_e\Delta m`$. Dividing by the burn duration gives the thrust law. Since vehicle mass decreases, $`m\,dv=-v_e\,dm`$. With constant $`v_e`$ and thrust along the velocity direction,

<div align="center">

$`\displaystyle
\Delta v=\int_{m_f}^{m_i}\frac{v_e}{m}\,dm
=v_e\ln\frac{m_i}{m_f}.`$

</div>

This is a useful ideal benchmark. The simulator evaluates forces slice by slice because exhaust speed, attitude, air density and gravity vary. Dropping a casing changes mass without delivering an exhaust impulse.

</details>

### Air density and drag

Between two samples $`(h_1,\rho_1)`$ and $`(h_2,\rho_2)`$, density is linear in **log density**. With $`u=(h-h_1)/(h_2-h_1)`$,

```math
\rho(h)=\rho_1\left(\frac{\rho_2}{\rho_1}\right)^u.
```

At 12.5 km the height is halfway between 10 and 15 km, so $`\rho=\sqrt{0.4135\times0.1948}\approx0.2838`$ kg/m³. The table starts at sea level and the function returns zero above 800 km.

Take the speed relative to the rotating air, $`s=1000\lVert\mathbf v_a\rVert`$ in m/s. The instrument shows dynamic pressure in **kPa**, while force uses pascals.

```math
\begin{aligned}
q_{\rm Pa} &= \tfrac12 \rho s^2 \\[2pt]
q_{\rm kPa} &= 0.0005\,\rho s^2 \\[2pt]
\mathbf F_D &= -q_{\rm Pa}(C_D A)\hat{\mathbf v}_a
\end{aligned}
```

Drag vanishes at zero airspeed. If density stays constant, doubling airspeed quadruples $`q`$. During a climb, density falls while speed rises. This competition creates **Max Q**.

![First-stage dynamic pressure peaks at 32.17 kPa about 55 seconds after liftoff. The actual throttle drops near 82 percent, recovers and later falls again under the load limit.](docs/maths/max-q.svg)

**Read the two dips.** In the reference run, pressure peaks at **32.167 kPa** near **T+55.46 s** and **9.03 km** above the pad. Automatic pressure limiting reduces throttle to about **81.8%**. The requested **THR** remains 100%. The later dip occurs in thin air because the nearly empty booster needs less thrust to stay close to the **4 g** load target. The two-stage flight peaks at about **4.01 g** because the controller responds over time.

<details>
<summary><strong>Derive the peak condition and reconstruct the throttle controller</strong></summary>

With positive density and airspeed, differentiate $`\ln q=\ln(\tfrac12)+\ln\rho+2\ln s`$. At a smooth interior maximum,

<div align="center">

$`\displaystyle
\frac{\dot\rho}{\rho}+2\frac{\dot s}{s}=0.`$

</div>

The rate of fractional density loss balances twice the fractional speed gain. The game tracks the largest sample. It announces **Max Q passed** after the peak has exceeded 10 kPa and pressure has fallen by more than 0.2 kPa. The annunciation therefore comes slightly after the maximum.

The drag model uses a height-dependent sound speed in m/s and Mach number $`M=s/a_s`$. It takes the reference area $`A=10.8`$ m² and varies the drag coefficient $`C_D`$ with Mach number.

<div align="center">

$`\displaystyle
\begin{aligned}
h'&=\min(h,12) \\[2pt]
a_s&=\max(292,340-4h') \\[2pt]
x&=(M-1.08)/\sqrt{0.105} \\[2pt]
C_D&=0.26+0.29e^{-x^2} \\[2pt]
&\quad +0.105S(1.1,2.2,M).
\end{aligned}`$

</div>

The exponential raises drag near Mach 1.08. The pressure cap is $`u_q=1-0.46S(27,39,q_{\rm kPa})`$ with automatic guidance and 1 with manual control. To limit thrust per unit mass to $`4g_0`$, solve $`u\,v_e\dot m_{\max}/m\le4g_0`$ for $`u`$. With the engine lit and no cutoff,

<div align="center">

$`\displaystyle
u_*=\min\left(u_{\rm pilot},u_q,\frac{4g_0m}{v_e\dot m_{\max}}\right).`$

</div>

The actual throttle approaches $`u_*`$ with an exponential rate of $`6.5`$ s⁻¹. The controller also holds demand at zero for 2.5 seconds of engine proper time after separation. Dynamic pressure above 60 kPa ends the flight.

</details>

### From force to a new velocity

Let $`\hat{\mathbf t}`$ be the instantaneous thrust direction. The code keeps positions in km and velocities in km/s, while thrust and drag are in newtons. The factor of 1000 in the force term converts m/s² to km/s². Earth's gravitational parameter is $`\mu_E=398600.435507`$ km³/s².

```math
\begin{aligned}
\mathbf F&=F_T\hat{\mathbf t}+\mathbf F_D \\[2pt]
\mathbf a_0&=\frac{\mathbf F}{1000m_{\rm mid}} \\[2pt]
\text{load in g}&=\frac{\lVert\mathbf F\rVert}{m_{\rm mid}g_0}
\end{aligned}
```

The [four-acceleration transform](#free-fall-and-commanded-thrust) injects $`\mathbf a_0`$ into the Schwarzschild equations. The launch model approximates the air and ship drag axes as parallel at these low speeds. The **LOAD** gauge during the burn measures non-gravitational force per mass. **TKN → ACCEL** projects the finite change of coordinate velocity per coordinate second onto the starting radial direction and converts it to m/s². A vehicle in free fall can have substantial gravitational acceleration while its occupants feel weightless.

| **ENG** during the first burn | **TKN** before ignition |
| --- | --- |
| ![During the ascent the engine gauge reports delivered thrust alongside load, commanded throttle and dynamic pressure.](docs/guide/burn.jpg) | ![Before ignition the propellant page reports 563.50 tonnes wet mass, 411.00 and 109.00 tonnes in the two stages, and 315 kPa tank pressure.](docs/guide/tanks.jpg) |

[Density table and `Booster.update`](src/flight/booster.ts) · [Staging and pressure checks](src/flight/mission.ts) · [Instrument readouts](src/render/avionics.ts)

## Guidance and attitude

### Turning the thrust vector

On the pad, the window looks toward the horizon while the **ATT** sphere reports a vertical thrust axis. The simulator controls the view and the direction of engine force separately.

During the first stage it commands a pitch $`\gamma`$ above the local horizontal. With $`t`$ here denoting accumulated engine proper seconds since liftoff and the [smooth transition](#three-clocks) defined above, the command in degrees is

```math
\begin{aligned}
\gamma_1(t)={}&90-3S(6,16,t) \\[2pt]
&-39S(12,99,t) \\[2pt]
&-37S(62,165,t).
\end{aligned}
```

The upper stage targets $`h_*=195`$ km and zero radial speed. Define $`\lambda=\alpha/\gamma_{\rm Lorentz}`$ and use coordinate radial speed $`v_r=\lambda w_r`$. In the following guidance calculation $`T`$ denotes a remaining guidance horizon in seconds and $`\gamma`$ denotes pitch. The controller asks for a radial acceleration

```math
a_c=\frac{6(h_*-h)}{T^2}-\frac{4v_r}{T}.
```

The first term corrects the height error. The second brakes an existing climb. The guidance horizon starts at 245 s at separation, decreases with upper-stage age and has a floor of 32 s. Each step starts a fresh calculation from the current state.

<details>
<summary><strong>Derive the coefficients 6 and 4 from a cubic with four boundary conditions</strong></summary>

Approximate the future height for $`0\le s\le T`$ by a cubic. Choose its constant and linear terms to match the current height and radial velocity.

<div align="center">

$`\displaystyle
H(s)=h+v_rs+As^2+Bs^3`$

</div>

At the end, impose $`H(T)=h_*`$ and $`H'(T)=0`$. Set $`\Delta h=h_*-h`$.

<div align="center">

$`\displaystyle
\begin{aligned}
AT^2+BT^3&=\Delta h-v_r T \\[2pt]
2AT^2+3BT^3&=-v_r T
\end{aligned}`$

</div>

Multiply the first equation by three and subtract the second. This eliminates $`B`$ and leaves $`AT^2=3\Delta h-2v_r T`$. The initial second derivative is $`H''(0)=2A`$, which yields the commanded $`a_c`$. The cubic supplies a local command. The force integrator still determines the flown trajectory.

</details>

<details>
<summary><strong>Convert that acceleration to a pitch angle and check it at T+300 s</strong></summary>

Use the free radial equation in proper time and write $`w_t=H/r`$. The guidance estimate holds the clock rate fixed over its short update. It neglects drag, the derivative of the clock rate and tiny relativistic terms in the thrust conversion. The actual integrator still updates the metric. Available thrust acceleration is $`a_T=1200/m`$ in km/s² for vehicle mass $`m`$ in kg. The 1200 comes from $`1.20\times10^6`$ N divided by 1000.

<div align="center">

$`\displaystyle
\begin{aligned}
g_*&=\frac{\mu_E}{r^2}\left(1+3w_t^2/c^2\right) \\[2pt]
g_{\rm eff}&=\lambda^2(g_*-w_t^2/r)\\[2pt]
a_c&\simeq-g_{\rm eff}+a_T\sin\gamma .
\end{aligned}`$

</div>

Solve for pitch and apply the guidance limits.

<div align="center">

$`\displaystyle
\begin{aligned}
b&=(g_{\rm eff}+a_c)/a_T \\[2pt]
b'&=\mathrm{clamp}(b,-0.55,0.91) \\[2pt]
\gamma_2&=\arcsin b'.
\end{aligned}`$

</div>

In the unarmed parking-orbit run at T+300.07 s, $`h\approx179.73`$ km, $`v_r\approx0.330`$ km/s, $`w_t\approx4.572`$ km/s, $`T\approx98.63`$ s and $`m\approx77{,}087`$ kg. The correction is about $`-0.00395`$ km/s². After allowing for gravity and tangential motion the command is about **7.95°**. The thrust axis still reads about **8.02°** because it responds gradually.

</details>

The controller rotates the local horizontal direction around the radial axis for manual yaw, then mixes horizontal and vertical components with $`\cos\gamma`$ and $`\sin\gamma`$. It smooths and renormalizes the thrust axis. Above 130 km, automatic upper-stage cutoff begins once the local static speed reaches $`\sqrt{\mu_E/(r-2\mu_E/c^2)}`$. A residual radial velocity can leave a slightly eccentric orbit.

### Steering toward a fix

The reference axes for cabin heading and pitch remain the launch site's initial $`E,N,U`$ directions. Heading $`\psi`$ turns from north toward east. Pitch $`\beta`$ raises the forward direction above that plane.

```math
\begin{aligned}
\mathbf f={}&\cos\beta\cos\psi\,\hat{\mathbf N} \\[2pt]
&+\cos\beta\sin\psi\,\hat{\mathbf E} \\[2pt]
&+\sin\beta\,\hat{\mathbf U}
\end{aligned}
```

**DELTA YAW** and **DELTA PITCH** show the signed changes in the two angles. **LOCK ERROR** is the angle between the two directions in space. During alignment the target is the planned entry point. On final approach the controller progressively shifts its aim toward the aberrated center direction. The view stays on that center during free fall. For the unit direction $`\hat{\mathbf d}`$,

```math
\epsilon=\arccos\left(\mathrm{clamp}(\mathbf f\cdot\hat{\mathbf d},-1,1)\right).
```

| Before the correction | After holding **Y−** briefly |
| --- | --- |
| ![The Moon needs minus 11.2 degrees of yaw. The total pointing error is 9.3 degrees.](docs/guide/aim-offset.jpg) | ![Yaw, pitch and total error reach zero and the drive can charge.](docs/guide/aim-locked.jpg) |

<details>
<summary><strong>Explain why 11.2° of yaw can correspond to only 9.3° of pointing error</strong></summary>

Take the dot product of two forward vectors in the same orthonormal basis. All mixed terms vanish. The horizontal terms combine through the cosine difference identity.

<div align="center">

$`\displaystyle
\begin{aligned}
\Delta\psi&=\psi_2-\psi_1 \\[2pt]
\cos\epsilon&=\sin\beta_1\sin\beta_2 \\[2pt]
&\quad +\cos\beta_1\cos\beta_2\cos\Delta\psi .
\end{aligned}`$

</div>

With both pitches near $`33.5^\circ`$ and a yaw difference of $`11.2^\circ`$, this gives $`\epsilon\approx9.34^\circ`$. Near a pole, a large yaw change can move the direction very little. For small differences in radians, $`\epsilon^2\approx(\Delta\beta)^2+\cos^2\!\beta\,(\Delta\psi)^2`$.

The signed angle helper wraps errors into $`[-180^\circ,180^\circ)`$. Turning from $`359^\circ`$ to $`1^\circ`$ therefore asks for $`+2^\circ`$. Automatic control multiplies the signed error by 2.95 s⁻¹, or 6 s⁻¹ during final approach, a pass or a bound orbit, then caps the pitch and yaw rates at 22°/s in ascent or 42°/s otherwise. Manual inputs add trim and approach their target rates smoothly.

</details>

<details>
<summary><strong>Build the camera rotation from heading, pitch and roll</strong></summary>

Let $`\mathbf f`$ be forward and $`\mathbf b_0`$ the horizontal direction at heading $`\psi+90^\circ`$. Roll through angle $`\rho`$ around $`\mathbf f`$. Because $`\mathbf f\cdot\mathbf b_0=0`$, the rotation formula reduces to

<div align="center">

$`\displaystyle
\mathbf b=\mathbf b_0\cos\rho+(\mathbf f\times\mathbf b_0)\sin\rho .`$

</div>

The camera's right, up and backward axes form the columns of a rotation matrix.

<div align="center">

$`\displaystyle
Q=[\,\mathbf b\quad\mathbf b\times\mathbf f\quad-\mathbf f\,]`$

</div>

The minus sign comes from looking down the camera's local negative $`Z`$ axis. The code converts $`Q`$ to a unit quaternion. Applying the inverse quaternion to a world direction gives its camera components, the same operation as $`Q^{\mathsf T}`$ for this orthonormal matrix.

The planet artwork uses another rotation. A pole direction and initial prime meridian define a base pose, then a rotation through $`\omega_{\rm body}\,t_{\rm MET}`$ spins the texture. The Moon's mean near side is pinned toward Earth. These simplified spins leave the orbital centers fixed.

</details>

[Pitch program](src/flight/booster.ts) · [Steering logic](src/flight/mission.ts) · [Camera basis](src/flight/universe.ts) · [Planet orientation](src/flight/rotation.ts)

## Integration and prediction

To see the whole ascent, leave **MODE** at **STBY** with automatic guidance and full throttle. Open **Nav → NAV** for the ground track and **GNC → ASC** for the altitude and speed history.

| The forecast on the pad | History after reaching orbit |
| --- | --- |
| ![A dashed amber ground track begins at the Florida launch site and runs northeast.](docs/guide/track.jpg) | ![The blue height curve levels near 195 km while the green speed curve keeps rising.](docs/guide/ascent-plot.jpg) |

The solver uses a fourth-order Runge–Kutta step (**RK4**) in coordinate seconds. Its state includes position, the spatial derivative with respect to proper time and two accumulated delays. Write $`\lambda=\alpha/\gamma`$, $`\mathbf a_{\rm geo}`$ for the [geodesic term](#free-fall-and-commanded-thrust) and $`\mathbf A_{\rm chart}`$ for the transformed proper force per mass.

```math
\begin{aligned}
\frac{d\mathbf x}{dt}&=\lambda\mathbf w \\[2pt]
\frac{d\mathbf w}{dt}&=\lambda(\mathbf a_{\rm geo}+\mathbf A_{\rm chart}) \\[2pt]
\frac{dD_g}{dt}&=1-\alpha \\[2pt]
\frac{dD_v}{dt}&=\alpha(1-1/\gamma).
\end{aligned}
```

The booster computes one command, drag estimate and midpoint mass per short slice. All four stages reevaluate the local metric, velocity, transformed force and delays. Pure coasts use zero commanded force. In a flat region, coasting with fixed specific momentum has an exact constant-velocity solution.

<details>
<summary><strong>Construct the weighted step and check its order of accuracy</strong></summary>

Collect the four quantities above in a state $`Y`$ and their derivatives in $`f(Y)`$. For a step of length $`h`$ the trials are

<div align="center">

$`\displaystyle
\begin{aligned}
k_1&=f(Y) \\[2pt]
k_2&=f(Y+hk_1/2) \\[2pt]
k_3&=f(Y+hk_2/2) \\[2pt]
k_4&=f(Y+hk_3) \\[2pt]
K&=k_1+2k_2+2k_3+k_4 \\[2pt]
Y_{\rm new}&=Y+\tfrac h6 K.
\end{aligned}`$

</div>

A useful check of the coefficients is the linear test equation $`Y'=aY`$. Substituting the four trials and writing $`z=ah`$ gives

<div align="center">

$`\displaystyle
\frac{Y_{\rm new}}Y=1+z+\frac{z^2}2+\frac{z^3}6+\frac{z^4}{24}.`$

</div>

This matches $`e^z`$ through degree four. It illustrates the order on a linear problem. For smooth gravity-only motion the fourth-order method accumulates errors proportional to $`h^4`$ over a fixed interval. Halving $`h`$ should eventually reduce the error by a factor of 16, before roundoff dominates. The [orbit experiment](#reading-an-orbit) checks the nonlinear case. Ascent controls, stage events and force sampling introduce their own errors.

</details>

### Forecasting the ground track

The dashed line comes from a copy of the vehicle state. The forecast holds current throttle demand and steering offsets fixed, steps by **0.25 s** and normally records a point every **5 s** for up to **540 s**. Automatic guidance and staging still run on the copy. The forecast stops early on impact or when an armed route gains altitude and clearance for transfer.

At time $`t`$ since liftoff, the subpoint is the point directly below the vehicle. Convert the inertial position to latitude and subtract Earth's rotation to obtain east-positive longitude.

```math
\begin{aligned}
\phi(t)&=\arcsin(z/r) \\[2pt]
\alpha&=\mathrm{atan2}(y,x) \\[2pt]
\theta(t)&=\theta_0+\omega t \\[2pt]
\lambda(t)&=\mathrm{wrap}_{\pm\pi}(\alpha-\theta(t)).
\end{aligned}
```

All angles in this expression are in radians. The code returns degrees. The unarmed pad forecast gives approximately **28.7330° N, 80.4617° W** at 100 s. The first live sample at or after 100 s is about **28.7324° N, 80.4624° W**. Small differences are expected from the different time steps and sampling instants.

[RK4 and clock integration](src/flight/spacetime.ts) · [`predict` and `subpoint`](src/flight/prediction.ts)

## Reading an orbit

**GNC → ORB** asks what would happen if the current body alone continued to curve spacetime and the engine shut down now. The resulting instantaneous orbit is the **osculating orbit**. A bound solution reports periapsis, apoapsis and radial period. An escaping solution has no finite apoapsis or period.

| Unarmed flight after automatic engine cutoff | Measured value |
| --- | ---: |
| Mission time at coast | 439.01 s |
| Periapsis and apoapsis above the reference sphere | 195.09 and 215.19 km |
| Eccentricity | 0.001529 |
| Inclination to the equatorial plane | 49.568° |
| Radial period | 5,307.23 s |
| Azimuth gained beyond one turn | $`1.27124\times10^{-8}`$ rad |

The integrator and the orbit display solve the same physical problem by different routes. Integrate the live state for one radial period with successively smaller steps. Compare the result to the original position rotated by the predicted advance about the angular momentum axis.

![The height above Earth varies between about 195 and 215 km. At 40, 80, 160 and 320 steps per radial period the position error falls from 1090 m to 52.06 m, 2.75 m and 0.156 m.](docs/maths/orbit.svg)

At 640 and 1,280 steps the errors are about 9.26 mm and 0.564 mm. Their ratio of 16.4 agrees with the predicted convergence. The physical advance alone displaces the endpoint by about **8.35 cm** at this radius. Comparing to a perfectly closed ellipse would hide the numerical convergence.

<details>
<summary><strong>Recover the orbital elements from one state vector</strong></summary>

Take $`H=\lVert\mathbf x\times\mathbf w\rVert`$ and $`p_0=H^2/\mu`$. The inclination is the angle from the positive $`Z`$ axis to the angular momentum vector. For trial $`P`$ the radial and radial-velocity equations yield

<div align="center">

$`\displaystyle
\begin{aligned}
X&=e\cos\chi=P/r-1 \\[2pt]
F_P&=1-4m/P-2m/r \\[2pt]
Y&=e\sin\chi=\frac{P w_r}{H\sqrt{F_P}} .
\end{aligned}`$

</div>

Use $`e^2=X^2+Y^2`$ in the expression for $`H^2`$ from the [radial cubic](#turning-points-and-the-shape-of-a-flyby). The resulting scalar equation is

<div align="center">

$`\displaystyle
\begin{aligned}
J&=3+X^2+Y^2\\[2pt]
f(P)&=P^2/p_0-P+mJ=0.
\end{aligned}`$

</div>

Starting at $`p_0`$, the code applies Newton updates $`P\gets P-f/f'`$. The required derivatives are

<div align="center">

$`\displaystyle
\begin{aligned}
X'&=1/r \\[2pt]
(Y^2)'&=Y^2\left(\frac2P-\frac{4m}{P^2F_P}\right) \\[2pt]
J'&=2X/r+(Y^2)' \\[2pt]
f'&=2P/p_0-1+mJ' .
\end{aligned}`$

</div>

The fitted state must satisfy the residual tolerance and the exterior-orbit conditions. A radial trajectory with $`H=0`$ has no orbital plane. For a valid orbit, $`\chi=\mathrm{atan2}(Y,X)`$. The two radii are $`P/(1+e)`$ and, when $`e \lt 1`$, $`P/(1-e)`$. Subtract the body's reference radius for the displayed heights.

</details>

<details>
<summary><strong>Derive precession and recover the familiar weak-field period</strong></summary>

For one radial oscillation $`\chi`$ advances by $`2\pi`$. Use $`J=d\phi/d\chi`$ from the geodesic. Integrate the coordinate time and azimuth separately.

<div align="center">

$`\displaystyle
\begin{aligned}
T_r&=2\int_0^\pi\frac{E r^2 J}{FH}\,d\chi \\[2pt]
\Delta\phi&=\int_0^{2\pi}J\,d\chi-2\pi .
\end{aligned}`$

</div>

The display uses 96 Simpson panels for the half-period. For $`m/P\ll1`$, expand the inverse square root.

<div align="center">

$`\displaystyle
\begin{aligned}
J&\simeq 1+(3+e\cos\chi)m/P \\[2pt]
\Delta\phi&\simeq6\pi m/P .
\end{aligned}`$

</div>

The cosine averages to zero. The leading term gives the observed advance in Earth orbit. In the Newtonian limit put $`a=P/(1-e^2)`$. An ellipse with semiaxes $`a`$ and $`a\sqrt{1-e^2}`$ has area $`\pi a^2\sqrt{1-e^2}`$. The swept area rate is $`H/2`$ with $`H^2\simeq\mu P`$. Dividing gives $`T\simeq2\pi\sqrt{a^3/\mu}`$.

For a circular orbit the local speed follows from the [circular geodesic](#light-around-a-black-hole) and the static observer's clock.

<div align="center">

$`\displaystyle
v_{\rm circ}=\frac{r\Omega_{\rm disk}}{\alpha}=\sqrt{\frac{\mu}{r-2m}}.`$

</div>

At 200 km above the reference Earth this gives 7.7885 km/s. The automatic upper stage uses this local-speed threshold. A nonzero radial speed at cutoff leaves a small eccentricity.

</details>

[Invariant recovery, plotting and period](src/flight/geodesic.ts) · [State integration](src/flight/spacetime.ts) · [Orbit display](src/render/avionics.ts)

## Routes and clearance

### A body and a fix are different points

The star map reports the distance to an object's **center**. The flight plan measures distance to a **fix** chosen beside the body. At the pad the Moon is about 386,202 km from the pilot and the lunar fix is about 386,258 km away. The fix itself is **6600 km from the lunar center**. On **RTE** this nominal fix supplies a repeatable distance estimate. For a body with a modeled mass, the planner turns its offset into an orbit. **NAV** then measures the remaining distance to the entry state.

For a center $`\mathbf c`$, planned departure point $`\mathbf p`$ and reference up direction $`\hat{\mathbf U}`$, the standard route constructs a perpendicular plane. Here $`\mathrm{unit}(\mathbf z)=\mathbf z/\lVert\mathbf z\rVert`$ for a nonzero vector.

```math
\begin{aligned}
\hat{\mathbf d}&=\mathrm{unit}(\mathbf c-\mathbf p) \\[2pt]
\hat{\mathbf s}&=\mathrm{unit}(\hat{\mathbf d}\times\hat{\mathbf U}) \\[2pt]
\hat{\mathbf l}&=\hat{\mathbf s}\times\hat{\mathbf d}
\end{aligned}
```

With side and lift weights $`a,b`$ and desired offset $`D`$, the fix is $`\mathbf c+D\,\mathrm{unit}(a\hat{\mathbf s}+b\hat{\mathbf l})`$. The weights choose the side of the body to pass. The normalization sets the offset length. For a newly selected catalog destination, the direct-course logic uses a lateral offset of up to five modeled radii, capped at 37% of the distance at selection.

<details>
<summary><strong>Check the Moon distances with the Pythagorean theorem</strong></summary>

For the first leg, the reference departure point is exactly the pad. The lateral displacement is perpendicular to the center direction, so if $`d`$ is the distance to the Moon's center and $`L`$ is the distance to the fix,

<div align="center">

$`\displaystyle
\begin{aligned}
L^2 &= d^2+D^2 \\[2pt]
L-d &= \frac{D^2}{L+d}.
\end{aligned}`$

</div>

At $`d=386201.75`$ km and $`D=6600`$ km, the extra distance is only **56.39 km**. The rationalized expression on the second line also avoids subtracting two nearly equal lengths. After the ship moves, its current sightline need not be perpendicular to the original offset.

</details>

### Earth in the way

An armed drive normally becomes available at **100 km above the pad**. There is a second geometric test. The entire straight segment from the ship to the computed entry point has to clear a sphere of radius $`R_E+60`$ km. A high vehicle can still have a blocked course.

![As the ship orbits, the minimum height along the Jupiter course rises from 650 km below Earth's surface to just above the 60 km safety buffer.](docs/maths/clearance.svg)

Let $`\mathbf p`$ be the geocentric ship position and $`\mathbf d=\mathbf x_{\rm entry}-\mathbf p`$. The closest point to Earth's center on the finite segment has parameter $`u_*`$.

```math
\begin{aligned}
u_*&=\mathrm{clamp}\left(-\frac{\mathbf p\cdot\mathbf d}{\mathbf d\cdot\mathbf d},0,1\right) \\[2pt]
h_{\min}&=\lVert\mathbf p+u_*\mathbf d\rVert-R_E .
\end{aligned}
```

For a direct Jupiter departure, [DRV shows OCCULTED](docs/guide/occulted.jpg) even with the vehicle safely in orbit. At the start of the wait the line passes about 650 km beneath the surface. After 329 mission seconds it is **59.72 km**. At 330 s it reaches **61.01 km** and the drive can start aligning. At the 120× waiting rate these 330 s take **2.75 flight seconds**.

On departure from another gravitating body the same segment test allows a 4% radial margin. When the local body blocks the route, the ship waits in free fall for an opening. Guidance checks the line again at each alignment step. If the local body moves across the line of sight during the turn, the drive stays armed, charge resets and alignment resumes when the path opens. This local test cannot guarantee clearance from intervening third bodies along an entire curved transfer.

#### How fast can the orbit advance while waiting?

Let $`H`$ be the magnitude of specific angular momentum, $`r_p`$ the periapsis radius and $`s`$ pilot time. A local free-fall orbit has $`d\phi/d\tau=H/r^2`$. Since $`d\tau/dt\le1`$ and $`r\ge r_p`$, the coordinate angular rate obeys

```math
\begin{aligned}
\frac{d\phi}{dt}&=\frac{H}{r^2}\frac{d\tau}{dt}\le\frac{H}{r_p^2}\\[2pt]
\frac{d\phi}{ds}&\le\frac{H}{r_p^2}\frac{dt}{ds}.
\end{aligned}
```

Outside Earth's parking sequence we choose a waiting rate of $`r_p^2/(6H)`$ mission seconds per pilot second when lengths are in kilometers and time in seconds. This targets at most one sixth of a radian per pilot second after the transition. The rate is limited to the range 1× through $`10^6`$× and reached over 1.35 pilot seconds using the [same quintic](#smooth-automatic-time-scaling) as the flyby clock. Clearing the obstruction or canceling the departure starts the return to 1× from the current rate.

For the standard lunar orbit, pressing **GO** twice three quarters of the way through the first radial period sets up a useful check. The Saturn track is clear on the first command, closes during alignment, then reopens about 5.6 pilot seconds after the wait begins. Energy and angular momentum stay constant during the wait.

<details>
<summary><strong>Minimize the distance on the segment and explain the clamp</strong></summary>

Minimize the squared distance instead of the distance. The square root is increasing for nonnegative arguments, so this has the same minimizer.

<div align="center">

$`\displaystyle
\begin{aligned}
F(u)&=\lVert\mathbf p+u\mathbf d\rVert^2 \\[2pt]
&=p^2+2u\,\mathbf p\cdot\mathbf d+u^2d^2 \\[2pt]
F'(u)&=2(\mathbf p\cdot\mathbf d+u\,d^2).
\end{aligned}`$

</div>

For distinct endpoints $`F''=2\lVert\mathbf d\rVert^2 \gt 0`$. Setting $`F'=0`$ gives the closest point on the infinite line. If it lies behind the ship or beyond the destination, the nearest endpoint wins. Clamping to $`[0,1]`$ handles both cases. The code guards the denominator near zero and compares squared distances directly.

</details>

[Standard fixes](src/flight/universe.ts) · [`selectBody`, `earthObstructs` and `engage`](src/flight/mission.ts) · [Fly the Jupiter exercise](GUIDES.md#star-map)

### Handoff between a track and an encounter

**Try two arrivals at the Moon.** Use **TGT → FLYBY**, then repeat from the pad with **TGT → ORBIT**. Both paths reach the same default periapsis radius, 6,600 km. The flyby enters at 1.616 km/s and leaves again. The bound solution enters at 0.498 km/s at its farthest point. At that instant the radial speed vanishes, yet the transverse speed carries the spacecraft around the Moon.

![The lunar B-plane offset and open trajectory beside the ellipse entered tangentially at apoapsis.](docs/maths/arrival.svg)

A trajectory joins **states**. A position match alone permits a velocity jump, which would require an impulse. The [ESA GODOT trajectory guide](https://godot.io.esa.int/docs/guides/cosmos/trajectory.html) describes propagation arcs, maneuver models and matching points. [JPL's lunar trajectory design methods](https://descanso.jpl.nasa.gov/monograph/series12/LunarTraj--03Chapter2Methodology.pdf#page=32) show how corrections can reduce a velocity discontinuity at an interior point. Here the planner solves a smaller boundary-value problem. It constructs the receiving orbit first, then uses its entry state as the terminal constraint for the drive.

For the switch at $`t_b`$, use a common nonrotating basis, a common origin after translation and the mission coordinate time $`t`$. A superscript $`-`$ denotes the end of the transfer and $`+`$ the start of free fall.

```math
\begin{aligned}
\mathbf x(t_b^-)&=\mathbf x(t_b^+) \\[2pt]
\frac{d\mathbf x}{dt}(t_b^-)&=\frac{d\mathbf x}{dt}(t_b^+) \\[2pt]
\tau(t_b^-)&=\tau(t_b^+).
\end{aligned}
```

These conditions give a continuously differentiable position curve, often called $`C^1`$ continuity. The metric and residual local motion also approach their receiving values, so the ship clock keeps its rate. The 1 g planner can change its thrust direction at turnover and cut thrust at entry. That allows a finite jump in acceleration.

#### Flyby targeting

The [JPL B-plane](https://cneos.jpl.nasa.gov/glossary/b_plane.html) is perpendicular to the incoming asymptote. Let $`\hat{\mathbf S}`$ point from departure toward the target center. Let $`\mathbf o`$ be the nominal offset of the fix from that center. The **−** and **+** controls adjust $`k`$ from 1 to 3 in steps of 0.25. They scale a radius measured from the center. **PE** reports height above the surface.

```math
\begin{aligned}
r_p&=k\lVert\mathbf o\rVert \\[2pt]
\hat{\mathbf B}&=\mathrm{unit}\bigl(\mathbf o-\hat{\mathbf S}(\mathbf o\cdot\hat{\mathbf S})\bigr) \\[2pt]
B&=H/\sqrt K,\qquad v_\infty=\sqrt K/E .
\end{aligned}
```

Here $`H`$ is specific angular momentum, $`E`$ is the conserved dimensionless energy and $`K=c^2(E^2-1)`$. The incoming **asymptote** characterizes the receiving flyby. The powered approach only has to meet the state on that flyby at a finite radius. The nominal fix sets a side and a scale. The B-vector length, the entry radius and the periapsis radius are three different measurements.

<details>
<summary><strong>Derive the impact parameter, turning angle and orientation</strong></summary>

Far from the mass, $`\lVert d\mathbf x/d\tau\rVert\to\sqrt K`$ and $`dt/d\tau\to E`$. The perpendicular lever arm of the limiting line is $`B`$, so $`H=B\sqrt K`$. The angular momentum points along $`\hat{\mathbf B}\times\hat{\mathbf S}`$. At infinity $`1+e\cos\chi=0`$. Use the relativistic azimuth integral from the [radial solution](#turning-points-and-the-shape-of-a-flyby).

<div align="center">

$`\displaystyle
\begin{aligned}
\chi_\infty&=\arccos(-1/e) \\[2pt]
U(\chi)&=1-(6+2e\cos\chi)m/P \\[2pt]
\Phi&=\int_0^{\chi_\infty}\frac{d\chi}{\sqrt{U(\chi)}} \\[2pt]
\delta&=2\Phi-\pi .
\end{aligned}`$

</div>

The radial direction at the incoming limit is $`-\hat{\mathbf S}`$ and the positive tangent is $`\hat{\mathbf B}`$. Rotate that pair forward through $`\Phi`$ to fix the periapsis basis.

<div align="center">

$`\displaystyle
\begin{aligned}
\hat{\mathbf R}_p&=-\hat{\mathbf S}\cos\Phi+\hat{\mathbf B}\sin\Phi \\[2pt]
\hat{\mathbf T}_p&=\hat{\mathbf S}\sin\Phi+\hat{\mathbf B}\cos\Phi .
\end{aligned}`$

</div>

When $`m/P`$ is small, $`\delta\to2\arcsin(1/e)`$ and $`B/r_p\to\sqrt{(e+1)/(e-1)}`$. For the lunar pass this predicts **30.515°** and **8,641.4 km**. For Sagittarius A* the full integral gives **119.326°**. The deflection describes the asymptotes, which extend beyond the displayed segment. The model freezes the body's position, so there is no gain in heliocentric energy from a moving planet. [NASA's gravity-assist explanation](https://science.nasa.gov/learn/basics-of-space-flight/primer/) describes that additional effect.

</details>

#### Orbit insertion

A spacecraft arriving on an unpowered positive-energy orbit will escape. [NASA's encounter guide](https://science.nasa.gov/learn/basics-of-space-flight/chapter16-1/) explains why an orbiter must shed energy. The simulator allows the ideal drive to do that work **before** it disengages. Selecting **ORBIT** chooses a different boundary condition from the beginning. A pilot cannot convert a flyby into a bound orbit by relabeling the state at entry.

We choose $`e=1/3`$, so $`P=r_p(1+e)`$ and $`r_a=P/(1-e)=2r_p`$. At entry the radius points along $`\hat{\mathbf B}`$ and the tangent along $`\hat{\mathbf S}`$. The radial derivative is zero, the transverse proper derivative is $`H/r_a`$ and the coordinate derivative is $`(d\tau/dt)\mathbf w`$. The resulting $`K`$ is negative. For the Moon this gives a radial period of **24 h 33 min 11 s** and a periapsis speed of **0.995 km/s**.

<details>
<summary><strong>Continue through the next apoapsis without resetting the orbit</strong></summary>

One radial cycle goes from $`\chi=-\pi`$ to $`+\pi`$. Its duration $`D`$ is the integral of $`dt/d\chi`$. Take $`U(\chi)=1-(6+2e\cos\chi)m/P`$. The accumulated azimuth exceeds one full turn by

<div align="center">

$`\displaystyle
\Delta\omega=\int_{-\pi}^{\pi}\frac{d\chi}{\sqrt{U(\chi)}}-2\pi .`$

</div>

Expand $`(1-x)^{-1/2}=1+x/2+O(x^2)`$. The cosine term integrates to zero over a full period. The leading advance is $`6\pi m/P`$. The full integral gives about **64.78°** per radial cycle at the default Sagittarius A* orbit. At 1.25 times the default periapsis radius the result is **49.01°**. The [trajectory tests](tests/trajectory.test.mjs) also integrate the equations of motion independently and measure the angle between successive apoapsis vectors.

For $`N=\lfloor t/D\rfloor`$, look up the state at $`t-ND`$, rotate it through $`N\Delta\omega`$ and add $`N`$ full cycles of clock delay. This keeps the path and clocks continuous across the table boundary. **GO** releases the spacecraft to ordinary free propagation with that same position and momentum. A subsequent **GO** starts the next transfer when the path is clear.

</details>

For the four standard flybys, compare the entry and periapsis speeds in km/s with the full pass duration in coordinate seconds.

| Body | Entry → PE | Time |
| --- | ---: | ---: |
| Moon | 1.616 → 1.888 | 21,227 |
| Saturn | 19.574 → 22.876 | 92,388 |
| Ross 248 | 305.414 → 356.937 | 11,060 |
| Sgr A* | 78,518 → 114,918 | 7,260 |

The standard plan chooses 1 g for the third transfer and warp for the other five. **DRV** overrides one leg. Both drives require clearance and alignment. Aim within $`5^\circ`$ to increase the charge at 0.55 per pilot second. Outside the cone the charge falls at 0.35 per pilot second. A steady lock from empty takes about 1.82 s. Manual deviation beyond $`38^\circ`$ commands a cutoff. Warp takes a finite interval to release.

[Endpoint constraints](src/flight/trajectory.ts) · [Geodesic table](src/flight/geodesic.ts) · [Arrival controls](GUIDES.md#flyby-or-orbit)


## Alcubierre warp

On the Saturn transfer, open **DRV** and **REL → LIGHT** together. In the image below the shift is about **855 c**, the bridge has zero velocity relative to the local normal observer and the forward null point sits **211.7 m** ahead. Both clocks advance at equal rates in this central part of the leg. They can differ during local departure and arrival.

![Warp flight toward Saturn. The left graph shows the bubble and forward null point. The center reports speed, expansion and wall energy. The right screen follows the track to Saturn.](docs/guide/warp.jpg)

The game prescribes a moving geometry based on [Alcubierre's 1994 metric](https://arxiv.org/abs/gr-qc/0009013). With bubble center $`\mathbf X(t)`$, coordinate velocity $`\mathbf V=d\mathbf X/dt`$ and radius from the center $`\rho=\lVert\mathbf x-\mathbf X\rVert`$,

```math
ds^2=-c^2dt^2+\lVert d\mathbf x-\mathbf V f(\rho)\,dt\rVert^2 .
```

The lapse is one and each spatial slice is flat. The normal observers move with coordinate velocity $`\mathbf V f`$. During central cruise the bridge follows $`\mathbf x=\mathbf X(t)`$ where $`f(0)=1`$. Substitute $`d\mathbf x=\mathbf Vdt`$ and the spatial term vanishes. This gives $`ds^2=-c^2dt^2`$ and $`d\tau=dt`$ even when $`V \gt c`$. The Lorentz factor always uses the local velocity relative to those observers.

At the edges the simulator adds a local velocity and interpolates the endpoint field. Its optical model composes the frozen-field ray mapping with a local Lorentz boost. The sky shader reverses the order to sample a source for each pixel. This approximation omits the full time-dependent propagation of light through the changing geometry.

**Physical limitation.** The game specifies $`\mathbf X(t)`$ and the shape of the wall. The equations imply a negative energy density in parts of that wall. The simulation displays the required density. It supplies no matter source, construction mechanism or causal control of the front from the bridge. This is a fictional drive with a calculable geometry. See [Alcubierre and Lobo on warp-drive constraints](https://arxiv.org/abs/2103.05610).

### The shape, expansion and wall energy

The bubble radius parameter is $`R=0.25`$ km and the inverse wall thickness is $`\sigma=22/R=88`$ km⁻¹. With $`A=\cosh(\sigma R)`$, the shape is

```math
f(\rho)=\frac{A^2}{A^2+\sinh^2(\sigma\rho)}.
```

Take the positive $`x`$ axis along the motion. The expansion of the normal observers is $`\Theta=V f'(\rho)x/\rho`$ with $`x`$ measured from the center. The leading wall contracts, the trailing wall expands and the center is locally at rest. **FRONT EXPANSION** samples $`V f'(R)`$. **WALL ENERGY** samples the density at the equator of the wall, where the transverse gradient is strongest at that radius.

<details>
<summary><strong>Recover the normalized shape and its derivative</strong></summary>

Alcubierre's normalized profile uses a difference of hyperbolic tangents. For $`a=\sigma R`$ and $`z=\sigma\rho`$,

<div align="center">

$`\displaystyle
f=\frac{\tanh(z+a)-\tanh(z-a)}{2\tanh a}.`$

</div>

Use the identity for the difference of hyperbolic tangents. Its numerator is $`\sinh(2a)`$. Its denominator is the product $`\cosh(z+a)\cosh(z-a)`$, which equals $`\cosh^2 a+\sinh^2 z`$. After division by $`2\tanh a`$ the numerator reduces to $`\cosh^2a`$. Differentiate the rational form to get

<div align="center">

$`\displaystyle
f'=-2\sigma\sinh z\cosh z\left(\frac f A\right)^2 .`$

</div>

Inside a very fast bubble $`f`$ can round to 1. For a ray near the center the code evaluates $`1-f`$ as $`g/(1+g)`$ with $`g=(\sinh z/A)^2`$. The expansion has units of s⁻¹ when speed is in km/s and $`f'`$ is per km.

</details>

<details>
<summary><strong>Use the gravitational constraint to derive the negative energy density</strong></summary>

Use coordinates $`x^0=ct`$. The spatial metric is Euclidean and the shift vector is $`(-Vf/c,0,0)`$. With $`f_i=\partial_i f`$, the extrinsic curvature in one common sign convention is the symmetric shift gradient.

<div align="center">

$`\displaystyle
K_{ij}=-\frac{V}{2c}
\begin{pmatrix}
2f_x&f_y&f_z\\[2pt]
f_y&0&0\\[2pt]
f_z&0&0
\end{pmatrix}.`$

</div>

The scalar curvature of the spatial slice is zero. The Hamiltonian constraint for the energy density $`\epsilon`$ measured by the normal observers then gives

<div align="center">

$`\displaystyle
\begin{aligned}
\frac{16\pi G}{c^4}\epsilon
&=(\mathrm{tr}\,K)^2-K_{ij}K^{ij} \\[2pt]
&=-\frac{V^2}{2c^2}(f_y^2+f_z^2).
\end{aligned}`$

</div>

At $`x=0`$, $`\rho=R`$, the transverse gradient squared is $`[f'(R)]^2`$. Thus

<div align="center">

$`\displaystyle
\epsilon_{\rm eq}=-\frac{c^2}{32\pi G}\,[V f'(R)]^2 .`$

</div>

Use $`c=299{,}792{,}458`$ m/s and $`G=6.67430\times10^{-11}`$ m³ kg⁻¹ s⁻² here. $`V f'`$ is already in s⁻¹. The result is in J/m³. It is a **local density**. Doubling the prescribed shift quadruples its magnitude. Integrating only this sample would give no meaningful total engine energy.

</details>

## Light in the bubble

For steady forward motion use the comoving axial coordinate $`\xi=x-X(t)`$. Light has $`ds^2=0`$. Along the axis, solving for its two possible velocities relative to the center gives

```math
\frac{d\xi}{dt}=\pm c-V(1-f).
```

When $`V \gt c`$ even the forward sign reaches zero somewhere in the wall. A forward signal from the center cannot overtake this point in a steady superluminal bubble. The drive page marks its instantaneous location in amber. At $`V\le c`$ there is no finite root.

![The shape falls from one to zero in the bubble wall. At a shift of four c the speed of an outgoing light ray relative to the ship vanishes 243.76 meters ahead.](docs/maths/bubble.svg)

<details>
<summary><strong>Solve for the forward null point without subtracting nearly equal numbers</strong></summary>

Let $`\beta_w=V/c`$. For a forward ray, $`1-f=1/\beta_w`$. Substituting the shape and clearing the denominator gives

<div align="center">

$`\displaystyle
(\beta_w-1)\sinh^2(\sigma\rho)=A^2 .`$

</div>

Take the positive root for the forward direction.

<div align="center">

$`\displaystyle
\rho_+=\frac1\sigma\,\mathrm{asinh}
\left(\frac{A}{\sqrt{\beta_w-1}}\right).`$

</div>

At four times light speed this gives $`0.24376`$ km. The location changes during acceleration. It is an instantaneous zero of an axial ray velocity. Finding a global event horizon would require the entire future history of the bubble.

</details>

The window uses a ray table computed in the instantaneous **steady** geometry. At twice light speed, directions farther than $`120^\circ`$ from forward in the external sky cannot send light to the bridge in that geometry. A ray exactly perpendicular to the drive axis remains transverse and unshifted. Compare [Clark, Hiscock and Larson's bridge-view calculation](https://arxiv.org/abs/gr-qc/9907019).

![A two-c shift maps directions at the bridge to a restricted band of outside sky. The received frequency ratio ranges from three at the front to zero at the rear.](docs/maths/warp-sky.svg)

<details>
<summary><strong>Derive the backward ray equations and the receiver frequency</strong></summary>

Because the bubble is axisymmetric for fixed velocity, a ray and the axis define a plane. Use dimensionless comoving lengths $`x,y`$ in units of $`1/\sigma`$, time $`s=\sigma ct`$ and $`B=\beta_w(1-f)`$. The metric becomes proportional to $`-ds^2+(dx+B\,ds)^2+dy^2`$, where $`s`$ here is the dimensionless time coordinate. The future null branch of the inverse metric gives the Hamiltonian

<div align="center">

$`\displaystyle
\mathcal H=\lVert\mathbf p\rVert-Bp_x .`$

</div>

Write $`\mathbf n=-\mathbf p/\lVert\mathbf p\rVert`$ for the direction back to the source. Hamilton's equations in future time give $`d\mathbf x/ds=-\mathbf n-B\hat{\mathbf x}`$ and $`d\mathbf p/ds=p_x\nabla B`$. For backward tracing use the increasing parameter $`d\zeta=-(1+B)\,ds`$. This keeps spatial steps bounded even at huge shifts.

<div align="center">

$`\displaystyle
\begin{aligned}
dx/d\zeta&=(n_x+B)/(1+B)\\[2pt]
dy/d\zeta&=n_y/(1+B).
\end{aligned}`$

</div>

Let $`q=\mathrm{atanh}\,n_y`$ for this ray calculation only. Then $`n_x=\pm1/\cosh q`$, $`n_y=\tanh q`$. Differentiating the normalized momentum projects the force perpendicular to $`\mathbf n`$. With $`r=\sqrt{x^2+y^2}`$ the result is

<div align="center">

$`\displaystyle
\frac{dq}{d\zeta}=\frac{B'(r)(n_yx-n_xy)}{r(1+B)}.`$

</div>

For a frozen bubble $`\mathcal H`$ is conserved. At the bridge $`B=0`$, so $`\mathcal H`$ is proportional to the received frequency. Far outside the wall $`B=\beta_w`$. The frequency ratio from a source at rest in the exterior becomes

<div align="center">

$`\displaystyle
D_w=1+\beta_w n_{x,\rm out}.`$

</div>

Positive received frequency requires $`n_{x,\rm out} \gt -1/\beta_w`$. At $`\beta_w=2`$, the limiting angle is $`\arccos(-1/2)=120^\circ`$. The rear axial ray is a special case. It ceases to connect to an exterior source at and above light speed.

</details>

The [null-ray solver](src/flight/warpLight.ts) tabulates 385 angular samples at 229 speeds uniformly spaced in $`\ln(1+\beta_w)`$. Each entry stores a source angle, a log frequency ratio and an inverse projection angle in three 16-bit channels. The inverse uses a rescaled inverse hyperbolic sine to retain resolution where visible sources crowd near the side. The [shader](src/render/shaders/observer.glsl) interpolates the entries for diffuse sky and for individual stars. The star tracker and the glow around a body share the same inverse map. Frequencies, exposure and table resolution are finite. This frozen approximation omits the evolution of the wall during a photon's transit.

## The warp flight plan

On the Saturn leg, **TRACK** shows the magnitude of the local velocity plus the shift, combined as vectors. **DRV** separates **SHIFT** from **LOCAL DRIFT**. Watch those values in the last second. The field dies away while the spacecraft moves into free fall at **19.574 km/s**. This composite readout separates into a local speed and a shift on **DRV**. For the actual position derivative the planner combines the shift with the coordinate derivative $`\mathbf w\,d\tau/dt`$. The two definitions agree in flat space. The switch to **FLYBY** preserves both the local speed and the coordinate velocity.

![Actual integration samples around the Saturn handoff. The gold warp shift decays and the blue local motion rises. Their vector sum reaches the green geodesic speed.](docs/maths/handoff.svg)

### Match the two moving endpoints

Let $`\mathbf x_j,\mathbf v_j,\mathbf a_j`$ be the position, coordinate velocity and coordinate acceleration from each endpoint's local solution. Use $`j=0`$ for departure and $`j=1`$ for arrival. Each endpoint has a short window of duration $`d`$, normally 1.6 s. A signed time $`s`$ points forward from departure or backward from arrival. Set $`u=\min(1,|s|/d)`$ and define

```math
\begin{aligned}
F(u)&=(1-u)^3(1+3u+6u^2) \\[2pt]
G(u)&=(1-u)^3(1+3u) \\[2pt]
\mathbf J'_j(s)&=\mathbf v_j F(u)+s\mathbf a_j G(u).
\end{aligned}
```

At $`s=0`$ the local contribution has the required velocity and acceleration. At $`|s|=d`$ it has faded to zero. Integrate from zero to obtain the displacement $`\mathbf J_j(s)`$. Plan the translation between $`\mathbf x_0+\mathbf J_0(d)`$ and $`\mathbf x_1+\mathbf J_1(-d)`$. Denote this corrected length by $`L`$ and its direction by $`\hat{\mathbf n}`$.

<details>
<summary><strong>Integrate the local motion and verify the joins</strong></summary>

With $`s`$ clipped to $`[-d,d]`$, the primitive is

<div align="center">

$`\displaystyle
\begin{aligned}
A&=1-2.5u^3+3u^4-u^5 \\[2pt]
B&=0.5-1.5u^2+1.6u^3-0.5u^4 \\[2pt]
\mathbf J_j&=s\mathbf v_j A+s^2\mathbf a_j B .
\end{aligned}`$

</div>

Differentiate on either side of zero using $`s\,du/ds=u`$. This gives $`\mathbf J'_j`$ above. If $`l`$ is the distance translated by the shift, the two equivalent interior representations of the ship position are

<div align="center">

$`\displaystyle
\begin{aligned}
\mathbf x_{\rm early}&=\mathbf x_0+\mathbf J_0(t)+l\hat{\mathbf n} \\[2pt]
\mathbf x_{\rm late}&=\mathbf x_1+\mathbf J_1(t-T) \\[2pt]
&\quad -(L-l)\hat{\mathbf n}.
\end{aligned}`$

</div>

The two expressions agree where the primitives are constant by definition of the corrected axis. We use the closer endpoint for numerical accuracy. If the shift speed and its derivative vanish at the edges, the total position, velocity and coordinate acceleration match the free-fall limits there. The window is capped at 15% of the leg and at $`D/[6(\lVert\mathbf v_0\rVert+\lVert\mathbf v_1\rVert)]`$ for endpoint separation $`D`$, with a 1 km/s floor on the denominator.

For a static exterior, $`\lambda=d\tau/dt=\alpha^2/E`$ and $`\mathbf v=\lambda\mathbf w`$. Differentiating that product gives

<div align="center">

$`\displaystyle
\mathbf a=\lambda^2\frac{d\mathbf w}{d\tau}+
\frac{2\mu(\mathbf v\cdot\hat{\mathbf r})}{r^2c^2\alpha^2}\mathbf v .`$

</div>

The first term uses the [Schwarzschild geodesic acceleration](#free-fall-and-commanded-thrust). Positions stay body-relative while the field is active. In the overlap the game scales $`\mu`$ by $`F`$ and converts the residual coordinate derivative into the local static frame before computing the clock rate. It accumulates those rates by trapezoidal integration. This is an interpolation between two models. It does not solve Einstein's field equations for a moving bubble in a curved exterior.

</details>

### Resolve both the long cruise and the last kilometer

A linear distance axis gives little time to see a planet arrive. A purely logarithmic axis can crowd almost the entire crossing into a brief peak. The planner uses a linear fraction $`w=0.54`$ and a logarithmic fraction $`1-w`$. The positive scales $`A,B`$ set the resolution near each endpoint. At full throttle $`u=t/T`$ for the scheduled duration $`T`$.

```math
\begin{aligned}
H&=\ln(1+L/A) \\[2pt]
&\quad +\ln(1+L/B) \\[2pt]
g(l)&=\ln(1+l/A) \\[2pt]
&\quad +\ln\frac{L+B}{L-l+B} \\[2pt]
Y(l)&=w\frac lL+(1-w)\frac{g(l)}{H} \\[2pt]
Y(l(t))&=35u^4-84u^5 \\[2pt]
&\quad +70u^6-20u^7 .
\end{aligned}
```

![Distance and shift speed between the Moon and Saturn. A broad cruise peaks at 854.81 c near eleven seconds.](docs/maths/transfer.svg)

The standard Saturn run has $`L=1{,}561{,}881{,}287`$ km, $`A=1413.27`$ km, $`B=1355.89`$ km and $`H=27.872444`$. The peak shift occurs about 11 seconds into the 22 s transfer. The scale lengths are capped by the route values, the corrected length and the endpoint rules $`1200+6T\lVert\mathbf v_0\rVert`$ and $`64+3T\lVert\mathbf v_1\rVert`$ in kilometers. These are game design parameters.

<details>
<summary><strong>Derive the speed bound and invert the distance law</strong></summary>

Choose $`p'(u)=C_0 u^3(1-u)^3`$. Integration on $`[0,1]`$ gives $`C_0/140`$, so normalization fixes $`C_0=140`$. Integrating once more from 0 to $`u`$ yields the polynomial above. Its first three derivatives vanish at each endpoint. Differentiating $`Y(l(t))=p(u)`$ gives

<div align="center">

$`\displaystyle
\begin{aligned}
g'(l)&=\frac{L+A+B}{(l+A)(L-l+B)} \\[2pt]
Y'(l)&=\frac wL+\frac{1-w}{H}g'(l) \\[2pt]
V&=\frac{140u^3(1-u)^3}{T Y'(l)} .
\end{aligned}`$

</div>

Since $`u(1-u)\le1/4`$ and $`Y'\ge w/L`$, the speed satisfies $`0\le V\le 2.1875L/(wT)`$. The derivative is positive, so exactly one distance corresponds to each progress value. Let $`q=g(l)/H`$ and $`\Delta=\exp(Hq)-1`$. Solving for $`l`$ gives

<div align="center">

$`\displaystyle
l(q)=\frac{A(L+B)\Delta}{L+A+B+A\Delta}.`$

</div>

Use a bracketed Newton iteration for $`(1-w)q+w\,l(q)/L-p(u)=0`$, with bisection for any unsafe step. The code evaluates $`\Delta`$ with `expm1`. For the remaining distance it exchanges $`A,B`$ and uses the reflected time. Near arrival this avoids subtracting a distance of a few millimeters from millions of light-years.

</details>

<details>
<summary><strong>Slow the angular sweep during a tangential capture</strong></summary>

An orbit entry is nearly perpendicular to the radius. Even when distance changes smoothly, the target can move rapidly across the window. For a straight approach tangent to an apoapsis circle of radius $`r_a`$, the angle still to turn at distance $`d`$ from the tangent point is $`\arctan(d/r_a)`$. Its derivative with respect to distance is $`r_a/(r_a^2+d^2)`$.

For a warp capture take $`\Theta=\arctan(L/r_a)`$ and $`\eta=0.285`$. The new progress variable reserves a fraction for this angle, keeping the same linear weight and reducing the logarithmic weight.

<div align="center">

$`\displaystyle
\begin{aligned}
Z(l)&=1-\frac{\arctan((L-l)/r_a)}{\Theta}\\[2pt]
Y_{\rm cap}(l)&=w\,l/L+\eta Z(l)\\[2pt]
&\quad +(1-w-\eta)g(l)/H .
\end{aligned}`$

</div>

This derivative stays positive and retains the lower bound $`w/L`$. The same speed bound and endpoint conditions hold. The angle is a timing proxy for the geometric approach. Actual pointing follows the source direction transformed through the [warp optics table](#light-in-the-bubble) and the local observer boost. In the tests the body stays within 15° of the viewing direction throughout the last four periapsis radii of each standard orbit insertion with either drive.

</details>

**Throttle and steering.** Throttle scales the advance of the profile clock. Guidance filters the command and fades its effect near the two local windows so the matched boundary velocities remain valid. **APPROACH** is a forecast using the current profile rate. During manual steering the shift slews toward the stick direction and local momentum propagates freely. The precomputed arrival is then invalid. **GDE** releases the old field and solves again from the current state.

**Cutoff.** Suppose the shift at cutoff is $`\mathbf V_0`$. Over a short interval $`h`$ the release follows $`\mathbf V_0(1-3u^2+2u^3)`$ for $`u=t/h`$. Integrating gives $`\Delta\mathbf x=h\mathbf V_0(u-u^3+u^4/2)`$. A full release adds $`h\mathbf V_0/2`$ to the independent drift. The normal cap is 1.25 s. The controller can shorten it to protect an endpoint or the mission boundary. A manual cutoff at 100 km/s with the full interval therefore adds 62.5 km of travel.

[Warp schedule](src/flight/transit.ts) · [Local polynomials](src/flight/trajectory.ts) · [Cutoff and reacquisition](src/flight/mission.ts) · [Continuity tests](tests/trajectory.test.mjs)

## Leaving the Local Group

### Andromeda and the outbound course

The warp leg reaches the Andromeda fix, 177,000 ly from its modeled center, at a prescribed tangent speed of 2,400 km/s. For 8.8 s the ship drifts inertially with $`d\tau=dt\sqrt{1-v^2/c^2}`$. That covers 21,120 km in the survey interval. No point mass is assigned to the entire galaxy. For a catalog star without a mass in the flight model the corresponding survey speed is 60 km/s. These two speeds are game parameters.

![Andromeda survey track with a 2,400 km/s drift, 7,440 km passed and 5.70 seconds remaining.](docs/guide/survey.jpg)

**Read the distance locally.** In this frame, $`8.80-5.70=3.10`$ seconds have elapsed. At 2,400 km/s, the ship has covered 7,440 km. A single $`1/120`$ s pilot step advances the ship by 20 km. At this distance from Earth the spacing between adjacent floating-point coordinates along a large axis can exceed that step. The navigation display uses $`s=v\,\Delta t`$ from the fix, and the world position uses the same displacement from the stored survey origin.

### One ship, two distance readings

The last leg aims for the intersection calculated from the Andromeda survey fix toward the catalog direction of KKH98 as seen from that fix. The game's **5 Mly** limit is a sphere centered at the midpoint $`\mathbf G`$ of the Milky Way and Andromeda centers. It is a mission convention. Membership of the actual Local Group has no sharp spherical boundary.

![The ray from Andromeda toward KKH98 meets the Local Group limit. The last two seconds bring the remaining shift distance from about 58 km to zero.](docs/maths/exit.svg)

Compute the two readouts with different origins. The world coordinate origin is Earth.

```math
\begin{aligned}
\mathbf G&=\tfrac12(\mathbf r_{\rm MW}+\mathbf r_{\rm M31}) \\[2pt]
d_{\rm group}&=\lVert\mathbf r_{\rm ship}-\mathbf G\rVert \\[2pt]
d_{\rm Earth}&=\lVert\mathbf r_{\rm ship}\rVert .
\end{aligned}
```

The standard flight ends **5,000,000 ly from the midpoint** and **6,242,869.4 ly from Earth**. The latter rounds to **6.243 Mly** on **NAV**. With 0.2 s left the remaining shift distance is 5.304 m. With 0.1 s left it is 0.336 m, about one sixteenth as large. The leading term in the time remaining is fourth order. At the endpoint the shift and its first two time derivatives vanish.

<details>
<summary><strong>Find the outbound intersection and schedule the stop</strong></summary>

Let $`\mathbf s`$ be the Andromeda fix, $`\mathbf n`$ the unit vector from there toward KKH98, $`\mathbf q=\mathbf s-\mathbf G`$ and $`R=5`$ Mly. Express all lengths in the same units. The ray is $`\mathbf s+\ell\mathbf n`$ with $`\ell\ge0`$. At the boundary,

<div align="center">

$`\displaystyle
\lVert\mathbf q+\ell\mathbf n\rVert^2=R^2 .`$

</div>

Use $`\mathbf n\cdot\mathbf n=1`$ and set $`b=\mathbf q\cdot\mathbf n`$. Expanding the square gives

<div align="center">

$`\displaystyle
\ell^2+2b\ell+\lVert\mathbf q\rVert^2-R^2=0.`$

</div>

The start is inside the sphere, so the larger root gives the forward crossing.

<div align="center">

$`\displaystyle
\ell_*=-b+\sqrt{b^2+R^2-\lVert\mathbf q\rVert^2}.`$

</div>

Here $`\lVert\mathbf q\rVert\approx1.289069`$ Mly and $`b\approx1.243402`$ Mly. The ray crosses after about **3.745020 Mly**. When the ship is close to the surface and moving outward, the two terms in the root above can almost cancel. Factor the radial gap and multiply by the conjugate for $`b \gt 0`$. Use the original root for $`b\le 0`$.

<div align="center">

$`\displaystyle
\begin{aligned}
q &= \lVert\mathbf q\rVert \\[2pt]
D &= (R-q)(R+q) \\[2pt]
\ell_* &= \frac{D}{\sqrt{b^2+D}+b}.
\end{aligned}`$

</div>

The intersection sets the target. The standard path starts from the actual drifting ship and corrects for its endpoint motion. A 1 g transfer budgets enough distance to brake all the way to rest. A custom course beyond the sphere also ends on its boundary. One pilot tick before the default warp arrival, the internal distance still to travel is about **0.0164 mm** and the shift is **7.87 mm/s**. An absolute galaxy-scale coordinate cannot resolve that gap. The planner uses its local remaining distance and waits for the profile to finish.

With manual warp steering, the instantaneous direction can change at every pilot step. The controller forecasts a release along the mean velocity $`\mathbf v_{\rm drift}+\mathbf V/2`$. When the boundary enters that stopping interval it tapers the shift to zero. A crossing inside a single manual step has a final safeguard. The integrator bisects the distance law and advances the clocks only up to the intersection.

</details>

| Flight result | Boundary readout |
| --- | --- |
| ![Transfer drive safe with the speed gauge at zero, peak shift 25.41 trillion c and peak load 4.01 g.](docs/guide/summary.jpg) | ![The navigation display reports mission complete with the ship at the 5 Mly limit and 6.243 Mly from Earth.](docs/guide/exit.jpg) |

[Outbound geometry](src/flight/universe.ts) · [Final step and survey motion](src/flight/mission.ts) · [Cockpit at the boundary](docs/guide/boundary.jpg)

## From space to pixels

The window and the star map use the same celestial positions. The window shows **directions** as seen by the pilot. The map shows **projected separations** with a scale bar. Place two points at the same height but at different depths to see the difference.

![A perspective camera gives the farther point half the screen height at twice the depth. In the orthographic star map the two projected points coincide.](docs/maths/projection.svg)

### The cockpit window

Subtract the observer position from an object position. Transform the resulting direction by the appropriate [local boost](#aberration-and-doppler-shift) or [warp ray map](#light-in-the-bubble). Apply the inverse [camera rotation](#steering-toward-a-fix) to obtain local coordinates $`(X,Y,Z)`$. A point in front of the camera has depth $`d=-Z \gt 0`$. For viewport width $`W`$, height $`H`$, vertical field of view $`\theta`$ and vertical optical center $`y_0`$,

```math
\begin{aligned}
f_{\rm px}&=\frac{H}{2\tan(\theta/2)} \\[2pt]
x_{\rm px}&=\frac{W}{2}+f_{\rm px}\frac{X}{d} \\[2pt]
y_{\rm px}&=y_0-f_{\rm px}\frac{Y}{d}.
\end{aligned}
```

Screen coordinates grow downward, giving the minus sign. The cockpit moves the optical center above the middle of the screen to keep the view clear of the instruments. In a 1440 × 900 viewport away from the black hole with the warp effect off, $`\tan(\theta/2)=0.63`$ and the focal length is about **714.3 CSS pixels**. The camera widens deliberately near Sagittarius A* to keep the whole shadow in view. At eight Schwarzschild radii the tangent of the half-angle is multiplied by 1.65. This lens choice is separate from gravitational bending.

<details>
<summary><strong>Derive perspective and estimate Saturn's size in the window</strong></summary>

Intersect the ray $`\lambda(X,Y,-d)`$ with a virtual screen at local $`Z=-f_{\rm px}`$. This gives $`\lambda=f_{\rm px}/d`$ and the two screen offsets above. The top of a centered view lies at $`H/2=f_{\rm px}\tan(\theta/2)`$. Shifting the optical center later changes where this projection lands.

For a sphere with radius $`R`$ at center distance $`D \gt R`$, a line from the eye to its limb is tangent. The radius to that point is perpendicular to the line, so the apparent angular radius satisfies $`\sin\alpha=R/D`$. For a sphere centered on the optical axis the screen radius follows from the same right triangle.

<div align="center">

$`\displaystyle
\begin{aligned}
2\alpha&=2\arcsin(R/D) \\[2pt]
r_{\rm px}&=f_{\rm px}\tan\alpha \\[2pt]
&=\frac{f_{\rm px}R}{\sqrt{D^2-R^2}} .
\end{aligned}`$

</div>

At the opening screenshot's range, $`2\arcsin(60268/348060)\approx19.94^\circ`$. A centered spherical globe would have image radius $`f_{\rm px}\tan\alpha\approx125.6`$ px. The actual artwork flattens Saturn's polar radius by a factor of 0.902 and adds rings from 1.22 to 2.32 equatorial radii.

</details>

### The star map

Choose a chart origin $`\mathbf o`$, horizontal and vertical unit axes $`\mathbf a,\mathbf b`$ and a scale $`k`$ in pixels per km. The map takes dot products with the axes.

```math
\begin{aligned}
x_{\rm map}&=W/2+k(\mathbf r-\mathbf o)\cdot\mathbf a \\[2pt]
y_{\rm map}&=H/2-k(\mathbf r-\mathbf o)\cdot\mathbf b .
\end{aligned}
```

There is no division by depth. The map can rotate to reveal points that overlap in one view. For the chart's selected radius $`R_{\rm chart}`$ and zoom $`z`$, the code uses $`k=\min(0.43W,0.40H)z/R_{\rm chart}`$. The scale bar changes its physical interval in powers of two as zoom changes. Markers are deliberately enlarged.

[Inspect the Solar System chart](docs/guide/jupiter-map.jpg) · [Projection code](src/ui/atlas.ts) · [Camera and field of view](src/render/world.ts)

### Keeping small details at enormous distances

At roughly $`5.9\times10^{19}`$ km from Earth, adjacent representable 64-bit floating-point values around that **scalar magnitude** are already 8192 km apart. A single 32-bit value at the same magnitude would have a spacing of about $`4.4\times10^{12}`$ km. The exact spacing of each stored coordinate depends on its own size.

The simulator keeps world coordinates in JavaScript numbers. During a gravitational encounter it retains a separate body-centered offset and evolves that small vector directly. The transfer planner also evaluates position from the nearer endpoint to reduce cancellation. For a globe, it first subtracts the observer, then places the globe center 300 rendering units away along the resulting unit direction. It scales the globe radius to $`300R/D`$. This preserves the ratio $`R/D`$ used for angular size. Galaxy disks use a similar scale at 1700 units. Stellar point data use their own parsec or megaparsec coordinates and subtract an observer in the matching units. In inertial flight the integrator carries sub-resolution coordinate increments forward, using the same compensated addition idea as the clocks.

<details>
<summary><strong>Derive the floating-point spacing and the limit of recentering</strong></summary>

A binary floating-point number with $`p`$ significant bits in $`[2^j,2^{j+1})`$ has a spacing of $`2^{j-(p-1)}`$. At this distance $`j=65`$.

<div align="center">

$`\displaystyle
\begin{aligned}
\Delta_{64}&=2^{65-52}=8192\ \mathrm{km} \\[2pt]
\Delta_{32}&=2^{65-23}=2^{42}\ \mathrm{km}.
\end{aligned}`$

</div>

Subtracting the observer before reducing precision keeps more useful local detail. It cannot recover bits already lost in the original world coordinates. This matters when considering small objects very far from the coordinate origin. The large survey offsets in the game are far larger than this spacing.

</details>

[Observer-relative globe and star layers](src/render/space.ts) · [Catalog shader](src/render/shaders/catalog.vert.glsl)

## The horizon and shadows

From an eye height $`h`$ above a spherical Earth, the line of sight to the horizon touches the sphere at a right angle to the radius. Its length $`L`$ follows from the Pythagorean theorem.

```math
\begin{aligned}
L^2&=(R_E+h)^2-R_E^2 \\[2pt]
L&=\sqrt{h(2R_E+h)}.
\end{aligned}
```

At the initial cabin height of **85 m**, the ideal horizon is **32.91 km** away along the sightline. At 100 km above the sphere it is **1133.23 km** away. These are straight-line distances for a sphere with no refraction or terrain.

![A radius is perpendicular to the horizon ray. The logarithmic plot shows how line-of-sight distance grows with eye height.](docs/maths/horizon.svg)

### Which pixels belong to Earth?

The sky shader reconstructs a world ray for each pixel using the inverse projection and camera rotation. Let $`\mathbf d`$ be the unit ray, $`\mathbf e`$ the unit direction to Earth's center, and $`D=R_E+h`$. Write $`c_\theta=\mathbf d\cdot\mathbf e`$ and $`s_\theta=\lVert\mathbf d\times\mathbf e\rVert`$. The nearest point on the infinite line is $`D s_\theta`$ from the center. A visible Earth pixel satisfies both tests

```math
c_\theta \gt 0,\qquad s_\theta \lt R_E/D .
```

The dot product excludes rays facing away from Earth. The cross product supplies the perpendicular distance. This same angular test hides distant stars behind Earth. The [flight clearance test](#earth-in-the-way) instead uses the finite segment to a fix and includes a 60 km buffer.

<details>
<summary><strong>Derive the stable ray–sphere intersection used for ground textures</strong></summary>

Place the eye at the origin and Earth at $`D\mathbf e`$. A point $`\ell\mathbf d`$ on the ray lies on the sphere when

<div align="center">

$`\displaystyle
\begin{aligned}
\lVert\ell\mathbf d-D\mathbf e\rVert^2&=R_E^2 \\[2pt]
\ell^2-2Dc_\theta\ell+D^2-R_E^2&=0 .
\end{aligned}`$

</div>

For a hit, define $`g=\sqrt{1-(Ds_\theta/R_E)^2}`$. The smaller root $`\ell=Dc_\theta-R_Eg`$ gives the near intersection. Near the surface, a downward view subtracts two nearly equal large values. Multiply numerator and denominator by their sum.

<div align="center">

$`\displaystyle
\begin{aligned}
\ell&=\frac{D^2 c_\theta^2-R_E^2 g^2}{Dc_\theta+R_Eg} \\[2pt]
&=\frac{D^2-R_E^2}{Dc_\theta+R_Eg} \\[2pt]
&=\frac{h(2R_E+h)}{Dc_\theta+R_Eg}.
\end{aligned}`$

</div>

For a ray straight down, $`c_\theta=g=1`$ and $`\ell=h`$. At tangency $`g=0`$ and the distance reduces to the horizon formula. The shader adds numerical guards to the square root and denominator.

The surface normal is $`\mathbf n=(\ell\mathbf d-D\mathbf e)/R_E`$. Longitude and latitude from this normal select the Earth texture. Near the pad, projections onto local east and north locate the same point in the 2.5 km, 18 km and 110 km imagery layers.

</details>

### Light, atmosphere and rings

A surface facing the Sun has a positive dot product between its normal $`\mathbf n`$ and the unit light direction $`\mathbf l`$. The generic planet shader uses $`\max(0,\mathbf n\cdot\mathbf l)^{0.58}`$ for a softened day side. A cubic in $`1-\max(0,\mathbf n\cdot\mathbf v)`$ brightens the limb, where $`\mathbf v`$ points toward the viewer. These are artistic brightness functions.

On Earth the shader blends day and night, uses a reflected ray for water glints and attenuates the upper atmospheric rim with a factor $`e^{-h_{\rm edge}/14.3}`$ for positive edge heights in km. The visual 14.3 km scale belongs to the rendered glow. Aerodynamic drag uses the separate [density table](#air-density-and-drag).

<details>
<summary><strong>Derive a ring shadow and the planet's shadow on its rings</strong></summary>

Use coordinates centered on Saturn in units of its equatorial radius. Let $`\mathbf k`$ be the ring plane's normal. The ring plane satisfies $`\mathbf k\cdot\mathbf x=0`$. A ray from a surface sample $`\mathbf p`$ toward the Sun is $`\mathbf p+t\mathbf l`$. Substitution gives

<div align="center">

$`\displaystyle
t=-\frac{\mathbf k\cdot\mathbf p}{\mathbf k\cdot\mathbf l}.`$

</div>

A positive $`t`$ with $`\lVert\mathbf p+t\mathbf l\rVert`$ inside the chosen annulus means the ray passes through ring material. The shader approximates the surface sample by the normal, adds a small denominator bias near parallel directions and softens the edges of the band.

For the opposite shadow, use a point $`\mathbf p`$ on the rings. It lies behind Saturn when $`\mathbf p\cdot\mathbf l \lt 0`$. Remove its component parallel to sunlight.

<div align="center">

$`\displaystyle
\mathbf p_\perp=\mathbf p-(\mathbf p\cdot\mathbf l)\mathbf l.`$

</div>

The length $`\lVert\mathbf p_\perp\rVert`$ is the distance from the light ray to the center. A value below one puts the sample inside a spherical shadow. The shader blends across the boundary. In both directions the construction reuses the same projection that determines whether Earth blocks a course.

</details>

[Earth and sky shader](src/render/shaders/sky.frag.glsl) · [Planet shading](src/render/shaders/planet.frag.glsl) · [Saturn's rings](src/render/shaders/rings.frag.glsl) · [Imagery credits](docs/ART.md)

## The responsive cockpit

### Button travel, steering and throttle

A switch or actuator has a target value $`x_*`$ and a current value $`x`$. For response rate $`k`$ in s⁻¹ the simulator uses

```math
x_{\rm next}=x+(x_*-x)(1-e^{-k\Delta t}).
```

After one time constant $`1/k`$, about 63.2% of the change is complete. The same expression appears in mechanical movement, steering and propulsion. The input clocks and rates differ.

![Three responses to a unit step. Button travel at 45 per second responds fastest, followed by the throttle at 6.5 and the thrust-axis blend at 1.64.](docs/maths/response.svg)

| Motion | Rate in s⁻¹ | Meaning |
| --- | ---: | --- |
| Key moving down / returning | 45 / 20 | The press is faster than the release. |
| Rotary control | 21 | The visible knob follows the selected detent. |
| Manual pitch and yaw rates | 8 | Input changes angular rate progressively. |
| Engine throttle | 6.5 | A commanded change takes time to reach the engine. |
| Thrust direction blend | 1.64 | The vector is also normalized after each blend. |

The graph shows the scalar blend weight. A normalized vector's actual angular response also depends on the angle to its target. Hardware motion uses browser time with a 0.1 s update cap. The engine uses the powered integration slice.

<details>
<summary><strong>Derive the exponential update and show why it composes across frames</strong></summary>

For a fixed target, assume $`\dot x=k(x_*-x)`$. The residual $`e=x-x_*`$ then satisfies $`\dot e=-ke`$. Separating variables gives $`e(t+\Delta t)=e(t)e^{-k\Delta t}`$. Substitute $`x-x_*`$ back into this expression to get the update.

For two successive intervals with the same target,

<div align="center">

$`\displaystyle
e^{-k\Delta t_1}e^{-k\Delta t_2}=e^{-k(\Delta t_1+\Delta t_2)}.`$

</div>

This explains why the scalar response to a held target depends on total elapsed update time. Applying a fixed fraction per rendered frame would tie the response to the display refresh rate. Real inputs can change during a frame, and the hardware update cap still applies.

The relief valve uses the same idea. Starting at 315 kPa, pressure decays toward 160 kPa at rate 0.49 s⁻¹ during three simulated seconds. The model vents 0.17 kg for every kPa lost, then restores pressure toward 315 kPa at rate 0.18 s⁻¹.

<div align="center">

$`\displaystyle
\begin{aligned}
P(3)&=160+155e^{-0.49\cdot3} \\[2pt]
&\approx195.64\ \mathrm{kPa} \\[2pt]
\Delta m&=0.17(315-P(3)) \\[2pt]
&\approx20.29\ \mathrm{kg}.
\end{aligned}`$

</div>

This example assumes enough fuel in the active stage. The constants define a simplified tank response.

</details>

### Fitting the displays to the panel

The three display surfaces sit in slightly different quadrilaterals. **Bilinear interpolation** maps texture coordinates $`(u,v)`$ in the unit square to each panel. With $`v=0`$ at the bottom and $`v=1`$ at the top, first interpolate along each horizontal edge and then between the resulting points.

```math
\begin{aligned}
B(u)&=(1-u)B_L+uB_R \\[2pt]
T(u)&=(1-u)T_L+uT_R \\[2pt]
P(u,v)&=(1-v)B(u)+vT(u).
\end{aligned}
```

At $`(0.5,0.5)`$ the point is the average of the four corners. The mesh then assigns depth to the recessed screen. A separate transform maps the 1672 × 941 reference artwork to the viewport so the physical controls and pointer regions remain aligned as the console pans.

### Turning pressure into sound

Sound comes from oscillators and filtered noise. Let $`u_{\rm flow}=\mathrm{clamp}(q_{\rm kPa}/32,0,1)`$ and $`w=S(0.18,6,V/c)`$, where $`V`$ is the warp shift and zero outside warp. The airflow band-pass filter targets a frequency in hertz of

```math
f_{\rm air}=494+1042u_{\rm flow}+621w .
```

On the pad, $`f_{\rm air}=494`$ Hz. Near Max Q, airflow saturates and $`w`$ is zero, so the target is **1536 Hz**. The audio engine eases toward that value. A mechanical click combines two short filtered noise bursts with exponential decay. The warp sound is a cockpit cue synthesized from the drive state.

[Hardware motion](src/render/hardware.ts) · [Control mapping](src/ui/controls.ts) · [Cockpit mesh](src/render/cockpit.ts) · [Tank pressure](src/flight/booster.ts) · [Audio synthesis](src/flight/audio.ts)

## Flight experiments

Start a fresh mission for each experiment. Use the [illustrated pilot's guide](GUIDES.md) to find the controls or follow the [quick start](GUIDES.md#quick-start).

| Try this from the cockpit | Check the result |
| --- | --- |
| On the pad, press **VEL** beside **ATT**. | **LOCAL VEL** gives about 408 m/s. Switch back to **SPEED** to see zero relative to the air. |
| Launch at full throttle in **AUTO**. Watch **ENG** and later **SYS**. | Expect a first reduction near 32.17 kPa and a later reduction as mass falls. |
| Leave **MODE** at **STBY** and wait for **Coast**. Open **ORB**. Estimate the period from the mean of the two apsis heights plus Earth's radius. | About 88.45 mission minutes. Compare with **01:28:27**. |
| [Select Jupiter](GUIDES.md#star-map) before launch and arm the drive. | **OCCULTED** persists past 100 km until orbital motion clears the ray. |
| During an aligned warp transfer, reduce throttle toward 50%. | Away from the two endpoint windows the remaining time estimate grows as the profile rate falls. |
| Select **TGT → ORBIT** before the Moon transfer. Check **NAV** and **ORB** at the next apoapsis. | The Moon remains at one focus. Radial velocity reaches zero while transverse velocity stays near 498 m/s. Tap **GO** once to coast and again to depart. |
| At Saturn, read **RANGE** on **ATT** and **ALTITUDE** on **NAV**. | Their difference is about 60,268 km on either side of periapsis. |
| On the 1 g leg open **REL → LIGHT** at turnover. | The forward ratio approaches 12.59. The rear ratio is its reciprocal. Switch to **CLOCKS** and compare the Lorentz factor with the reciprocal clock rate. |
| Repeat with **RTE → Ross 248 → LOAD** and **DRV → WARP** before arming. | The central cruise gives equal clock increments. Local speed at the center is zero even during the fastest shift. |
| At Sagittarius A*, compare **LAPSE** to **dτ/dt**. | Divide the first by **LORENTZ** to recover the second. The gravity delay continues growing after periapsis. |
| Finish the last leg and compare **NAV** with **MAP**. | The dashed 5 Mly limit uses the midpoint. **FROM EARTH** reads about 6.243 Mly. |

## Reproduce the figures

Use Node.js 22.18 or newer in the repository root. Install the locked dependencies with `npm ci` on a fresh checkout. The checks run locally.

```sh
npm test
node scripts/maths.mjs --check
node scripts/warp.mjs --check
```

The [figure script](scripts/maths.mjs) runs the flight model without a browser. It flies a parking orbit, a Jupiter diversion and the six-leg mission with neutral inputs and automatic timing. It prints measurements, checks independent calculations and compares all 18 SVG files. The [ray table script](scripts/warp.mjs) reproduces the binary lookup used by the WebGL shaders. Run either script without `--check` to regenerate its files after a deliberate model change.

The [trajectory tests](tests/trajectory.test.mjs) verify endpoint derivatives, independent quadrature, multi-orbit precession, the playback clock, manual cutoff and velocity continuity along the route. The [relativity tests](tests/relativity.test.mjs) exercise boosts, local clocks, conservation laws, relativistic precession, null rays and both drive profiles. The measurements below use elapsed pilot seconds since the start of the five-second countdown at 1× with no pauses. MET and ship time start at liftoff. The cockpit refreshes less often than the solver, so your first visible sample may be slightly later.

| Event | 1× | MET then ship |
| --- | ---: | --- |
| Align at 100 km | 35.32 s | 00:02:50<br>00:02:50 |
| Moon pass begins | 55.42 s | 00:03:15<br>00:03:15 |
| Saturn pass begins | 98.56 s | 05:57:30<br>05:57:30 |
| 1 g burn starts | 119.58 s | 31:37:23<br>31:37:23 |
| Ross 248 pass begins | 149.58 s | 12y 044d 01:10:42<br>4y 332d 06:38:13 |
| Sgr A* pass begins | 193.95 s | 12y 044d 04:15:31<br>4y 332d 09:43:01 |
| M31 survey starts | 259.90 s | 12y 044d 06:17:08<br>4y 332d 11:33:32 |
| Local Group cleared | 290.50 s | 12y 044d 06:17:39<br>4y 332d 11:34:03 |

**Clock audit.** The last state has 382,515,459.390 s of mission time and 154,956,843.160 s aboard. The 227,558,616.231 s difference before rounding comes from 298.019 s of gravity delay and 227,558,318.212 s of motion delay in the chosen charts.

**Figure sources.** The [SVG diagrams](docs/maths) are original drawings generated from the project's geometry, equations and simulated samples. The cockpit images are captures from the game. [Data provenance](docs/DATA.md) and [art credits](docs/ART.md) describe the catalogs, imagery and licenses.

[Back to the Saturn example](#the-saturn-example) · [Choose a question](#choose-a-question) · [Project overview](README.md)
