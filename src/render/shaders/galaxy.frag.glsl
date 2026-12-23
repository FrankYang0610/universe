varying vec3 shiftColor;
uniform sampler2D diskMap;
uniform float opacity;
varying vec2 tex;
void main() {
  vec2 p = (tex - .5) * 2.;
  float r = length(p);
  float mask = 1. - smoothstep(.72, 1., r);
  #ifdef M31
    // Recover the major axis and compressed minor axis from the WISE plane of sky.
    vec2 atlas = vec2(.5) + mat2(-.257, .123, .032, .067) * p;
    vec3 rgb = texture2D(diskMap, atlas).rgb;
    float dust = rgb.g * .54 + rgb.b * .36;
    vec3 c = max(vec3(0.), mix(rgb, vec3(dust) * vec3(.94, .95, 1.0), .47) - vec3(.019, .028, .042));
    c += vec3(.89, .643, .391) * exp(-length(p * vec2(1.,.85)) * 10.);
  #elif defined(M33)
    vec2 atlas = vec2(.5) + mat2(-.111,.262,.156,.067)*p;
    vec3 infrared = texture2D(diskMap,atlas).rgb;
    vec3 c = infrared * vec3(1.14,.85,.88) + vec3(.46,.12,.04)*infrared.g;
  #else
    vec3 c = texture2D(diskMap, tex).rgb;
  #endif
  gl_FragColor = vec4(c*shiftColor, opacity * mask);
}
