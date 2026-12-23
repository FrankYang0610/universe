// All directions are expressed in ICRF axes. This pass works in display-referred RGB.
uniform sampler2D deepSky, earthMap, nightMap, cloudMap, dawn, pad, kennedy, cape, noiseMap;
uniform vec3 earthDir, sunDir, sunFromEarth, siteUp, east, north, padForward, padRight;
uniform vec2 siteOffset;
uniform float altitude, gmst, clockTime, galacticLight, sunSize, earthSize, sunLight, starsOpacity, field;
varying vec3 ray;
const float PI = 3.141592654;
const float R = 6371.;
float sat(float x) { return clamp(x, 0., 1.); }
float noise(vec2 uv) { return texture2D(noiseMap, uv / 256.).x; }
float fbm(vec2 p) {
  mat2 rot = mat2(.8, .6, -.6, .8);
  return .52 * noise(p) + .26 * noise(rot * p * 2.1) + .14 * noise(p * 4.35) + .08 * noise(rot * p * 9.);
}

vec3 starlight(vec3 d) {
  vec2 uv = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 + asin(clamp(d.z, -1., 1.)) / PI);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  vec3 c=textureGrad(deepSky,uv,dx,dy).rgb;
  vec3 glow = pow(max(c * vec3(.78, .9, 1.12), vec3(0.)), vec3(.81)) * .94;
  return vec3(.005, .009, .022) + glow * galacticLight + field * vec3(.001, .009, .019);
}

vec2 earthUV(vec3 n) {
  return vec2(.5 + (atan(n.y, n.x) - gmst) / (2. * PI), .5 + asin(clamp(n.z, -1., 1.)) / PI);

}

float squareMask(vec2 p) { return 1. - smoothstep(.38, .493, max(abs(p.x), abs(p.y))); }
vec3 sampleGround(vec2 km, vec3 ocean) {
  vec3 a = texture2D(cape, .5 + km / 110.).rgb;
  vec3 b = texture2D(kennedy, .5 + km / 18.).rgb;
  vec3 c = texture2D(pad, .5 + km / 2.5).rgb;
  // NAIP scenes end offshore. Detect the nodata cells before interpolating image scales.
  a = mix(ocean, a, smoothstep(.025, .20, dot(a, vec3(.33))));
  b = mix(ocean, b, smoothstep(.025, .20, dot(b, vec3(.33))));
  return mix(mix(a, b, squareMask(km / 18.)), c, squareMask(km / 2.5));
}

vec3 ground(vec3 d, vec3 n, float distanceKm, float sunAngle, vec3 haze) {
  vec2 uv = earthUV(n);
  vec3 world = texture2D(earthMap, uv).rgb;
  float light = dot(n, sunFromEarth);
  float fresnel = pow(1. - sat(-dot(d, n)), 3.);
  float day = smoothstep(-.19, .32, light);
  vec3 color = world * mix(vec3(.016, .034, .070), vec3(.98, .98, 1.04), pow(day, .57));
  vec3 city = texture2D(nightMap,uv).rgb;
  float clouds = texture2D(cloudMap,uv).r;
  color += city * vec3(1.25, .841, .551) * (1. - smoothstep(-.26, .13, light)) * (1. - clouds*.53);
  color = mix(color, vec3(.91,.94,1.) * day, clouds*.26*smoothstep(35.,700.,altitude));
  float bright = smoothstep(.08, .54, world.b - world.r) * pow(sat(dot(reflect(d, n), sunFromEarth)), 90.);
  color += bright * vec3(.61, .54, .39);
  color += fresnel * vec3(.03, .19, .45) * (.12 + day);
  if (altitude < 170.) {
    vec2 local = siteOffset + distanceKm * vec2(dot(d, east), dot(d, north));
    vec3 tile = sampleGround(local, vec3(.065, .39, .47));
    float offshore = smoothstep(.03, .21, tile.b - tile.r);
    float ripple = fbm(local * vec2(72., 320.) + clockTime * .67);
    vec3 water = mix(vec3(.062, .135, .207), vec3(.42, .50, .56), .27 + .38 * ripple);
    float reflectSun = pow(sat(dot(reflect(d, n), sunFromEarth)), 189.);
    float sparkle = pow(max(0., 1. - sunAngle), 3.1) * (.31 + smoothstep(.51,.68, ripple) * 1.56);
    water += reflectSun * sparkle * vec3(1.22, .76, .41);
    vec3 raw = tile * vec3(.74, .69, .59) * (.94 + .12 * noise(local * 95.));
    raw = mix(raw, water, offshore);
    float fade = 1. - exp(-distanceKm * .053 / (1. + altitude * .038));
    vec3 aerial = mix(raw, haze * vec3(.88, .89, .96), fade * .94);
    float localMix = max(squareMask(local / 110.), smoothstep(1.5, 20., local.x));
    float camera = smoothstep(1., 49., altitude);
    vec3 high = mix(vec3(.082, .19, .30), tile * vec3(.84, .83, .85), 1. - offshore * .67);
    color = mix(color, mix(aerial, high, camera), localMix * (1. - smoothstep(4., 150., altitude)));
    if (altitude > 1.4) {
      vec2 p = local / (2.3 + .015 * length(local));
      float cloud = smoothstep(.46, .665, fbm(p * .35) * .67 + fbm(p) * .33);
      vec3 white = mix(vec3(.49,.54,.64), vec3(1.,.928,.832), fbm(p * .67 + .2) * 1.4);
      color = mix(color, white, .76 * cloud * smoothstep(1.4, 6., altitude) * (1. - smoothstep(52., 170., altitude)));
    }
    float nearEdge = (1. - smoothstep(0., .16, -dot(n, d))) * (1. - smoothstep(.05, 39., altitude));
    color = mix(color, haze * vec3(.92,.93,.95), .79 * nearEdge);
    color += vec3(.015, .062, .133) * smoothstep(4., 32., altitude) * fresnel;
  }
  return color;
}

vec3 daylight(vec3 d, float y, float sunAngle, vec3 haze) {
  float azimuth = atan(dot(d, padRight), dot(d, padForward));
  float sector = abs(mod(azimuth + PI * .25, PI) - PI * .5) - PI * .25;
  vec2 uv = vec2(.5 - tan(sector) * .485, .497 + .871 * (y + .00025 * sin(clockTime * .07)) / max(.07, cos(sector) * sqrt(max(0., 1. - y*y))));
  uv.x = clamp(uv.x + .002 * sin(.032 * clockTime), .002, .998);
  // Only the sky above the skyline is sampled. Every pixel of terrain comes from georeferenced imagery.
  vec3 textureSky = texture2D(dawn, vec2(uv.x, clamp(uv.y, .504, .997))).rgb;
  float groundCut = .51 + .032 * exp(-pow(abs(uv.x - .227) * 10.,2.));
  float cloudMask = smoothstep(groundCut, groundCut + .045, uv.y);
  cloudMask *= 1. - smoothstep(.89, 1.05, uv.y);
  cloudMask *= mix(.65, 1., 1. - smoothstep(.28, .58, abs(azimuth)));
  // Avoid repeating the solar disc in other sectors of the sky.
  cloudMask *= mix(smoothstep(.544, .666, uv.y), 1., 1. - smoothstep(.80, 1., abs(azimuth)));
  vec3 sky = mix(haze, vec3(.037, .235, .467), pow(smoothstep(-.005, .54, y), .41));
  sky = mix(sky, textureSky, cloudMask);
  sky += vec3(.27, .135, .038) * exp(-sunAngle * 7.);
  float upper = exp(-max(0., y) * altitude * .35);
  float skyLum = exp(-max(0., altitude - 2.) * .041);
  return mix(sky, mix(vec3(.012,.099,.244), vec3(.33,.653,.99), upper), smoothstep(.4, 12., altitude)) * skyLum;
}

// SCHWARZSCHILD
void main() {
  float receiver;
  vec3 d=normalize(traceSource(normalize(ray),receiver));
  float ca = dot(d, earthDir);
  float sa = length(cross(d, earthDir));
  float y = dot(d, siteUp);
  float sunAngle = length(d - sunDir);
  float hotspot = pow(sat(dot(d, sunDir)), 6.);
  vec3 haze = mix(vec3(.743,.750,.79), vec3(1.044,.644,.351), hotspot);
  bool hit = ca > 0. && sa < earthSize;
  vec3 color = vec3(0.);
  if (hit) {
    float r = sa / max(earthSize, 1.e-12);
    float g = sqrt(max(0., 1. - r*r));
    vec3 n = normalize((d * ca - earthDir) / earthSize - d * g);
    float h = min(altitude, 1.e8);
    float distanceKm = h * (2. * R + h) / max(.001, (R + h) * ca + R * g);
    color = ground(d, n, distanceKm, sunAngle, haze);
  } else {
    color = starlight(d) * starsOpacity;
    if (altitude < 105.) {
      float air = 1. - smoothstep(15., 94., altitude);
      color += daylight(d, y, sunAngle, haze) * air;
    }
    float angular = max(.00001, sunSize);
    float disc = 1. - smoothstep(angular * .89, angular * 1.37 + .00057, sunAngle);
    float halo = exp(-sunAngle * 20.) * .43 + .88 * exp(-sunAngle * 69.);
    color += sunLight * (disc * vec3(1.55, 1.47, 1.19) + halo * vec3(1., .75, .36));
  }
  if (ca > 0. && altitude > 1.4 && altitude < 5.e6) {
    float edgeHeight = R * (sa / max(1.e-8, earthSize) - 1.);
    vec3 tangent = normalize(d * ca - earthDir + vec3(.0000001));
    float dayEdge = smoothstep(-.24,.32, dot(tangent, sunFromEarth));
    float height = max(edgeHeight, 0.);
    float airColumn = exp(-height / 14.3) * exp(min(0., edgeHeight) / (48. + 130. * smoothstep(30., 850., altitude)));
    vec3 edge = mix(vec3(.011,.152,.402), vec3(.21,.607,1.10), dayEdge);
    edge += exp(-height * .19) * (.25 + dayEdge * .75) * vec3(.62,.42,.15);
    edge += hotspot * vec3(1.11,.425,.053) * exp(-height / 8.);
    float visibility = smoothstep(.0, .093, ca);
    color += edge * airColumn * smoothstep(1.4, 40., altitude) * visibility * (hit ? .44 : .87);
  }
  if(warpRatio>.001){
    // Smoothly compress the high dynamic range of the incoming sky. The aft shadow carries no signal.
    float boost=log2(max(1.,receiver));
    color+=vec3(.012,.021,.037)*min(3.,boost*.084)*smoothstep(.02,1.,warpRatio);
    color*=smoothstep(.000001,.035,receiver);
  }
  color*=spectral(receiver);
  if(holeBlend>0.){
    // During a geodesic pass the received ratio already includes the observer's local boost and lapse.
    // Compress extreme frequencies only in the approximate transition from a warp chart.
    float ratio=receiver;
    if(warpRatio>.001)ratio=mix(receiver,pow(receiver,1./(1.+.3*max(0.,log2(receiver)))),smoothstep(.001,1.,warpRatio));
    color=mix(color,blackHole(d,ratio),holeBlend);
  }
  gl_FragColor = vec4(color, 1.);
}
