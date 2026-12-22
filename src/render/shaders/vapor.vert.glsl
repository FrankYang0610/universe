attribute vec4 seed;
uniform float clockTime, exhaust;
varying vec2 tex;
varying vec2 life;
void main() {
  tex = uv;
  float vent = step(.39, seed.w);
  float age = fract(seed.x + clockTime * mix(.34, .155, vent));
  float radius = (seed.y + 1.9) * mix(2.3 + 7.6 * age, .72 + 4.2 * age, vent);
  vec3 nearVent = vec3(-33.5 + age * 15., 87. - 8. * age, -54.);
  vec3 groundJet = vec3((seed.y - .5) * 76., 20. + age * 63., -25. - 42. * seed.z);
  vec3 center = mix(groundJet, nearVent, vent);
  center.x += (seed.z - .5) * radius + 1.8 * sin(age * 3.8 + seed.y * 2.);
  center.y += (seed.y - .5) * radius * 1.8;
  center.z += (seed.w - .5) * radius;
  vec4 p = modelViewMatrix * vec4(center, 1.);
  p.xy += position.xy * radius;
  life = vec2(age, sin(age * 3.14159) * mix(exhaust * .85, .096 + .08 * exhaust, vent));
  gl_Position = projectionMatrix * p;
}
