# Art and attribution

The cockpit, instrument symbology, gauges, original orbit emblem, window framing, rendered switchgear, navigation displays, metalwork and interaction design are specific to Universe by Frank. The [X-Plane desktop manual](https://www.x-plane.com/manuals/desktop/) informed the direct manipulation of physical controls. No game models, textures, sounds, logos or cockpit images were extracted from another simulator.

## Original imagery

Three original texture assets were produced with the built-in image generation tool. The following prompt briefs document the visual direction and intended use of the generated material. The meshes, glass displays, levers, switches, knobs, lamps and working key faces are rendered by the game at runtime.

### [Cockpit](../public/textures/cockpit.png)

Create a photorealistic wide landscape cockpit foreground with a transparent windshield. Use a centred pilot-eye view inside a single-seat experimental orbital vehicle. Keep the top 62 percent open, with thin heavy structural rails near the sides, detailed bolts, gasket seals and no HUD. Fill the lower edge with a matte graphite dashboard, fine pebbled stitching, a padded glare shield and three empty black multifunction displays. Use machined screw-mounted frames, small buttons on the sides and bottom, guarded red switches, knurled knobs and warm highlights from the right. No logos, people or exterior.

### [Gantry](../public/textures/gantry.png)

Create a tall, isolated launch gantry as a transparent portrait cutout. Use weathered vermilion diagonal bracing and off-white levels, exposed steel girders, catwalks, yellow rails, silver pipes, an elevator shaft, orange deck lights, red aviation lights and a folded arm to the right. Show the upper edge, leave the base below frame and light it with low morning sun. Keep gaps open between girders. Omit the sky, ground, rocket and logos.

### [Dawn sky](../public/textures/spaceport.png)

Create a wide flight-simulator environment photograph at Kennedy Space Center on launch morning, viewed from 85 metres up with a level sea horizon. Put warm honey sunlight in the right third, a deep clear blue sky fading to pale gold, scattered cumulus with peach edges and cool shadows, and thin high cirrus. Include distant coastal facilities and wetlands with documentary lighting. Leave out all interface elements and framing.

The renderer uses the atmospheric section above the horizon. Geographic imagery supplies the ground. Water, highlights, haze, steam, cloud transitions and beacon flashes are animated in shaders. The gantry projects onto a shaped service-bay mesh near the window. The surrounding tank farms, pipe racks, shelters and towers are instanced structures with approximate placement and static projected contact shadows. The site is an interpretation of the launch complex.

## Florida terrain

The three local ground images come from [USGS National Map NAIP aerial imagery](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer) through the ImageServer export endpoint. Each export uses EPSG:3857, RGB bands 0, 1 and 2, axis-aligned Web Mercator bounds and JPEG output. Small areas use tangent-plane scale corrected for the launch latitude. The mosaics are observations acquired at different times and do not depict the simulation epoch.

| File | Nominal span | Resolution | Web Mercator bounds in metres |
| --- | --- | --- | --- |
| [pad.jpg](../public/textures/pad.jpg) | 2.5 km | 3072 × 3072 | −8974242.331, 3324474.088, −8971394.668, 3327321.751 |
| [kennedy.jpg](../public/textures/kennedy.jpg) | 18 km | 3072 × 3072 | −8983070.088, 3315646.332, −8962566.912, 3336149.507 |
| [cape.jpg](../public/textures/cape.jpg) | 110 km | 2048 × 2048 | −9035467.092, 3263249.328, −8910169.908, 3388546.512 |

## Celestial imagery

| Local file | Source and treatment |
| --- | --- |
| `earth.jpg` | [NASA SVS 3615](https://svs.gsfc.nasa.gov/3615/), NASA/GSFC, Blue Marble data courtesy of Reto Stockli and the CPC cloud composite. Equirectangular Earth surface and ground track. |
| `moon.jpg` | [NASA CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), Ernie Wright, NASA/GSFC/Arizona State University. LROC lunar colour map centred on zero longitude. |
| `galactic-sky.webp` | [NASA SVS Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/), Ernie Wright and NASA/GSFC, including ESA/Gaia/DPAC. Celestial Milky Way map converted from EXR to display-ready WebP. Right ascension increases to the left. |
| `andromeda.webp` | [NASA WISE PIA12832](https://science.nasa.gov/photojournal/our-neighbor-andromeda/), NASA/JPL-Caltech/UCLA. Converted to WebP and sampled with an approximate disc deprojection. |
| `triangulum.jpg` | [NASA WISE PIA13452](https://science.nasa.gov/photojournal/wise-spies-a-galactic-neighbor/), NASA/JPL-Caltech/UCLA. Infrared mosaic used for M33. |
| `milky-way.webp` | [NASA PIA10748](https://images.nasa.gov/details/PIA10748), NASA/JPL-Caltech/R. Hurt (SSC). Artist's illustration of the Milky Way converted to WebP for the outbound view. |
| `pluto.jpg` | [NASA PIA11707](https://science.nasa.gov/photojournal/pluto-color-map/), NASA/JHUAPL/SwRI. The New Horizons mosaic has unsurveyed areas rendered as a neutral dark cap. |
| `sun.jpg`, `mercury.jpg`, `venus_atmosphere.jpg`, `mars.jpg`, `jupiter.jpg`, `saturn.jpg`, `uranus.jpg`, `neptune.jpg`, `earth_nightmap.jpg`, `earth_clouds.jpg` | [Solar System Scope](https://www.solarsystemscope.com/textures/) by INOVE, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source 2k JPEGs with custom rendering, illumination and cloud compositing. |

The galaxy images use processed wavelengths and approximate viewing geometry. Ring transparency, shadows and stellar granulation are procedural. The window applies [observer transformations and computed warp rays](../src/render/shaders/observer.glsl) to the sky. Brightness and tint compress a large range of shifted frequencies for display.

The [Sagittarius A* rendering](../src/render/shaders/lens.glsl) is original procedural work. The gravitational lens uses [integrated null paths](../src/flight/light.ts) at the current camera radius. The background combines the existing diffuse sky with the 2MRS catalog projected from the Galactic center. The disk spans six to fifteen gravitational radii. Its tilt, emissivity, filament pattern, gas colors, exposure and camera widening are illustrative. The figure uses no telescope photograph of the hole. See [data and assumptions](DATA.md#sagittarius-a-and-local-gravity).

The cockpit illustrations in the documentation are browser captures of this game. The [math diagrams](maths) are original SVGs drawn by the [figure generator](../scripts/maths.mjs) using the flight model and optical solvers. Star appearances at close range are illustrative. [NASA imagery guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/) applies to NASA material, with any separate contributor credits retained. No agency endorsement is implied.

## Typography and sound

Barlow Condensed and IBM Plex Mono are bundled from Fontsource. Their SIL Open Font License texts are distributed with the [Barlow](../public/catalog/OFL-Barlow.txt) and [IBM Plex Mono](../public/catalog/OFL-IBM-Plex-Mono.txt) files. The Web Audio engine synthesizes mechanical impacts, filtered engine and airflow noise, drive tones and mission cues. No audio samples are required.
