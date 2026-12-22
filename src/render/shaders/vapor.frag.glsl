uniform sampler2D noiseMap;
varying vec2 tex;
varying vec2 life;
void main() {
  vec2 p = tex - .5;
  float n = texture2D(noiseMap, .023 * tex + .013 * life.x).r;
  n = .55 * n + .26 * texture2D(noiseMap, .056 * tex).r + .19 * texture2D(noiseMap, .13 * tex + .03 * life.x).r;
  float a = (1. - smoothstep(.06, .49, length(p) + n * .11)) * n;
  gl_FragColor = vec4(mix(vec3(.526,.598,.7), vec3(1.,.962,.867), tex.x * .42 + n), a * life.y);
}
