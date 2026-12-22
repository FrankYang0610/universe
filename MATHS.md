# Universe by Frank · The maths of a flight

[Choose a question](#choose-a-question) · [Flight experiments](#flight-experiments) · [Reproduce the figures](#reproduce-the-figures) · [Pilot's guide](GUIDES.md)

## The Saturn example

**Can you recover the speed on the left display using only the other two displays and Saturn's constants?** The center screen reads **349,887 km**. The right screen reads **289,619 km** and marks **PE 287,732 km**. All three distances describe the same pass.

![Saturn through the cockpit window. The left display reads 22.85 km/s, the center gives range and the right shows altitude, periapsis and an open flyby arc.](docs/saturn.jpg)

**Range** starts at Saturn's center. **Altitude** starts at its reference surface. Their difference gives the radius used in the game, $R=349{,}887-289{,}619=60{,}268$ km. Add that radius to the predicted periapsis height to get the closest center distance, $r_p=348{,}000$ km.

The flyby has eccentricity $e=3.80$. The simulator uses Saturn's gravitational parameter $\mu=37{,}940{,}584.8418$ km³/s². Put the current range $r$ into the speed equation.

$$
v=\sqrt{\mu\left(\frac{2}{r}+\frac{e-1}{r_p}\right)}
$$

$$
v=22.85044\ \mathrm{km/s}
$$

That rounds to **22.85 km/s**, exactly what the pilot sees. At closest approach the ship was slightly faster, **22.8762 km/s**. The **T+** beside **PERIAPSIS** tells you that moment has passed. [Derive the speed equation](#hyperbolic-flybys) or start at the launch pad below.

## Choose a question

| What happens in the cockpit? | Mathematics behind it |
| --- | --- |
| [Why does a stationary rocket have velocity?](#the-moving-launch-pad) | Coordinates, spherical trigonometry, dot and cross products |
| [Where do the stars come from?](#the-sky-catalogs) | Angular coordinates, logarithms, distance modulus, redshift estimates |
| [Why do the clocks disagree?](#three-clocks) | Fixed steps, time scaling, interpolation |
| [Why does thrust fall at full throttle?](#powered-ascent) | Mass flow, atmospheric density, drag and feedback |
| [How does the rocket level off?](#guidance-and-attitude) | A cubic trajectory, rotating bases, quaternions and steering error |
| [How is the dashed ground track drawn?](#integration-and-prediction) | Velocity Verlet integration and a rotating Earth |
| [What makes an orbit close?](#reading-an-orbit) | Energy, angular momentum, eccentricity and numerical error |
| [Why does Jupiter have to wait?](#routes-and-clearance) | Aim points and the closest point on a segment |
| [How is the FTL arrival time computed?](#field-transfers) | A piecewise differential equation and a logarithmic integral |
| [How does the ship curve around Saturn?](#hyperbolic-flybys) | Conic geometry, the hyperbolic Kepler equation and Newton iteration |
| [Why is the exit 6.243 million light-years from Earth?](#leaving-the-local-group) | A ray intersecting a sphere with a different center |
| [Why do the chart and window look different?](#from-space-to-pixels) | Orthographic and perspective projection, apparent size and precision |
| [Where does the horizon end?](#the-horizon-and-shadows) | Ray intersections, stable quadratic roots and shader lighting |
| [What makes a switch feel mechanical?](#the-responsive-cockpit) | Exponential response, bilinear interpolation, signals and sound |

**Reading the equations.** Bold letters are vectors. For a position $\mathbf r$, its length is $r=\lVert\mathbf r\rVert$ and its direction is $\hat{\mathbf r}=\mathbf r/r$ when $r>0$. A dot above a quantity means its derivative with respect to time. Angles inside trigonometric functions are in radians unless a degree symbol is shown. Each folded derivation starts with the assumptions it needs.

<details>
<summary><strong>Math primer · What do the symbols tell the pilot?</strong></summary>

**Length and direction.** A vector such as $(3,4,0)$ km specifies displacement along three perpendicular axes. Its length is $\sqrt{3^2+4^2}=5$ km. Dividing by 5 gives the direction $(0.6,0.8,0)$.

**Dot product.** For vectors $\mathbf a$ and $\mathbf b$ separated by angle $\theta$, add the products of matching components.

$$
\begin{aligned}
\mathbf a\cdot\mathbf b&=a_xb_x+a_yb_y+a_zb_z \\
&=ab\cos\theta .
\end{aligned}
$$

Taking a dot product with a unit vector measures how much motion points that way. With local velocity $(3,4,0)$ km/s and up $(0,0,1)$, the climb rate is zero even though the speed is 5 km/s. This is the distinction between climbing and gaining orbital speed.

**Cross product.** The vector $\mathbf a\times\mathbf b$ is perpendicular to both inputs. Its direction follows the right-hand rule and its length is $ab\sin\theta$. For two unit directions, the dot product gives the cosine of the angle and the cross product length gives its sine. Both appear in the [Earth visibility test](#which-pixels-belong-to-earth).

**Rates and accumulation.** A derivative gives an instantaneous rate. An integral adds up small changes. For altitude $h$ and vertical speed $v_r$,

$$
\begin{aligned}
v_r&=\frac{dh}{dt} \\
h(t)-h(0)&=\int_0^t v_r(s)\,ds .
\end{aligned}
$$

Holding a vertical speed of 0.5 km/s for 20 s gains 10 km. When the rate varies, the simulator advances the state in short steps. The [field ETA](#why-approach-can-be-shorter-than-the-leg-time) uses the inverse question, integrating time per unit distance.

**Functions used throughout.** $\ln$ is the natural logarithm and $\log_{10}$ is base ten. The exponential $e^x$ undoes $\ln x$. In the orbit sections, a standalone $e$ denotes eccentricity. The operation $\operatorname{clamp}(x,a,b)$ returns the nearest value to $x$ in $[a,b]$. A throttle request of 1.2 clamped to $[0,1]$ becomes 1.

</details>

**What the numbers mean.** All flight examples below use this repository's simulator. Catalog entries and gravitational parameters have [documented sources](docs/DATA.md). The rocket, its controllers, the transfer field and the mission boundary are design choices. Solar System centers stay at their **2026-04-12 11:10 UTC** positions throughout the flight. Earth and the planet artwork can still rotate.

## The moving launch pad

Open **GNC → ATT** before ignition. The normal speed is zero. Tap **ECI VEL** and the display changes to about **408 m/s**. You have changed the reference frame while sitting in the same seat.

![Two views of LC-39A. A meridian section gives the 28.6084 degree latitude and the local tangent plane shows a 45 degree heading and the eastward velocity.](docs/maths/frames.svg)

World positions use kilometers in a Cartesian system centered on Earth. The axes are parallel to the International Celestial Reference Frame (ICRF). Positive $X$ points to right ascension 0 h, positive $Y$ to 6 h and positive $Z$ to the north celestial pole. At LC-39A the latitude is $\phi=28.6084^\circ$ and east-positive longitude is $\lambda=-80.6042^\circ$.

The game's Earth is a sphere with radius $R_E=6371$ km. The initial eye height is $h_c=0.085$ km. The pad moves around the spin axis on a circle of radius $(R_E+h_c)\cos\phi$. Its angular speed is $\omega=7.292115\times10^{-5}$ rad/s.

$$
\begin{aligned}
\mathbf v_0 &= \boldsymbol\omega\times\mathbf r_0 \\
v_0 &= \omega(R_E+h_c)\cos\phi \\
&=0.407867\ \mathrm{km/s}
\end{aligned}
$$

The model atmosphere rotates with Earth. Subtract its velocity at the ship to obtain the air-relative velocity $\mathbf v_a=\mathbf v-\boldsymbol\omega\times\mathbf r$. Both terms are equal at launch. This is why **SPEED** and the aerodynamic pressure start at zero.

<details>
<summary><strong>Derive the launch position and the east, north and up directions</strong></summary>

Use the spherical Earth and the fixed start epoch. Let $J=2461142.965277778$ be the Julian date from the [Solar System snapshot](src/data/solar.json). The code approximates Greenwich mean sidereal angle in degrees using

$$
\begin{aligned}
D&=J-2451545 \\
A&=280.46061837 \\
B&=360.98564736629 \\
\theta_0&=(A+BD)\bmod 360 \\
&\approx 8.169816^\circ .
\end{aligned}
$$

Add the site longitude and convert the resulting angle $\ell=\theta_0+\lambda$ to radians. The horizontal component of a unit radial vector has length $\cos\phi$, and its vertical component is $\sin\phi$.

$$
\hat{\mathbf U}=
\begin{pmatrix}
\cos\phi\cos\ell \\
\cos\phi\sin\ell \\
\sin\phi
\end{pmatrix}
$$

The position is $\mathbf r_0=(R_E+h_c)\hat{\mathbf U}$. The cross product of the spin axis with this direction is tangent to the latitude circle. Normalize it to obtain east, then complete the orthonormal basis.

$$
\begin{aligned}
\hat{\mathbf E}
&=\frac{\hat{\mathbf Z}\times\hat{\mathbf U}}{\lVert\hat{\mathbf Z}\times\hat{\mathbf U}\rVert} \\
\hat{\mathbf N}&=\hat{\mathbf U}\times\hat{\mathbf E}
\end{aligned}
$$

This construction works away from the poles, where the east direction would need a separate convention. The pad position rounds to $(1688.03,-5332.45,3050.61)$ km. A heading of $45^\circ$ points equally north and east in the local tangent plane. The initial thrust axis points up.

</details>

**Two height conventions.** The launch altimeter uses $r-R_E-h_c$ so it reads zero at the pad. Orbital apsides and the geometric horizon use height above the reference sphere. Expect an 85 m difference even at the same position.

[Launch frame](src/flight/universe.ts) · [Initial velocity and atmosphere](src/flight/dynamics.ts) · [Attitude screen](src/render/avionics.ts)

## The sky catalogs

A star needs a direction and a distance. Right ascension $\alpha$ goes around the equator in 24 hours, so each hour represents $15^\circ$. Declination $\delta$ measures the angle above or below the equator. The same spherical construction used for the pad gives the star's unit direction.

$$
\mathbf u(\alpha,\delta)=
\begin{pmatrix}
\cos\delta\cos\alpha \\
\cos\delta\sin\alpha \\
\sin\delta
\end{pmatrix}
$$

For a heliocentric catalog distance $d$ in parsecs, convert to kilometers and **add the Sun's geocentric position**. To view the star from the moving ship, subtract the ship position.

$$
\begin{aligned}
\mathbf r_\star &= \mathbf r_\odot + d\,K_{\rm pc}\,\mathbf u \\
\mathbf b &= \mathbf r_\star - \mathbf r_{\rm ship}
\end{aligned}
$$

Here $K_{\rm pc}=149597870.7\times648000/\pi$ km per parsec. One astronomical unit (AU) is 149,597,870.7 km. One light-year (ly) is $c\times31{,}557{,}600$ seconds with $c=299{,}792.458$ km/s. The prefixes **k** and **M** scale distances by $10^3$ and $10^6$.

| The catalog gives | The app computes |
| --- | --- |
| **JPL Horizons** positions and velocities | A fixed set of geocentric Solar System centers. The flight loop reads the positions and holds them fixed. |
| **HYG 4.1** angles, stellar distances, magnitudes and colors | 109,400 stellar points and a named subset of 460 entries. A point's apparent brightness changes as the ship travels. |
| **Nearby Galaxies** distance moduli | 144 distances in parsecs. Separate references for the Milky Way and Andromeda bring the local layer to 146 entries. |
| **2MRS** radial velocities above 700 km/s | 43,332 background positions with approximate distances in megaparsecs. These points supply context on the widest chart. |

**Try Ross 248.** The [named entry](src/data/stars.json) has right ascension 23.698379 h, declination $44.174924^\circ$ and distance 3.1686 pc. Its heliocentric Cartesian coordinates are about $(2.26549,-0.17927,2.20804)$ pc. The ship at the pad sees it at **10.33 ly**, near **23 h 41 m 54 s**, **+44° 10′ 30″**.

| Select Ross 248 on **Nav → TGT** | Inspect nearby directions on **Nav → SKY** |
| --- | --- |
| ![The Ross 248 target solution gives right ascension, declination and steering corrections.](docs/guide/target.jpg) | ![The star tracker projects named catalog directions into the forward view.](docs/guide/tracker.jpg) |

<details>
<summary><strong>Recover the angles and derive the distance modulus</strong></summary>

For a nonzero sight vector $\mathbf b=(x,y,z)$, use two-argument arctangents to preserve the quadrant.

$$
\begin{aligned}
\alpha&=\operatorname{atan2}(y,x)\bmod 2\pi \\
\delta&=\operatorname{atan2}(z,\sqrt{x^2+y^2})
\end{aligned}
$$

Multiply $\alpha$ by $12/\pi$ for hours and $\delta$ by $180/\pi$ for degrees. At a celestial pole the right ascension is geometrically indeterminate.

Assume an isotropic emitter with no extinction. The same luminosity spreads over a sphere of area $4\pi d^2$, so the ratio of fluxes at $d$ and at 10 pc is $(10/d)^2$ for $d$ in parsecs. Magnitude differences use $-2.5\log_{10}$ of a flux ratio. With apparent magnitude $m$ and absolute magnitude $M$ at 10 pc,

$$
\begin{aligned}
m-M&=-2.5\log_{10}\left[\left(\frac{10}{d}\right)^2\right] \\
&=5\log_{10}d-5 \\
d&=10^{1+(m-M)/5}.
\end{aligned}
$$

The [stellar shader](src/render/shaders/catalog.vert.glsl) uses the forward equation with a natural logarithm. Its coefficient $2.17147241$ is $5/\ln 10$. Doubling distance adds about 1.505 magnitudes. The shader then chooses point size, tint and opacity for legibility.

The [nearby galaxy converter](scripts/catalog.mjs) runs the inverse relation. For KKH98, distance modulus 27.01 gives about **2,523,481 pc**. The [2MRS converter](scripts/redshifts.mjs) uses a separate approximation, $d_{\rm Mpc}=v_r/70$ for radial velocity in km/s. A peculiar velocity of 350 km/s shifts that estimate by 5 Mpc. This illustrates why a redshift-derived location can be uncertain.

</details>

[Catalog sources, licenses and limitations](docs/DATA.md) · [Coordinate transforms](src/flight/universe.ts) · [Stellar data conversion](scripts/catalog.mjs)


## Three clocks

A standard flight takes about **218.74 seconds** from ignition at the default 1× setting. The mission clock ends near **T+25:41:13**. The simulation uses three measures of time.

| Clock | How the simulation uses it |
| --- | --- |
| Browser time | The interval between animation frames, capped at 0.25 s, drives drawing, hardware animation and the budget for flight steps. |
| Flight steps | The pilot multiplier feeds an accumulator. Each $1/120$ s step advances the countdown, steering, charging, survey or transfer. |
| Mission elapsed time (MET) | Starts at liftoff. Phase-dependent steps advance powered motion, coast, Earth rotation, planetary spin and flybys. |

At 2×, a 1/60 s browser frame contributes $2/60$ seconds, enough for four flight steps. At 1× it contributes two. A fractional remainder survives until the next frame. Pausing or opening the star map freezes flight, and hidden tabs skip advances. The cap limits catch-up after a stall, so real elapsed time can vary on slower devices.

**A recurring function.** For two thresholds $a$ and $b$, the simulator clips a fraction to $[0,1]$ and uses a cubic to ease between endpoints.

$$
\begin{aligned}
u&=\operatorname{clamp}\left(\frac{x-a}{b-a},0,1\right) \\
S(a,b,x)&=3u^2-2u^3
\end{aligned}
$$

During automatic ascent the multiplier for height $h$ in km above the pad is

$$
\begin{aligned}
w(h)={}&1+6S(0.015,0.42,h) \\
&+6S(80,148,h).
\end{aligned}
$$

It rises from 1 to 7 and then to 13. Each powered step is divided into $\lceil w\Delta t/0.0333\rceil$ slices. At 13× this gives four slices of about 0.0271 s. In a safe, armed orbit waiting for a clear path, automatic timing advances 120 mission seconds per flight second. A gravitational pass uses its own factor so the visible encounter lasts 12.5 flight seconds.

<details>
<summary><strong>Derive the smooth transition from its endpoint conditions</strong></summary>

For a transition with zero slope at both ends, try the lowest-degree polynomial with four free coefficients, $P(u)=Au^3+Bu^2+Cu+D$. The conditions $P(0)=P'(0)=0$ give $C=D=0$. At the other end,

$$
\begin{aligned}
P(1)=1&\Rightarrow A+B=1 \\
P'(1)=0&\Rightarrow 3A+2B=0.
\end{aligned}
$$

Thus $A=-2$ and $B=3$. The derivative $6u(1-u)$ vanishes at both joins. This lets a constant region meet the transition without a sudden change of slope. Reversing the thresholds also works in the JavaScript helper. The engine uses that option as the countdown decreases.

</details>

[Frame accumulator](src/main.ts) · [Phase timing in `Mission.step`](src/flight/mission.ts) · [`smooth` and `clamp`](src/flight/universe.ts)

## Powered ascent

The booster starts with **563,500 kg**. That includes 411,000 kg of first-stage propellant, a 28,000 kg casing, 109,000 kg of upper-stage propellant and 15,500 kg of dry upper stage. The engine burns fuel and the vehicle sheds the casing at separation. Both changes matter to the acceleration.

### Mass flow and thrust

Let $I_{\rm sp}$ be specific impulse in seconds and $g_0=9.80665$ m/s². The effective exhaust velocity is $v_e=g_0 I_{\rm sp}$. During an integration slice of length $\Delta t$, actual throttle $u$ selects a mass flow up to $\dot m_{\max}$.

$$
\begin{aligned}
\Delta m&=\min(m_{\rm fuel},u\dot m_{\max}\Delta t) \\
F_T&=\frac{\Delta m}{\Delta t}\,v_e \\
m_{\rm mid}&=m_{\rm start}-\frac{\Delta m}{2}
\end{aligned}
$$

The first stage uses $\dot m_{\max}=2830$ kg/s and $I_{\rm sp}=286+34(1-e^{-h/7.2})$ with $h$ in km above the pad. At sea level and full throttle, $v_e=2804.70$ m/s, $F_T=7.9373$ MN and $F_T/(m g_0)=1.436$. Gravity consumes much of that initial acceleration. The upper stage uses 371 s and chooses its maximum flow to give 1.20 MN.

<details>
<summary><strong>Derive thrust and the ideal rocket equation from momentum</strong></summary>

Consider a short burn in one dimension with no external forces. The vehicle initially has mass $m$ and speed $v$. Expel a positive amount $\Delta m$ backward at speed $v_e$ relative to the rocket. To first order, momentum conservation gives

$$
\begin{aligned}
mv={}&(m-\Delta m)(v+\Delta v) \\
&+\Delta m(v-v_e) .
\end{aligned}
$$

Cancel $mv$ and discard the second-order product $\Delta m\,\Delta v$. Then $m\Delta v\approx v_e\Delta m$. Dividing by the burn duration gives the thrust law. Since vehicle mass decreases, $m\,dv=-v_e\,dm$. With constant $v_e$ and thrust along the velocity direction,

$$
\Delta v=\int_{m_f}^{m_i}\frac{v_e}{m}\,dm
=v_e\ln\frac{m_i}{m_f}.
$$

This is a useful ideal benchmark. The simulator evaluates forces slice by slice because exhaust speed, attitude, air density and gravity vary. Dropping a casing changes mass without delivering an exhaust impulse.

</details>

### Air density and drag

Between two samples $(h_1,\rho_1)$ and $(h_2,\rho_2)$, density is linear in **log density**. With $u=(h-h_1)/(h_2-h_1)$,

$$
\rho(h)=\rho_1\left(\frac{\rho_2}{\rho_1}\right)^u.
$$

At 12.5 km the height is halfway between 10 and 15 km, so $\rho=\sqrt{0.4135\times0.1948}\approx0.2838$ kg/m³. The table starts at sea level and the function returns zero above 800 km.

Take the speed relative to the rotating air, $s=1000\lVert\mathbf v_a\rVert$ in m/s. The instrument shows dynamic pressure in **kPa**, while force uses pascals.

$$
\begin{aligned}
q_{\rm Pa} &= \tfrac12 \rho s^2 \\
q_{\rm kPa} &= 0.0005\,\rho s^2 \\
\mathbf F_D &= -q_{\rm Pa}(C_D A)\hat{\mathbf v}_a
\end{aligned}
$$

Drag vanishes at zero airspeed. If density stays constant, doubling airspeed quadruples $q$. During a climb, density falls while speed rises. This competition creates **Max Q**.

![First-stage dynamic pressure peaks at 32.17 kPa about 55 seconds after liftoff. The actual throttle drops near 82 percent, recovers and later falls again under the load limit.](docs/maths/max-q.svg)

**Read the two dips.** In the reference run, pressure peaks at **32.167 kPa** near **T+55.46 s** and **9.03 km** above the pad. Automatic pressure limiting reduces throttle to about **81.8%**. The requested **THR** remains 100%. The later dip occurs in thin air because the nearly empty booster needs less thrust to stay close to the **4 g** load target. The two-stage flight peaks at about **4.01 g** because the controller responds over time.

<details>
<summary><strong>Derive the peak condition and reconstruct the throttle controller</strong></summary>

With positive density and airspeed, differentiate $\ln q=\ln(\tfrac12)+\ln\rho+2\ln s$. At a smooth interior maximum,

$$
\frac{\dot\rho}{\rho}+2\frac{\dot s}{s}=0.
$$

The rate of fractional density loss balances twice the fractional speed gain. The game tracks the largest sample. It announces **Max Q passed** after the peak has exceeded 10 kPa and pressure has fallen by more than 0.2 kPa. The annunciation therefore comes slightly after the maximum.

The drag model uses a height-dependent sound speed in m/s and Mach number $M=s/a_s$. It takes the reference area $A=10.8$ m² and varies the drag coefficient $C_D$ with Mach number.

$$
\begin{aligned}
h'&=\min(h,12) \\
a_s&=\max(292,340-4h') \\
x&=(M-1.08)/\sqrt{0.105} \\
C_D&=0.26+0.29e^{-x^2} \\
&\quad +0.105S(1.1,2.2,M).
\end{aligned}
$$

The exponential raises drag near Mach 1.08. The pressure cap is $u_q=1-0.46S(27,39,q_{\rm kPa})$ with automatic guidance and 1 with manual control. To limit thrust per unit mass to $4g_0$, solve $u\,v_e\dot m_{\max}/m\le4g_0$ for $u$. With the engine lit and no cutoff,

$$
u_*=\min\left(u_{\rm pilot},u_q,\frac{4g_0m}{v_e\dot m_{\max}}\right).
$$

The actual throttle approaches $u_*$ with an exponential rate of $6.5$ s⁻¹. The controller also holds demand at zero for 2.5 mission seconds after separation. Dynamic pressure above 60 kPa ends the flight.

</details>

### From force to a new velocity

Let $\hat{\mathbf t}$ be the instantaneous thrust direction. The code keeps positions in km and velocities in km/s, while thrust and drag are in newtons. The factor of 1000 in the force term converts m/s² to km/s². Earth's gravitational parameter is $\mu_E=398600.435507$ km³/s².

$$
\begin{aligned}
\mathbf F&=F_T\hat{\mathbf t}+\mathbf F_D \\
\mathbf a&=-\frac{\mu_E}{r^3}\mathbf r+\frac{\mathbf F}{1000m_{\rm mid}} \\
\text{load in g}&=\frac{\lVert\mathbf F\rVert}{m_{\rm mid}g_0}
\end{aligned}
$$

The **LOAD** gauge during the burn measures non-gravitational force per mass. **TKN → ACCEL** projects total acceleration onto the radial direction and converts it to m/s². A vehicle in free fall can have substantial gravitational acceleration while its occupants feel weightless.

| **ENG** during the first burn | **TKN** before ignition |
| --- | --- |
| ![In flight, the throttle is set to 100 percent while the engine gauge shows 96.5 percent and dynamic pressure reads 29.0 kPa.](docs/guide/burn.jpg) | ![Before ignition the propellant page reports 563.50 tonnes wet mass, 411.00 and 109.00 tonnes in the two stages, and 315 kPa tank pressure.](docs/guide/tanks.jpg) |

[Density table and `Booster.update`](src/flight/dynamics.ts) · [Staging and pressure checks](src/flight/mission.ts) · [Instrument readouts](src/render/avionics.ts)


## Guidance and attitude

### Turning the thrust vector

On the pad, the window looks toward the horizon while the **ATT** sphere reports a vertical thrust axis. The simulator controls the view and the direction of engine force separately.

During the first stage it commands a pitch $\gamma$ above the local horizontal. With $t$ in seconds since liftoff and the [smooth transition](#three-clocks) defined above, the command in degrees is

$$
\begin{aligned}
\gamma_1(t)={}&90-3S(6,16,t) \\
&-39S(12,99,t) \\
&-37S(62,165,t).
\end{aligned}
$$

The upper stage targets $h_*=195$ km and zero radial speed. Define $v_r=\mathbf v\cdot\hat{\mathbf r}$ and $v_t=\lVert\mathbf v-v_r\hat{\mathbf r}\rVert$. With a remaining guidance horizon $\tau$ in seconds, the controller asks for a radial acceleration

$$
a_c=\frac{6(h_*-h)}{\tau^2}-\frac{4v_r}{\tau}.
$$

The first term corrects the height error. The second brakes an existing climb. The guidance horizon starts at 245 s at separation, decreases with upper-stage age and has a floor of 32 s. Each step starts a fresh calculation from the current state.

<details>
<summary><strong>Derive the coefficients 6 and 4 from a cubic with four boundary conditions</strong></summary>

Approximate the future height for $0\le s\le\tau$ by a cubic. Choose its constant and linear terms to match the current height and radial velocity.

$$
H(s)=h+v_rs+As^2+Bs^3
$$

At the end, impose $H(\tau)=h_*$ and $H'(\tau)=0$. Set $\Delta h=h_*-h$.

$$
\begin{aligned}
A\tau^2+B\tau^3&=\Delta h-v_r\tau \\
2A\tau^2+3B\tau^3&=-v_r\tau
\end{aligned}
$$

Multiply the first equation by three and subtract the second. This eliminates $B$ and leaves $A\tau^2=3\Delta h-2v_r\tau$. The initial second derivative is $H''(0)=2A$, which yields the commanded $a_c$. The cubic supplies a local command. The force integrator still determines the flown trajectory.

</details>

<details>
<summary><strong>Convert that acceleration to a pitch angle and check it at T+300 s</strong></summary>

Differentiate $r=\lVert\mathbf r\rVert$ twice. Since $\dot r=v_r$, the derivative of the radial unit vector contributes $v_t^2/r$. For this steering estimate, neglect drag and use the available upper-stage acceleration $a_T=1200/m$ in km/s² for $m$ in kg. The 1200 comes from $1.20\times10^6$ N divided by 1000.

$$
\ddot r=-\frac{\mu_E}{r^2}+\frac{v_t^2}{r}+a_T\sin\gamma
$$

Set $\ddot r=a_c$ and solve for $\gamma$. The implementation limits the argument of the inverse sine to the interval $[-0.55,0.91]$.

$$
\begin{aligned}
b&=\frac{\mu_E/r^2-v_t^2/r+a_c}{a_T} \\
b'&=\operatorname{clamp}(b,-0.55,0.91) \\
\gamma_2&=\arcsin b'.
\end{aligned}
$$

In the unarmed parking-orbit run at T+300.07 s, $h\approx179.73$ km, $v_r\approx0.330$ km/s, $v_t\approx4.572$ km/s, $\tau\approx98.63$ s and $m\approx77{,}087$ kg. The correction is about $-0.00395$ km/s². After allowing for gravity and tangential motion the command is about **7.94°**. The thrust axis still reads about **8.02°** because it responds gradually.

</details>

The controller rotates the local horizontal direction around the radial axis for manual yaw, then mixes horizontal and vertical components with $\cos\gamma$ and $\sin\gamma$. It smooths and renormalizes the thrust axis. Above 130 km, automatic upper-stage cutoff begins once the inertial speed reaches $\sqrt{\mu_E/r}$. A residual radial velocity can leave a slightly eccentric orbit.

### Steering toward a fix

The reference axes for cabin heading and pitch remain the launch site's initial $E,N,U$ directions. Heading $\psi$ turns from north toward east. Pitch $\beta$ raises the forward direction above that plane.

$$
\begin{aligned}
\mathbf f={}&\cos\beta\cos\psi\,\hat{\mathbf N} \\
&+\cos\beta\sin\psi\,\hat{\mathbf E} \\
&+\sin\beta\,\hat{\mathbf U}
\end{aligned}
$$

**DELTA YAW** and **DELTA PITCH** show the signed changes in the two angles. **LOCK ERROR** is the angle between the two directions in space. For the unit direction $\hat{\mathbf d}$ to the fix,

$$
\epsilon=\arccos\left(\operatorname{clamp}(\mathbf f\cdot\hat{\mathbf d},-1,1)\right).
$$

| Before the correction | After holding **Y−** briefly |
| --- | --- |
| ![The Moon needs minus 11.2 degrees of yaw. The total pointing error is 9.3 degrees.](docs/guide/aim-offset.jpg) | ![Yaw, pitch and total error reach zero and the field can charge.](docs/guide/aim-locked.jpg) |

<details>
<summary><strong>Explain why 11.2° of yaw can correspond to only 9.3° of pointing error</strong></summary>

Take the dot product of two forward vectors in the same orthonormal basis. All mixed terms vanish. The horizontal terms combine through the cosine difference identity.

$$
\begin{aligned}
\Delta\psi&=\psi_2-\psi_1 \\
\cos\epsilon&=\sin\beta_1\sin\beta_2 \\
&\quad +\cos\beta_1\cos\beta_2\cos\Delta\psi .
\end{aligned}
$$

With both pitches near $33.5^\circ$ and a yaw difference of $11.2^\circ$, this gives $\epsilon\approx9.34^\circ$. Near a pole, a large yaw change can move the direction very little. For small differences in radians, $\epsilon^2\approx(\Delta\beta)^2+\cos^2\!\beta\,(\Delta\psi)^2$.

The signed angle helper wraps errors into $[-180^\circ,180^\circ)$. Turning from $359^\circ$ to $1^\circ$ therefore asks for $+2^\circ$. Automatic control multiplies the signed error by 2.95 s⁻¹, or 6 s⁻¹ during a pass, then caps the pitch and yaw rates at 22°/s in ascent or 42°/s otherwise. Manual inputs add trim and approach their target rates smoothly.

</details>

<details>
<summary><strong>Build the camera rotation from heading, pitch and roll</strong></summary>

Let $\mathbf f$ be forward and $\mathbf b_0$ the horizontal direction at heading $\psi+90^\circ$. Roll through angle $\rho$ around $\mathbf f$. Because $\mathbf f\cdot\mathbf b_0=0$, the rotation formula reduces to

$$
\mathbf b=\mathbf b_0\cos\rho+(\mathbf f\times\mathbf b_0)\sin\rho .
$$

The camera's right, up and backward axes form the columns of a rotation matrix.

$$
Q=[\,\mathbf b\quad\mathbf b\times\mathbf f\quad-\mathbf f\,]
$$

The minus sign comes from looking down the camera's local negative $Z$ axis. The code converts $Q$ to a unit quaternion. Applying the inverse quaternion to a world direction gives its camera components, the same operation as $Q^{\mathsf T}$ for this orthonormal matrix.

The planet artwork uses another rotation. A pole direction and initial prime meridian define a base pose, then a rotation through $\omega_{\rm body}\,t_{\rm MET}$ spins the texture. The Moon's mean near side is pinned toward Earth. These simplified spins leave the orbital centers fixed.

</details>

[Pitch program](src/flight/dynamics.ts) · [Steering logic](src/flight/mission.ts) · [Camera basis](src/flight/universe.ts) · [Planet orientation](src/flight/rotation.ts)


## Integration and prediction

To see the whole ascent, leave **MODE** at **STBY** with automatic guidance and full throttle. Open **Nav → NAV** for the ground track and **GNC → ASC** for the altitude and speed history.

| The forecast on the pad | History after reaching orbit |
| --- | --- |
| ![A dashed amber ground track begins at the Florida launch site and runs northeast.](docs/guide/track.jpg) | ![The blue height curve levels near 195 km while the green speed curve keeps rising.](docs/guide/ascent-plot.jpg) |

With the engine off, a single body supplies the acceleration $\mathbf g(\mathbf r)=-\mu\mathbf r/r^3$. The simulator uses **velocity Verlet**. Advance velocity by half a step, move the ship for a full step, then finish the velocity update with gravity evaluated at the new position.

$$
\begin{aligned}
\mathbf v_{1/2}&=\mathbf v_0+\tfrac12\Delta t\,\mathbf g(\mathbf r_0) \\
\mathbf r_1&=\mathbf r_0+\Delta t\,\mathbf v_{1/2} \\
\mathbf v_1&=\mathbf v_{1/2}+\tfrac12\Delta t\,\mathbf g(\mathbf r_1)
\end{aligned}
$$

During powered flight the integrator adds the same thrust-and-drag acceleration to both half steps of each slice. Gravity is recomputed at the new position. During a coast around another body, subtract that body's center first and add it back after the step.

<details>
<summary><strong>Derive the update and predict the effect of halving the step</strong></summary>

Assume smooth position-dependent gravity and a constant step. A Taylor expansion gives the displacement through second order. Write $\Delta\mathbf r=\mathbf r_1-\mathbf r_0$ and omit terms of order $\Delta t^3$ and higher.

$$
\begin{aligned}
\Delta\mathbf r&\approx\Delta t\,\mathbf v_0+\tfrac12\Delta t^2\mathbf g_0 \\
&=\Delta t\left(\mathbf v_0+\tfrac12\Delta t\,\mathbf g_0\right).
\end{aligned}
$$

The term in parentheses is the half-step velocity. For the velocity change, integrate gravity over the step using the trapezoidal rule.

$$
\mathbf v_1-\mathbf v_0\approx\frac{\Delta t}{2}(\mathbf g_0+\mathbf g_1).
$$

Split the sum into two half updates. Each local error scales as $\Delta t^3$, and a fixed interval contains a number of steps proportional to $1/\Delta t$. In the convergent regime the global error scales as $\Delta t^2$. Halving the step should reduce it by about four. This argument applies to the smooth gravity-only experiment below. Stage separation, control changes and changing drag introduce other errors during ascent.

</details>

### Forecasting the ground track

The dashed line comes from a copy of the vehicle state. The forecast holds current throttle demand and steering offsets fixed, steps by **0.25 s** and normally records a point every **5 s** for up to **540 s**. Automatic guidance and staging still run on the copy. The forecast stops early on impact or when an armed route gains altitude and clearance for transfer.

At time $t$ since liftoff, the subpoint is the point directly below the vehicle. Convert the inertial position to latitude and subtract Earth's rotation to obtain east-positive longitude.

$$
\begin{aligned}
\phi(t)&=\arcsin(z/r) \\
\alpha&=\operatorname{atan2}(y,x) \\
\theta(t)&=\theta_0+\omega t \\
\lambda(t)&=\operatorname{wrap}_{\pm\pi}(\alpha-\theta(t)).
\end{aligned}
$$

All angles in this expression are in radians. The code returns degrees. The unarmed pad forecast gives approximately **28.7330° N, 80.4617° W** at 100 s. The first live sample at or after 100 s is about **28.7324° N, 80.4624° W**. Small differences are expected from the different time steps and sampling instants.

[`coast` and the powered integrator](src/flight/dynamics.ts) · [`predict` and `subpoint`](src/flight/prediction.ts)

## Reading an orbit

**GNC → ORB** answers a conditional question. If only the current central body's gravity acted from this instant onward, which curve would the ship follow? That instantaneous curve is called the **osculating orbit**. Use position and velocity relative to the same center.

The two most informative quantities are specific orbital energy $\mathcal E$ and specific angular momentum $\mathbf H$. Here “specific” means per unit spacecraft mass.

$$
\begin{aligned}
\mathcal E &= \tfrac12 v^2-\frac{\mu}{r} \\
\mathbf H &= \mathbf r\times\mathbf v
\end{aligned}
$$

| Energy | Nonradial path and **ORB** readouts |
| --- | --- |
| Negative | An ellipse, including a circle. A closed orbit above the surface has two apsides and a period. |
| Zero | A parabola at the escape limit. There is no finite apoapsis or period. |
| Positive | A hyperbola. The display shows periapsis, **ESCAPE** and **UNBOUND**. |

A circular orbit requires $v_c^2/r=\mu/r^2$. Escape speed follows by setting $\mathcal E=0$. At 200 km above Earth's reference sphere the two speeds are **7.7885 km/s** and **11.0146 km/s**.

$$
v_c=\sqrt{\frac{\mu}{r}},\qquad v_{\rm esc}=\sqrt{\frac{2\mu}{r}}.
$$

For an ellipse with semimajor axis $a$, the period is $P=2\pi\sqrt{a^3/\mu}$. The reference parking orbit has a low point of **195.09 km**, a high point of **215.19 km**, eccentricity **0.001529** and period **5307.23 s**, or **01:28:27** on the [orbit screen](docs/guide/orbit.jpg).

![A full orbit varies between about 195 and 215 km in height. The return error after one period drops from 16.82 to 4.21, 1.05 and 0.26 km as the step count doubles.](docs/maths/orbit.svg)

The left plot uses 18,000 equal steps over one period. The right plot deliberately uses coarser steps to measure $\lVert\mathbf r(P)-\mathbf r(0)\rVert$. With 18,000 steps the return error is about **1.68 m**. This measures the numerical integration error against the same two-body model. Real-world prediction accuracy would also depend on the force model and initial state.

<details>
<summary><strong>Derive the eccentricity vector, conic equation and apsides</strong></summary>

Assume a central inverse-square force and nonzero angular momentum. Gravity points along $\mathbf r$, so $\dot{\mathbf H}=\mathbf r\times\mathbf g=0$. Consider the dimensionless vector

$$
\mathbf e=\frac{\mathbf v\times\mathbf H}{\mu}-\hat{\mathbf r}.
$$

It is constant under this force. To see why, expand $\mathbf g\times(\mathbf r\times\mathbf v)$ with the vector triple product.

$$
\frac{\mathbf g\times\mathbf H}{\mu}
=\frac{\mathbf v}{r}-\frac{\mathbf r(\mathbf r\cdot\mathbf v)}{r^3}
=\frac{d\hat{\mathbf r}}{dt}.
$$

The two derivatives in $\dot{\mathbf e}$ cancel. Let $e=\lVert\mathbf e\rVert$ and let $\nu$ be the angle from $\mathbf e$ to $\mathbf r$ in the orbital plane. Take the dot product with $\mathbf r$. The scalar triple product gives $\mathbf r\cdot(\mathbf v\times\mathbf H)=H^2$.

$$
\begin{aligned}
er\cos\nu&=\frac{H^2}{\mu}-r \\
p&=\frac{H^2}{\mu} \\
r(\nu)&=\frac{p}{1+e\cos\nu}.
\end{aligned}
$$

The smallest radius is $r_p=p/(1+e)$. For a bound orbit the largest is $r_a=p/(1-e)$. Subtract the body's radius from each to display heights. Inclination is $i=\arccos(H_z/H)$ relative to the ICRF equator. The orbit sampler uses the current radial direction as an angular origin for nearly circular orbits, where periapsis has no stable direction. It omits a radial trajectory with negligible angular momentum.

</details>

<details>
<summary><strong>Derive vis-viva and the period from the same invariants</strong></summary>

Square the eccentricity vector. Since $\mathbf v$ is perpendicular to $\mathbf H$, the squared cross product has magnitude $v^2H^2$. Expand the cross term with the same scalar triple product.

$$
\begin{aligned}
e^2 &= 1+\frac{v^2H^2}{\mu^2}-\frac{2H^2}{\mu r} \\
&= 1+\frac{2\mathcal E H^2}{\mu^2}.
\end{aligned}
$$

For an ellipse, $a=(r_p+r_a)/2=p/(1-e^2)$. Substitute $p=H^2/\mu$ to obtain $\mathcal E=-\mu/(2a)$. Equating this to the expression for specific energy gives the **vis-viva equation**.

$$
v^2=\mu\left(\frac{2}{r}-\frac{1}{a}\right).
$$

The radius sweeps area at rate $H/2$ because the small triangle traced in a time $dt$ has area $\lVert\mathbf r\times\mathbf v\rVert dt/2$. The ellipse has area $\pi ab$ with $b=a\sqrt{1-e^2}$. Divide the area by the sweep rate.

$$
P=\frac{2\pi ab}{H}=2\pi\sqrt{\frac{a^3}{\mu}}.
$$

One can recover the parking period directly from the screen. Add 6371 km to the average of the two apsis heights to get $a\approx6576.14$ km, then substitute Earth's $\mu_E$.

</details>

[Orbital elements and curve sampling](src/flight/dynamics.ts) · [Numerical regression tests](tests/dynamics.test.mjs) · [Back to questions](#choose-a-question)


## Routes and clearance

### A body and a fix are different points

The star map reports the distance to an object's **center**. The flight plan measures distance to a **fix** chosen beside the body. At the pad the Moon is about 386,202 km from the pilot and the lunar fix is about 386,258 km away. The fix itself is **6600 km from the lunar center**. A lateral offset changes the line-of-sight distance only slightly.

For a center $\mathbf c$, planned departure point $\mathbf p$ and reference up direction $\hat{\mathbf U}$, the standard route constructs a perpendicular plane. Here $\operatorname{unit}(\mathbf z)=\mathbf z/\lVert\mathbf z\rVert$ for a nonzero vector.

$$
\begin{aligned}
\hat{\mathbf d}&=\operatorname{unit}(\mathbf c-\mathbf p) \\
\hat{\mathbf s}&=\operatorname{unit}(\hat{\mathbf d}\times\hat{\mathbf U}) \\
\hat{\mathbf l}&=\hat{\mathbf s}\times\hat{\mathbf d}
\end{aligned}
$$

With side and lift weights $a,b$ and desired offset $D$, the fix is $\mathbf c+D\,\operatorname{unit}(a\hat{\mathbf s}+b\hat{\mathbf l})$. The weights choose the side of the body to pass. The normalization sets the offset length. For a newly selected catalog destination, the direct-course logic uses a lateral offset of up to five modeled radii, capped at 37% of the distance at selection.

<details>
<summary><strong>Check the Moon distances with the Pythagorean theorem</strong></summary>

For the first leg, the reference departure point is exactly the pad. The lateral displacement is perpendicular to the center direction, so if $d$ is the distance to the Moon's center and $L$ is the distance to the fix,

$$
\begin{aligned}
L^2 &= d^2+D^2 \\
L-d &= \frac{D^2}{L+d}.
\end{aligned}
$$

At $d=386201.75$ km and $D=6600$ km, the extra distance is only **56.39 km**. The rationalized expression on the second line also avoids subtracting two nearly equal lengths. After the ship moves, its current sightline need not be perpendicular to the original offset.

</details>

### Earth in the way

An armed drive normally becomes available at **100 km above the pad**. There is a second geometric test. The entire straight segment from the ship to the fix has to clear a sphere of radius $R_E+60$ km. A high vehicle can still have a blocked course.

![As the ship orbits, the minimum height along the Jupiter course rises from 650 km below Earth's surface to just above the 60 km safety buffer.](docs/maths/clearance.svg)

Let $\mathbf p$ be the geocentric ship position and $\mathbf d=\mathbf f_{\rm fix}-\mathbf p$. The closest point to Earth's center on the finite segment has parameter $u_*$.

$$
\begin{aligned}
u_*&=\operatorname{clamp}\left(-\frac{\mathbf p\cdot\mathbf d}{\mathbf d\cdot\mathbf d},0,1\right) \\
h_{\min}&=\lVert\mathbf p+u_*\mathbf d\rVert-R_E .
\end{aligned}
$$

For a direct Jupiter departure, [DRV shows OCCULTED](docs/guide/occulted.jpg) even with the vehicle safely in orbit. At the start of the wait $h_{\min}\approx-650.47$ km. After 329 mission seconds it is **59.66 km**. At 330 s it reaches **60.95 km** and the drive can start aligning. At the 120× waiting rate these 330 s take **2.75 flight seconds**.

<details>
<summary><strong>Minimize the distance on the segment and explain the clamp</strong></summary>

Minimize the squared distance instead of the distance. The square root is increasing for nonnegative arguments, so this has the same minimizer.

$$
\begin{aligned}
F(u)&=\lVert\mathbf p+u\mathbf d\rVert^2 \\
&=p^2+2u\,\mathbf p\cdot\mathbf d+u^2d^2 \\
F'(u)&=2(\mathbf p\cdot\mathbf d+u\,d^2).
\end{aligned}
$$

For distinct endpoints $F''=2\lVert\mathbf d\rVert^2>0$. Setting $F'=0$ gives the closest point on the infinite line. If it lies behind the ship or beyond the destination, the nearest endpoint wins. Clamping to $[0,1]$ handles both cases. The code guards the denominator near zero and compares squared distances directly.

</details>

[Standard fixes](src/flight/universe.ts) · [`selectBody`, `earthObstructs` and `engage`](src/flight/mission.ts) · [Fly the Jupiter exercise](GUIDES.md#star-map)


## Field transfers

The faster-than-light drive is a **fictional rule for moving along a selected track**. It makes a lunar transfer and a journey to Andromeda playable in one session. During cruise the stored inertial velocity and the field's transport velocity have separate meanings. **GNC → ATT → DRIFT** shows the velocity retained if the pilot cuts the field. **VEC** shows the field velocity during transit.

### From alignment to motion

During alignment the ship coasts. Charge rises at $0.55$ per flight second while the pointing error is below $5^\circ$ and falls at $0.35$ per second otherwise. It is clamped between zero and one. At perfect lock, empty to full takes about $1/0.55=1.82$ flight seconds. Falling below 99 km during alignment or losing clearance interrupts the attempt.

During cruise let $s$ be field distance already flown, $D$ the current distance to the fix, $A$ and $B$ the leg's departure and approach length scales, and $u$ the throttle fraction. For pointing error $\epsilon$ in degrees, the steering factor is $g=1-0.93S(5,36,\epsilon)$. The advance over one step is

$$
\begin{aligned}
v_{\rm field}&=k u g\min(s+A,D+B) \\
\Delta s&=\min(D,v_{\rm field}\,\Delta t).
\end{aligned}
$$

The field first speeds up with distance flown, then slows down with distance remaining. A positive $A$ gets the ship moving from rest. A positive $B$ allows it to reach the fix in finite time. Automatic guidance follows the current line to the fix. Manual steering uses the cabin's forward direction. Errors above $38^\circ$ cut the field.

![The Saturn leg plotted against distance and time. Speed rises and falls almost linearly with distance. On a logarithmic speed axis, the time history shows an exponential rise followed by an exponential decline.](docs/maths/transfer.svg)

### Where the rate constant comes from

At the start of a leg the simulator records a length $L$ and a nominal full-route time $T$. Put $H=(L+A+B)/2$. The rate constant has units of inverse seconds.

$$
k=\frac{1}{T}\ln\left(\frac{H^2}{AB}\right)
$$

On the Saturn leg $L\approx1.562766\times10^9$ km, $A=12{,}500$ km, $B=520{,}000$ km and $T=22$ s. The result is $k\approx0.834489$ s⁻¹. The ship passes light speed after roughly **4.05 s** of cruise and peaks near **2169 c** in the sampled run.

<details>
<summary><strong>Integrate the two speed branches and solve for k</strong></summary>

Consider the ideal continuous straight track at full throttle with a perfect lock. Assume the ship starts at $s=0$, stays on the line so that $D=L-s$, and travels all the way to the fix. For the standard legs the switch point lies inside the interval.

$$
\frac{ds}{dt}=k\min(s+A,L-s+B).
$$

Equate the two arguments to find $s_*=(L+B-A)/2$. At this point $s_*+A=L-s_*+B=H$. Integrating $dt=ds/v$ over each part gives

$$
\begin{aligned}
kT_1&=\int_0^{s_*}\frac{ds}{s+A}=\ln\frac{H}{A} \\
kT_2&=\int_{s_*}^{L}\frac{ds}{L-s+B}=\ln\frac{H}{B}.
\end{aligned}
$$

Use $T=T_1+T_2$ and combine the two logarithms. Rearranging gives the rate above. On the first branch $s+A=Ae^{kt}$, so a straight line against distance appears as exponential growth against time. The second branch has exponential decay. At a fixed nonzero throttle $u$, the ideal travel time scales by $1/u$.

</details>

### Why APPROACH can be shorter than the leg time

The transfer hands the ship to a flyby or a survey before it reaches the fix. For a body with fix offset $D_f$, the handoff range is the larger of the configured arrival range and $2.6D_f$. On the Saturn leg this is **904,800 km from the fix**. At the start of cruise, the continuous ETA is **20.7921 s** and the stepped simulator enters the pass after **20.8167 s**. The whole leg also includes alignment and the pass itself.

<details>
<summary><strong>Derive the live ETA on either side of the speed peak</strong></summary>

Assume steady throttle, perfect pointing and a straight remaining path. Define $a=s+A$, $b=D+B$, and let $W=\max(0,D-D_{\rm handoff})$ be the length still to fly before the next phase. For an additional distance $x$, the two speed factors become $a+x$ and $b-x$. Their crossing inside the remaining interval is

$$
z=\operatorname{clamp}\left(\frac{b-a}{2},0,W\right).
$$

Integrate to $z$ on the rising branch and from $z$ to $W$ on the falling branch.

$$
\begin{aligned}
I_1&=\ln(1+z/a) \\
I_2&=\ln\frac{b-z}{b-W} \\
t_{\rm ETA}&=\frac{I_1+I_2}{ku}.
\end{aligned}
$$

After the speed peak, $z=0$ and the first term disappears. If handoff comes before the peak, $z=W$ and the second term disappears. The implementation uses `Math.log1p` for the first term so a very small ratio can retain precision. Zero throttle gives no finite ETA.

The code sets $k$ when alignment starts. The vehicle coasts during alignment, so its range can change before field engagement. Discrete steps, manual pointing and future throttle changes also affect observed arrival times.

</details>

[`beginLeg`, `transfer` and `timeToApproach`](src/flight/mission.ts) · [Leg constants](src/flight/universe.ts) · [Transfer instruments](docs/guide/transfer.jpg)

## Hyperbolic flybys

The Moon, Saturn and Ross 248 use local two-body passes on the standard route. The drive supplies a new entry velocity and the simulator holds the body center fixed. During the encounter the ship follows a Kepler hyperbola with eccentricity $e=3.8$. The same solver handles other Solar System targets with a gravitational parameter. Ross 248 uses an assumed mass of 0.13 solar masses.

![Saturn and the flown hyperbolic arc at the same scale in the encounter plane. The closest point is 348,000 km from the center. Equally timed markers spread farther apart near periapsis.](docs/maths/flyby.svg)

The solver takes the desired center offset and caps it at 98.5% of the entry range to keep periapsis inside the entry radius. The table gives the default route's measurements rounded for display.

| Body | Radius / height at PE (km) | Speed at PE (km/s) |
| --- | ---: | ---: |
| Moon | 6,600 / 4,862.6 | 1.8883 |
| Saturn | 348,000 / 287,732 | 22.8762 |
| Ross 248 | 650,000 / 538,700 | 356.9369 |

### Recovering the Saturn speed

For a hyperbola, use the positive length $a_h=r_p/(e-1)$. The **signed** semimajor axis in the vis-viva convention is $-a_h$. This explains the plus sign in the formula from the opening screenshot.

$$
\begin{aligned}
v^2 &= \mu\left(\frac{2}{r}+\frac{1}{a_h}\right) \\
v_p &= \sqrt{\frac{\mu(1+e)}{r_p}} .
\end{aligned}
$$

<details>
<summary><strong>Derive both velocities directly from energy and periapsis</strong></summary>

For a central force, $p=H^2/\mu$ and $r_p=p/(1+e)$. At periapsis the radial velocity vanishes, so $H=r_pv_p$. Substituting gives

$$
r_p^2 v_p^2=\mu r_p(1+e).
$$

Cancel one $r_p$ to obtain the periapsis speed. Evaluate the specific energy there.

$$
\begin{aligned}
\mathcal E&=\tfrac12 v_p^2-\frac{\mu}{r_p} \\
&=\frac{\mu(e-1)}{2r_p}=\frac{\mu}{2a_h}>0.
\end{aligned}
$$

At any other point $\tfrac12v^2-\mu/r$ equals the same energy. Solve for $v^2$ and substitute $1/a_h=(e-1)/r_p$. For Saturn $a_h\approx124285.71$ km. At the pictured range of 349,887 km, this gives **22.85044 km/s**.

</details>

### Finding the ship at a specified time

A geometric curve alone cannot tell the renderer when the ship passes a given point. The implementation solves for a parameter $H_a$ called the **hyperbolic anomaly**. With $n=\sqrt{\mu/a_h^3}$ and time measured from entry, the mean anomaly grows at a constant rate.

$$
\begin{aligned}
M(t)&=M_0+nt \\
e\sinh H_a-H_a&=M(t)
\end{aligned}
$$

In the encounter plane let $x$ point toward periapsis and $y$ point along the velocity there. The center of the body is the origin. Once $H_a$ is known,

$$
\begin{aligned}
x&=a_h(e-\cosh H_a) \\
y&=a_h\sqrt{e^2-1}\sinh H_a \\
r&=a_h(e\cosh H_a-1).
\end{aligned}
$$

<details>
<summary><strong>Derive hyperbolic Kepler time from swept area</strong></summary>

Square $x$ and $y$ and use $\cosh^2 H_a-\sinh^2 H_a=1$ to recover the positive radius above. Write $b_h=a_h\sqrt{e^2-1}$. The angular momentum per unit mass is the signed area rate multiplied by two.

$$
\begin{aligned}
H&=x\dot y-y\dot x \\
&=a_h b_h(e\cosh H_a-1)\dot H_a.
\end{aligned}
$$

From $H^2=\mu r_p(1+e)$ and $r_p=a_h(e-1)$ we obtain $H/(a_h b_h)=\sqrt{\mu/a_h^3}=n$. Therefore

$$
(e\cosh H_a-1)\,dH_a=n\,dt.
$$

Integrating from the entry point gives $e\sinh H_a-H_a=M_0+nt$. The incoming branch has negative anomaly, so the entry radius $r_0$ selects

$$
H_{a,0}=-\operatorname{acosh}\left(\frac{r_0/a_h+1}{e}\right).
$$

Evaluate the left side of the time equation there to obtain $M_0$. Periapsis occurs at $H_a=0$, so its time from entry is $-M_0/n$. The code ends the outgoing segment at radius $1.65r_p$. It divides the resulting physical duration by 12.5 s to get the pass multiplier at base rate 1×.

</details>

<details>
<summary><strong>Derive the Newton update, velocity and orientation in 3D</strong></summary>

At a given time define $F(H_a)=e\sinh H_a-H_a-M$. The tangent line at the current estimate intersects zero at $H_a-F/F'$. Since $e>1$, the derivative $e\cosh H_a-1$ is always positive.

$$
\begin{aligned}
F'(H_a)&=e\cosh H_a-1 \\
H_{a,j+1}&=H_{a,j}-\frac{F(H_{a,j})}{F'(H_{a,j})}.
\end{aligned}
$$

The solver starts at $\operatorname{asinh}(M/e)$, takes at most seven updates and stops early when the correction magnitude is below $10^{-13}$. Differentiate the time equation and the two coordinates.

$$
\begin{aligned}
\dot H_a&=\frac{n}{e\cosh H_a-1} \\
\dot x&=-a_h\sinh H_a\,\dot H_a \\
\dot y&=a_h\sqrt{e^2-1}\cosh H_a\,\dot H_a .
\end{aligned}
$$

Finally let $\mathbf u$ be the unit vector from the body center to the entry point. Project the requested offset perpendicular to $\mathbf u$ and normalize it to get $\mathbf w$. A fallback perpendicular handles nearly parallel inputs. Let $X=x_0/r_0$ and $Y=y_0/r_0$ at entry. The encounter basis is

$$
\begin{aligned}
\mathbf P &= X\mathbf u-Y\mathbf w \\
\mathbf Q &= Y\mathbf u+X\mathbf w.
\end{aligned}
$$

Because $X^2+Y^2=1$, $x_0\mathbf P+y_0\mathbf Q=r_0\mathbf u$. The first computed point matches the incoming position. At later times the offset is $x\mathbf P+y\mathbf Q$ and velocity is $\dot x\mathbf P+\dot y\mathbf Q$. Energy and angular momentum are conserved **within the local pass**. The field changes the velocity at handoff.

</details>

[`Encounter` and gravitational parameters](src/flight/encounter.ts) · [Phase transitions](src/flight/mission.ts) · [Pass conservation checks](tests/dynamics.test.mjs)


## Leaving the Local Group

### Andromeda and the outbound course

A survey of a galaxy stays under field control. The game interpolates from the survey entry $\mathbf p_0$ to its fix $\mathbf p_1$ over 8.8 flight seconds. This also applies to selected stars without a local gravitational parameter. Let $u$ be elapsed survey time divided by 8.8 s and clipped to $[0,1]$.

$$
\begin{aligned}
w(u)&=1-(1-u)^{1.65} \\
\mathbf p(u)&=(1-w)\mathbf p_0+w\mathbf p_1.
\end{aligned}
$$

Since $w'(u)=1.65(1-u)^{0.65}$, the interpolation slows toward the end. The displayed speed is the distance between consecutive samples divided by the step time. The survey supplies a designed approach to a large object. It makes no estimate of the mass distribution inside a galaxy.

### One ship, two distance readings

The last leg heads from the Andromeda survey fix toward the catalog direction of KKH98 as seen from that fix. The game's **5 Mly** limit is a sphere centered at the midpoint $\mathbf G$ of the Milky Way and Andromeda centers. It is a mission convention. Membership of the actual Local Group has no sharp spherical boundary.

![A central section of the exit sphere shows the outbound route. The last two flight samples fall 110.5 light-years inside and 99.8 light-years outside the limit.](docs/maths/exit.svg)

Compute the two readouts with different origins. The world coordinate origin is Earth.

$$
\begin{aligned}
\mathbf G&=\tfrac12(\mathbf r_{\rm MW}+\mathbf r_{\rm M31}) \\
d_{\rm group}&=\lVert\mathbf r_{\rm ship}-\mathbf G\rVert \\
d_{\rm Earth}&=\lVert\mathbf r_{\rm ship}\rVert .
\end{aligned}
$$

The simulation completes on the first field step with $d_{\rm group}\ge5$ Mly. In the default run this sample is **5,000,099.8 ly from the midpoint** and **6,242,971.4 ly from Earth**. The latter rounds to **6.243 Mly** on **NAV**.

<details>
<summary><strong>Find the outbound intersection and explain the extra 100 light-years</strong></summary>

Let $\mathbf s$ be the Andromeda fix, $\mathbf n$ the unit vector from there toward KKH98, $\mathbf q=\mathbf s-\mathbf G$ and $R=5$ Mly. Express all lengths in the same units. The ray is $\mathbf s+\ell\mathbf n$ with $\ell\ge0$. At the boundary,

$$
\lVert\mathbf q+\ell\mathbf n\rVert^2=R^2 .
$$

Use $\mathbf n\cdot\mathbf n=1$ and set $b=\mathbf q\cdot\mathbf n$. Expanding the square gives

$$
\ell^2+2b\ell+\lVert\mathbf q\rVert^2-R^2=0.
$$

The start is inside the sphere, so the larger root gives the forward crossing.

$$
\ell_*=-b+\sqrt{b^2+R^2-\lVert\mathbf q\rVert^2}.
$$

Here $\lVert\mathbf q\rVert\approx1.288546$ Mly and $b\approx1.242783$ Mly. The ray crosses after about **3.745620 Mly**. The planned fix is another 100 ly along the ray. The simulation tests the actual radius after each discrete step and stops as soon as the threshold is met. The extra distance is along a slightly oblique ray, so an extra 100 ly of travel gives just under 100 ly of radial increase.

</details>

| Flight result | Boundary readout |
| --- | --- |
| ![Transfer drive safe with the speed gauge at zero, peak field speed 40.86 trillion c and peak load 4.01 g.](docs/guide/summary.jpg) | ![The navigation display reports mission complete with the ship at the 5 Mly limit and 6.243 Mly from Earth.](docs/guide/exit.jpg) |

[Outbound geometry](src/flight/universe.ts) · [Final step and survey motion](src/flight/mission.ts) · [Full Local Group chart](docs/guide/boundary.jpg)

## From space to pixels

The window and the star map use the same celestial positions. The window shows **directions** as seen by the pilot. The map shows **projected separations** with a scale bar. Place two points at the same height but at different depths to see the difference.

![A perspective camera gives the farther point half the screen height at twice the depth. In the orthographic star map the two projected points coincide.](docs/maths/projection.svg)

### The cockpit window

Subtract the observer position from an object position. Apply the inverse [camera rotation](#steering-toward-a-fix) to obtain local coordinates $(X,Y,Z)$. A point in front of the camera has depth $d=-Z>0$. For viewport width $W$, height $H$, vertical field of view $\theta$ and vertical optical center $y_0$,

$$
\begin{aligned}
f_{\rm px}&=\frac{H}{2\tan(\theta/2)} \\
x_{\rm px}&=\frac{W}{2}+f_{\rm px}\frac{X}{d} \\
y_{\rm px}&=y_0-f_{\rm px}\frac{Y}{d}.
\end{aligned}
$$

Screen coordinates grow downward, giving the minus sign. The cockpit moves the optical center above the middle of the screen to keep the view clear of the instruments. In a 1440 × 900 viewport with the field effect off, $\tan(\theta/2)=0.63$ and the focal length is about **714.3 CSS pixels**.

<details>
<summary><strong>Derive perspective and estimate Saturn's size in the window</strong></summary>

Intersect the ray $\lambda(X,Y,-d)$ with a virtual screen at local $Z=-f_{\rm px}$. This gives $\lambda=f_{\rm px}/d$ and the two screen offsets above. The top of a centered view lies at $H/2=f_{\rm px}\tan(\theta/2)$. Shifting the optical center later changes where this projection lands.

For a sphere with radius $R$ at center distance $D>R$, a line from the eye to its limb is tangent. The radius to that point is perpendicular to the line, so the apparent angular radius satisfies $\sin\alpha=R/D$. For a sphere centered on the optical axis the screen radius follows from the same right triangle.

$$
\begin{aligned}
2\alpha&=2\arcsin(R/D) \\
r_{\rm px}&=f_{\rm px}\tan\alpha \\
&=\frac{f_{\rm px}R}{\sqrt{D^2-R^2}} .
\end{aligned}
$$

At the opening screenshot's range, $2\arcsin(60268/349887)\approx19.84^\circ$. A centered spherical globe would have image radius $f_{\rm px}\tan\alpha\approx124.9$ px. The actual artwork flattens Saturn's polar radius by a factor of 0.902 and adds rings from 1.22 to 2.32 equatorial radii.

</details>

### The star map

Choose a chart origin $\mathbf o$, horizontal and vertical unit axes $\mathbf a,\mathbf b$ and a scale $k$ in pixels per km. The map takes dot products with the axes.

$$
\begin{aligned}
x_{\rm map}&=W/2+k(\mathbf r-\mathbf o)\cdot\mathbf a \\
y_{\rm map}&=H/2-k(\mathbf r-\mathbf o)\cdot\mathbf b .
\end{aligned}
$$

There is no division by depth. The map can rotate to reveal points that overlap in one view. For the chart's selected radius $R_{\rm chart}$ and zoom $z$, the code uses $k=\min(0.43W,0.40H)z/R_{\rm chart}$. The scale bar changes its physical interval in powers of two as zoom changes. Markers are deliberately enlarged.

[Inspect the Solar System chart](docs/guide/jupiter-map.jpg) · [Projection code](src/ui/atlas.ts) · [Camera and field of view](src/render/world.ts)

### Keeping small details at enormous distances

At roughly $5.9\times10^{19}$ km from Earth, adjacent representable 64-bit floating-point values around that **scalar magnitude** are already 8192 km apart. A single 32-bit value at the same magnitude would have a spacing of about $4.4\times10^{12}$ km. The exact spacing of each stored coordinate depends on its own size.

The simulator keeps world coordinates in JavaScript numbers. For a globe, it first subtracts the observer, then places the globe center 300 rendering units away along the resulting unit direction. It scales the globe radius to $300R/D$. This preserves the ratio $R/D$ used for angular size. Galaxy disks use a similar scale at 1700 units. Stellar point data use their own parsec or megaparsec coordinates and subtract an observer in the matching units.

<details>
<summary><strong>Derive the floating-point spacing and the limit of recentering</strong></summary>

A binary floating-point number with $p$ significant bits in $[2^j,2^{j+1})$ has a spacing of $2^{j-(p-1)}$. At this distance $j=65$.

$$
\begin{aligned}
\Delta_{64}&=2^{65-52}=8192\ \mathrm{km} \\
\Delta_{32}&=2^{65-23}=2^{42}\ \mathrm{km}.
\end{aligned}
$$

Subtracting the observer before reducing precision keeps more useful local detail. It cannot recover bits already lost in the original world coordinates. This matters when considering small objects very far from the coordinate origin. The large survey offsets in the game are far larger than this spacing.

</details>

[Observer-relative globe and star layers](src/render/space.ts) · [Catalog shader](src/render/shaders/catalog.vert.glsl)


## The horizon and shadows

From an eye height $h$ above a spherical Earth, the line of sight to the horizon touches the sphere at a right angle to the radius. Its length $L$ follows from the Pythagorean theorem.

$$
\begin{aligned}
L^2&=(R_E+h)^2-R_E^2 \\
L&=\sqrt{h(2R_E+h)}.
\end{aligned}
$$

At the initial cabin height of **85 m**, the ideal horizon is **32.91 km** away along the sightline. At 100 km above the sphere it is **1133.23 km** away. These are straight-line distances for a sphere with no refraction or terrain.

![A radius is perpendicular to the horizon ray. The logarithmic plot shows how line-of-sight distance grows with eye height.](docs/maths/horizon.svg)

### Which pixels belong to Earth?

The sky shader reconstructs a world ray for each pixel using the inverse projection and camera rotation. Let $\mathbf d$ be the unit ray, $\mathbf e$ the unit direction to Earth's center, and $D=R_E+h$. Write $c_\theta=\mathbf d\cdot\mathbf e$ and $s_\theta=\lVert\mathbf d\times\mathbf e\rVert$. The nearest point on the infinite line is $D s_\theta$ from the center. A visible Earth pixel satisfies both tests

$$
c_\theta>0,\qquad s_\theta<R_E/D .
$$

The dot product excludes rays facing away from Earth. The cross product supplies the perpendicular distance. This same angular test hides distant stars behind Earth. The [flight clearance test](#earth-in-the-way) instead uses the finite segment to a fix and includes a 60 km buffer.

<details>
<summary><strong>Derive the stable ray–sphere intersection used for ground textures</strong></summary>

Place the eye at the origin and Earth at $D\mathbf e$. A point $\ell\mathbf d$ on the ray lies on the sphere when

$$
\begin{aligned}
\lVert\ell\mathbf d-D\mathbf e\rVert^2&=R_E^2 \\
\ell^2-2Dc_\theta\ell+D^2-R_E^2&=0 .
\end{aligned}
$$

For a hit, define $g=\sqrt{1-(Ds_\theta/R_E)^2}$. The smaller root $\ell=Dc_\theta-R_Eg$ gives the near intersection. Near the surface, a downward view subtracts two nearly equal large values. Multiply numerator and denominator by their sum.

$$
\begin{aligned}
\ell&=\frac{D^2 c_\theta^2-R_E^2 g^2}{Dc_\theta+R_Eg} \\
&=\frac{D^2-R_E^2}{Dc_\theta+R_Eg} \\
&=\frac{h(2R_E+h)}{Dc_\theta+R_Eg}.
\end{aligned}
$$

For a ray straight down, $c_\theta=g=1$ and $\ell=h$. At tangency $g=0$ and the distance reduces to the horizon formula. The shader adds numerical guards to the square root and denominator.

The surface normal is $\mathbf n=(\ell\mathbf d-D\mathbf e)/R_E$. Longitude and latitude from this normal select the Earth texture. Near the pad, projections onto local east and north locate the same point in the 2.5 km, 18 km and 110 km imagery layers.

</details>

### Light, atmosphere and rings

A surface facing the Sun has a positive dot product between its normal $\mathbf n$ and the unit light direction $\mathbf l$. The generic planet shader uses $\max(0,\mathbf n\cdot\mathbf l)^{0.58}$ for a softened day side. A cubic in $1-\max(0,\mathbf n\cdot\mathbf v)$ brightens the limb, where $\mathbf v$ points toward the viewer. These are artistic brightness functions.

On Earth the shader blends day and night, uses a reflected ray for water glints and attenuates the upper atmospheric rim with a factor $e^{-h_{\rm edge}/14.3}$ for positive edge heights in km. The visual 14.3 km scale belongs to the rendered glow. Aerodynamic drag uses the separate [density table](#air-density-and-drag).

<details>
<summary><strong>Derive a ring shadow and the planet's shadow on its rings</strong></summary>

Use coordinates centered on Saturn in units of its equatorial radius. Let $\mathbf k$ be the ring plane's normal. The ring plane satisfies $\mathbf k\cdot\mathbf x=0$. A ray from a surface sample $\mathbf p$ toward the Sun is $\mathbf p+t\mathbf l$. Substitution gives

$$
t=-\frac{\mathbf k\cdot\mathbf p}{\mathbf k\cdot\mathbf l}.
$$

A positive $t$ with $\lVert\mathbf p+t\mathbf l\rVert$ inside the chosen annulus means the ray passes through ring material. The shader approximates the surface sample by the normal, adds a small denominator bias near parallel directions and softens the edges of the band.

For the opposite shadow, use a point $\mathbf p$ on the rings. It lies behind Saturn when $\mathbf p\cdot\mathbf l<0$. Remove its component parallel to sunlight.

$$
\mathbf p_\perp=\mathbf p-(\mathbf p\cdot\mathbf l)\mathbf l.
$$

The length $\lVert\mathbf p_\perp\rVert$ is the distance from the light ray to the center. A value below one puts the sample inside a spherical shadow. The shader blends across the boundary. In both directions the construction reuses the same projection that determines whether Earth blocks a course.

</details>

[Earth and sky shader](src/render/shaders/sky.frag.glsl) · [Planet shading](src/render/shaders/planet.frag.glsl) · [Saturn's rings](src/render/shaders/rings.frag.glsl) · [Imagery credits](docs/ART.md)

## The responsive cockpit

### Button travel, steering and throttle

A switch or actuator has a target value $x_*$ and a current value $x$. For response rate $k$ in s⁻¹ the simulator uses

$$
x_{\rm next}=x+(x_*-x)(1-e^{-k\Delta t}).
$$

After one time constant $1/k$, about 63.2% of the change is complete. The same expression appears in mechanical movement, steering and propulsion. The input clocks and rates differ.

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

For a fixed target, assume $\dot x=k(x_*-x)$. The residual $e=x-x_*$ then satisfies $\dot e=-ke$. Separating variables gives $e(t+\Delta t)=e(t)e^{-k\Delta t}$. Substitute $x-x_*$ back into this expression to get the update.

For two successive intervals with the same target,

$$
e^{-k\Delta t_1}e^{-k\Delta t_2}=e^{-k(\Delta t_1+\Delta t_2)}.
$$

This explains why the scalar response to a held target depends on total elapsed update time. Applying a fixed fraction per rendered frame would tie the response to the display refresh rate. Real inputs can change during a frame, and the hardware update cap still applies.

The relief valve uses the same idea. Starting at 315 kPa, pressure decays toward 160 kPa at rate 0.49 s⁻¹ during three simulated seconds. The model vents 0.17 kg for every kPa lost, then restores pressure toward 315 kPa at rate 0.18 s⁻¹.

$$
\begin{aligned}
P(3)&=160+155e^{-0.49\cdot3} \\
&\approx195.64\ \mathrm{kPa} \\
\Delta m&=0.17(315-P(3)) \\
&\approx20.29\ \mathrm{kg}.
\end{aligned}
$$

This example assumes enough fuel in the active stage. The constants define a simplified tank response.

</details>

### Fitting the displays to the panel

The three display surfaces sit in slightly different quadrilaterals. **Bilinear interpolation** maps texture coordinates $(u,v)$ in the unit square to each panel. With $v=0$ at the bottom and $v=1$ at the top, first interpolate along each horizontal edge and then between the resulting points.

$$
\begin{aligned}
B(u)&=(1-u)B_L+uB_R \\
T(u)&=(1-u)T_L+uT_R \\
P(u,v)&=(1-v)B(u)+vT(u).
\end{aligned}
$$

At $(0.5,0.5)$ the point is the average of the four corners. The mesh then assigns depth to the recessed screen. A separate transform maps the 1672 × 941 reference artwork to the viewport so the physical controls and pointer regions remain aligned as the console pans.

### Turning pressure into sound

Sound comes from oscillators and filtered noise. Let $u_{\rm flow}=\operatorname{clamp}(q_{\rm kPa}/32,0,1)$ and $w=S(0.18,6,v/c)$. The airflow band-pass filter targets a frequency in hertz of

$$
f_{\rm air}=494+1042u_{\rm flow}+621w .
$$

On the pad, $f_{\rm air}=494$ Hz. Near Max Q, airflow saturates and $v/c$ is tiny, so the target is **1536 Hz**. The audio engine eases toward that value. A mechanical click combines two short filtered noise bursts with exponential decay. The audible field sounds and the streaks in the window are effects driven by simulation state.

[Hardware motion](src/render/hardware.ts) · [Control mapping](src/ui/controls.ts) · [Cockpit mesh](src/render/cockpit.ts) · [Tank pressure](src/flight/dynamics.ts) · [Audio synthesis](src/flight/audio.ts)


## Flight experiments

These exercises use the cockpit controls. Start a fresh mission for each one. Use [the illustrated pilot's guide](GUIDES.md) to locate a station or follow the [three launch steps](GUIDES.md#quick-start).

| Try this and predict the outcome | Check the result |
| --- | --- |
| On the pad, tap **ECI VEL** on **ATT**. How fast does the launch site travel around Earth's axis? | About 408 m/s. Return to **SPEED** and read 0 m/s. |
| Launch at full throttle in **AUTO**. Watch **ENG** and later **SYS**. Will actual thrust stay at 100%? | Expect a first reduction near 32.17 kPa and a later reduction as mass falls. |
| Leave **MODE** at **STBY** and wait for **Coast**. Open **ORB**. Estimate the period from the mean of the two apsis heights plus Earth's radius. | About 88.45 mission minutes. Compare with **01:28:27**. |
| [Select Jupiter](GUIDES.md#star-map) before launch and arm the drive. Will a height of 100 km suffice for departure? | **OCCULTED** persists until orbital motion clears the ray. |
| During an aligned transfer, reduce throttle toward 50%. What happens to **APPROACH** for the same remaining path? | The ideal remaining time doubles at half throttle. The live value also changes while you move the control. |
| At Saturn, read **RANGE** on **ATT** and **ALTITUDE** on **NAV**. What should the difference be before and after periapsis? | About 60,268 km on both sides. Each screen rounds its value. |
| Finish the last leg and compare **NAV** with **MAP**. Which distance is measured from the middle of the Local Group? | The dashed 5 Mly limit uses the midpoint. **FROM EARTH** reads about 6.243 Mly. |

## Reproduce the figures

Use Node.js 22.18 or newer in the repository root. Install the locked dependencies with `npm ci` on a fresh checkout. Then run the following commands.

```sh
node scripts/maths.mjs --check
npm test
```

The [figure script](scripts/maths.mjs) runs the actual flight model without a browser. It flies a parking orbit, a Jupiter diversion and the five-leg mission with neutral inputs and automatic timing. It prints measurements, checks several independent calculations and compares the ten SVGs against the committed files. Run `node scripts/maths.mjs` without `--check` to regenerate them after a deliberate model change.

The timing table below uses elapsed flight seconds since the start of the five-second countdown at 1×, with no pauses. **MET** begins at liftoff and follows the phase-dependent clock. A value shown in the cockpit may differ slightly because the instruments refresh less often than the simulation steps.

| Event | At 1× | MET |
| --- | ---: | ---: |
| Align at 100 km | 35.32 s | 00:02:50 |
| Moon pass begins | 53.15 s | 00:03:08 |
| Saturn pass begins | 90.83 s | 04:25:03 |
| Ross 248 pass begins | 137.13 s | 23:24:45 |
| Andromeda survey begins | 188.14 s | 25:40:42 |
| Local Group cleared | 218.74 s | 25:41:13 |

**Figure sources.** The SVGs in [docs/maths](docs/maths) are original diagrams and plots generated from this project's geometry, equations and simulated samples. Figures 1 and 8 are geometric constructions. Figure 9 includes a schematic cross-section. Figure 10 compares mathematical response functions. The other plots use flight or coast data. The cockpit images are existing in-game captures from [the pilot's guide](GUIDES.md). [Data provenance](docs/DATA.md) and [art credits](docs/ART.md) describe the underlying catalogs, imagery and licenses.

[Back to the Saturn example](#the-saturn-example) · [Choose a question](#choose-a-question) · [Project overview](README.md)
