varying vec3 shiftColor;
uniform vec3 lightDir, bodyCenter, polarAxis;
uniform float worldRadius;
uniform sampler2D noiseMap;
varying vec3 worldPosition;
float detail(float r) { return texture2D(noiseMap, vec2(r / 256.,.47)).x; }
void main() {
  vec3 p = (worldPosition - bodyCenter) / worldRadius;
  float r = length(p);
  float along = dot(p, lightDir);
  float shadow = step(0., -along) * (1. - smoothstep(.94,1.01,length(p - lightDir * along)));
  float brightness = .35 * detail(r * 643.) + .33 * detail(r * 148.) + .20 * detail(r * 53.) + .12 * detail(r * 1502.);
  float opacity = .12 + .25 * brightness;
  if (r > 1.525) opacity = .74 + brightness * .23;
  if (r > 1.948) opacity *= .13;
  if (r > 2.024) opacity = .39 + .48 * brightness;
  if (abs(r - 2.218) < .008 || abs(r - 2.261) < .003) opacity *= .15;
  if (r > 2.27) opacity *= .12;
  vec3 light = mix(vec3(.467,.405,.355),vec3(1.04,.985,.87),brightness);
  vec3 c = light * (1. - .83 * shadow) * (.86 + .2 * abs(dot(polarAxis, lightDir)));
  gl_FragColor = vec4(c*shiftColor, opacity);
}
