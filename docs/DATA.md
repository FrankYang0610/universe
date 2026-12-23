# Sky and map data

The sky, trajectory, star map and course selector share a geocentric Cartesian frame in kilometres. Its axes are parallel to the International Celestial Reference Frame. Positive X points to 0 h right ascension, positive Y to 6 h and positive Z to the north celestial pole. Star and galaxy distances are converted from parsecs, with the geocentric Sun vector added to heliocentric positions. The renderer subtracts the observer before mapping large distances onto camera-centred layers. The map is an orthographic projection of the same positions. Each map view has a linear scale bar. Point diameters, light amplification and label placement are display choices.

## Solar neighbourhood

[Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) supplied geometric geocentric vectors in the ICRF reference plane at **2026-04-12 11:10:00 UTC**. The file `src/data/solar.json` preserves the Julian date, target IDs, ephemeris names, geometric positions in km and velocities in km/s for the Sun, Moon and eight other destinations including Pluto. Earth is the origin. All flights start at this reproducible configuration. The ephemeris is held fixed during play. The Earth rotates beneath the vehicle, and the planet artwork rotates about approximate IAU poles. Star proper motion, light-time, annual parallax from Earth's orbital motion, precession, planetary perturbations and cosmological expansion are outside this model.

The launch origin is LC-39A at 28.6084° N, 80.6042° W with a model cabin height of 85 m. The site is on a spherical Earth of radius 6,371 km. The Florida terrain uses local imagery described in [Art and attribution](ART.md). The vehicle, full panoramic forward cabin, service structures and weather are fictional. The forward cabin is horizon-stabilized during vertical ascent. The central attitude sphere tracks the thrust axis during launch and the cabin attitude in space.

[JPL astrodynamic parameters](https://ssd.jpl.nasa.gov/astro_par.html) provide the gravitational parameters for Earth, the Moon, the Sun and other planetary systems. The game uses each planet and its satellites as a single gravitational centre during a local encounter. The orientation coefficients come from the [NAIF generic planetary constants kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc). Only leading pole and linear rotation terms are used, with the older mean Mars pole approximation. The Moon keeps its near side facing Earth. Cloud patterns and colour maps do not track the simulated date.

## Stars

The [HYG Database v4.1](https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT) by David Nash, Astronexus, provides the 109,400 positions in `public/catalog/hyg.bin`. The build excludes the zero-distance origin and the 100,000 pc placeholder for unreliable distances. Every binary record contains five little-endian 32-bit floats representing J2000-equatorial X, Y and Z in parsecs, absolute magnitude and B−V colour index. Missing colour uses 0.65 for shading only. The named subset contains 460 entries with positions, identifiers and apparent magnitudes in `src/data/stars.json`. A shared name can refer to multiple HYG entries.

HYG and its adapted files are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The transformation filters rows, reduces the fields, recomputes Cartesian positions from the same right ascension, declination and distance fields used for navigation, and exports the named subset. This avoids discrepancies between the stored Cartesian and angular fields in some HYG records. See the shipped [catalogue notice](../public/catalog/NOTICE.txt).

A [NASA SVS celestial map](https://svs.gsfc.nasa.gov/4851/) supplies diffuse Milky Way light in the same right ascension and declination frame. Its intensity fades as the observer leaves the solar neighbourhood. The HYG sample is sparse outside the solar neighbourhood. Neither this map nor the star list represents every star in the Galaxy.

## Galaxies

The 144 rows in `src/data/galaxies.json` come from the [January 2021 Nearby Galaxies FITS catalogue](https://www.cadc-ccda.hia-iha.nrc-cnrc.gc.ca/files/vault/PANDAS/NearbyGals/NearbyGalaxies_Jan2021_PUBLIC.fits), described by [McConnachie 2012, AJ 144, 4](https://doi.org/10.1088/0004-6256/144/1/4). The build preserves names, right ascension in hours, declination in degrees and distance modulus. Distance in parsecs is 10 raised to the power of one plus one fifth of the modulus. Asterisks in object names are retained from the catalogue.

Two separate reference positions bring the nearby layer to 146 entries. The Milky Way centre uses the direction of Sagittarius A* and the [GRAVITY distance of 8,178 pc](https://doi.org/10.1051/0004-6361/201935656). Andromeda uses the [M31 entry in Watkins, Evans and van de Ven 2013](https://academic.oup.com/mnras/article/430/2/971/2891890) at 00 h 42 m 44.3 s, +41° 16′ 09″ and 779 kpc. The visible disc poses and radii are display approximations. The Local Group view includes foreground and background objects beyond the mission boundary.

The largest scale uses [Huchra et al. 2012, 2MASS Redshift Survey](https://heasarc.gsfc.nasa.gov/W3Browse/all/twomassrsc.html), from NASA HEASARC's TWOMASSRSC table. The game includes 43,332 rows with radial velocities above 700 km/s. Each binary record in `public/catalog/2mrs.bin` contains three little-endian float32 coordinates in megaparsecs and a corrected Ks magnitude. The projection estimates distance by dividing radial velocity by 70 km/s/Mpc. This low-redshift approximation is sensitive to peculiar velocities, especially at short distances. The 2MRS points provide context and are excluded from the course selector.

## Sagittarius A* and local gravity

The black hole and Milky Way center share one position. The radio direction is 17 h 45 m 40.032863 s, −29° 00′ 28.24260″ on J2000 axes at epoch 2020.0, from [Xu et al. 2022](https://arxiv.org/abs/2210.03390). We keep that direction fixed. The adopted distance of 8,178 pc and mass of 4.152 million solar masses come from the noise-model fit in [GRAVITY Collaboration 2019, Table 1](https://arxiv.org/pdf/1904.05721#page=4). The mass parameter is 4.152 million times the solar gravitational parameter, in km³/s². The simulated radius of 12,261,894 km is the Schwarzschild radius computed from that mass.

The flight solver uses a single spherical, nonrotating exterior in each local chart. The model excludes black hole spin, tidal disruption of the vessel, motion of the catalog centers, cosmological evolution and a self-consistent many-body gravitational field. The trajectory at eight Schwarzschild radii and the appearance of the accretion disk are choices for this simulation. The [equations and checks](../MATHS.md#general-relativity) explain the supported branch.

## Mission conventions

The six standard legs point to the Moon, Saturn, Ross 248, Sagittarius A*, M31 and an outbound point in the direction of KKH98. The last fix is synthetic. The [Local Group spans roughly ten million light-years](https://science.nasa.gov/earth/earth-observatory/the-galaxy-next-door/). The game declares departure at a radius of 5 million light-years from the geometric midpoint of the Milky Way and M31. This sphere is a gameplay threshold. Member galaxies do not lie on a sharp, spherical physical boundary.

The route list uses a nominal fix chosen for clearance. The active trajectory uses a calculated orbit entry position and velocity. The star map details show the distance from the vehicle to the object centre. The two values normally differ. Target positions, waypoint positions and flight histories are stored separately. The launch vehicle, ideal sustained 1 g engine, interpolated gravity near transfer endpoints, drive controls, automatic timing and encounter parameters are simulation conventions. The flight does not budget the energy of the interstellar engine or the handoffs between coordinate charts.

For gravity targets the nominal offset sets a periapsis radius and a side of approach. The selected radius multiplier, flyby eccentricities of 3.8 and 1.4, capture eccentricity of 1/3, entry and exit radii of 2.8 times periapsis for open passes and the release duration are design choices. Bodies with no modeled gravitational parameter have a prescribed survey drift of 60 km/s for stars or 2,400 km/s for galaxies. These are vehicle velocities in the simulation. The catalog positions remain fixed. See [arrival geometry and provenance](../MATHS.md#handoff-between-a-track-and-an-encounter).

The warp law prescribes [Alcubierre geometry](https://arxiv.org/abs/gr-qc/0009013). Its local stress-energy diagnostic uses the [CODATA gravitational constant](https://physics.nist.gov/cuu/pdf/wall_2022.pdf) in SI units. [The optics calculation](../MATHS.md#light-in-the-bubble) uses an instantaneous steady bubble. The local runtime asset `public/warp.bin` contains 385 × 229 samples with three unsigned little-endian 16-bit values per sample. These encode the source angle, log frequency ratio and inverse projection angle. This table is computed by [the project's integrator](../src/flight/warpLight.ts). Rebuild it with `node scripts/warp.mjs` or compare it with `node scripts/warp.mjs --check`.

## Rebuilding the catalogues

Use the exact source versions above. The preprocessing programs use Node.js built-ins. Horizons also requires curl and a network connection. The two catalogue conversions run offline once the inputs have been downloaded. The production game makes no requests to the data providers.

```sh
node scripts/horizons.mjs
node scripts/catalog.mjs /path/to/hygdata_v41.csv /path/to/NearbyGalaxies_Jan2021_PUBLIC.fits
node scripts/redshifts.mjs /path/to/twomassrsc.xml
npm test
```

The [HEASARC TAP query](https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=votable&MAXREC=50000&QUERY=SELECT%20ra%2Cdec%2Cradial_velocity%2Cks_mag_0%20FROM%20twomassrsc%20WHERE%20radial_velocity%3E700) returns a binary VOTable. The converter checks the column order and row layout before writing the position buffer. Provider revisions can change the exact catalogue contents. Review the diff and update sample counts and provenance together whenever a source changes.
