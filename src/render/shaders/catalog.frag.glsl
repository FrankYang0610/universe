varying vec3 tint;
varying float opacity;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float radius = length(p);
  #ifdef STARS
    float a = exp(-radius * radius * 14.) + .23 * max(0.,1. - radius);
  #else
    float a = exp(-radius * radius * 7.) + .095 * max(0., 1. - radius);
  #endif
  gl_FragColor = vec4(tint, a * opacity);
}
