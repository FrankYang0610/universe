uniform vec3 observer, earthDir;
uniform float earthSize, strength, pixelDensity;
attribute float magnitude;
attribute float colorIndex;
varying vec3 tint;
varying float opacity;
vec3 temperature(float bv) {
  vec3 hot = mix(vec3(.54,.72,1.), vec3(.91,.951,1.), smoothstep(-.38,.37,bv));
  vec3 cool = mix(vec3(1.,.925,.816), vec3(1.,.56,.33), smoothstep(.67,1.96,bv));
  return mix(hot,cool,smoothstep(.37,.67,bv));
}
void main() {
  vec3 delta = position - observer;
  float r = max(.000001, length(delta));
  vec3 d = delta / r;
  float ratio;
  vec3 local = mat3(viewMatrix) * projectSource(d,ratio);
  ratio /= eyeLapse;
  float exposure=eyeGamma*max(1.,sqrt(warpRatio*.14));
  #ifdef STARS
    float m = magnitude - 5. + 2.17147241 * log(r*exposure/ratio);
    float bright = clamp((7.9 - m) / 7.8, .0, 2.);
    opacity = clamp(.105 + bright * 1.43, 0., 1.) * (1. - smoothstep(7.5,9.7,m)) * strength;
    tint = temperature(colorIndex);
    float size = 1.3 + 3.6 * bright + 4. * max(0.,bright - .65);
  #elif defined(LOCAL)
    tint = vec3(.78,.82,1.);
    float size = clamp(3. + 4.5 / (r + .4), 3., 10.);
    opacity = strength * .73;
  #else
    float bright = clamp((12.1 - magnitude) / 3., 0., 1.);
    float size = 1.4 + 3.8 * bright;
    opacity = (.24 + .58 * bright) * strength;
    tint = mix(vec3(.666,.779,1.), vec3(1.,.829,.676), fract(position.x * 100.));
  #endif
  tint *= spectral(ratio)/pow(exposure,warpRatio>.001?1.64:1.12);
  size/=pow(exposure,.25);
  opacity*=smoothstep(.00001,.12,ratio);
  if (local.z >= 0. || opacity < .014 || (dot(d,earthDir) > 0. && length(cross(earthDir,d)) < earthSize)) {
    gl_Position = vec4(3.,3.,3.,1.);
    gl_PointSize = 1.;
  } else {
    gl_Position = projectionMatrix * vec4(local * 5200., 1.);
    gl_PointSize = clamp(size * pixelDensity, 1., 26.);
  }
}
