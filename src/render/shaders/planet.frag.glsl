varying vec3 shiftColor;
uniform vec3 lightDir, polarAxis, baseColor;
uniform sampler2D albedo, noiseMap;
uniform float time, opacity;
varying vec3 surfaceNormal, worldPosition;
varying vec2 tex;
float texNoise(vec2 p) { return texture2D(noiseMap,p / 256.).r; }
float band(float latitude) {
  return .44 * texNoise(vec2(latitude * 26.,.2)) + .28 * texNoise(vec2(latitude * 146.,.18)) + .19 * texNoise(vec2(latitude * 530., 11.)) + .09 * texNoise(vec2(latitude * 1400., 10.));
}
void main() {
  vec3 n = normalize(surfaceNormal);
  float cosine = dot(n, lightDir);
  float fresnel = pow(1. - max(.0, dot(-normalize(worldPosition), n)), 3.);
  float light = pow(max(0., cosine), .58);
  vec3 c;
  #ifdef MOON
    vec3 surface = texture2D(albedo, tex).rgb;
    float textureDetail = (texNoise(tex * 1300.) - .5) * .033;
    float relief = (texture2D(albedo, tex + vec2(.00038, .0002)).r - surface.r) * .7;
    c = (surface + textureDetail) * (.135 + 1.29 * pow(max(0., cosine + relief), .56));
    c += vec3(.024, .030, .054) * (1. - light);
  #elif defined(SATURN)
    float latitude = dot(n,polarAxis);
    float turbulence = texNoise(tex * vec2(18., 84.)) * .0036 + .001 * texNoise(tex * 119.);
    float stripe = band(latitude + turbulence);
    c = mix(vec3(.675,.519,.367), vec3(1.079,.965,.77), stripe);
    c = mix(c, vec3(.59,.72,.74), .52 * smoothstep(.52, .92, abs(latitude)));
    c += vec3(.09, .057, .028) * (1. - smoothstep(.14, .26, abs(latitude)));
    c = mix(c,texture2D(albedo,tex).rgb * vec3(1.07,1.07,1.08),.54);
    float sunY = dot(polarAxis, lightDir), t = -latitude / (sunY + .0001);
    float ringR = length(n + t * lightDir);
    float shadow = step(.0, t) * smoothstep(1.28,1.33,ringR) * (1. - smoothstep(2.26,2.31,ringR));
    c = c * (.109 + .98 * light) * (1. - .71 * shadow) + vec3(.16,.16,.19) * fresnel * light;
  #elif defined(SOLAR)
    vec3 photo = texture2D(albedo,tex).rgb;
    c = (vec3(.5,.32,.06)+photo*vec3(1.02,1.05,1.12)) * (1.-.39*fresnel);
  #elif defined(STAR)
    float activity = texture2D(albedo, tex).r + (texNoise(tex * 240.) - .5) * .13;
    c = (baseColor * 1.43 + vec3(.18)) * (.45 + activity) * (1.-.39*fresnel);
  #elif defined(DWARF)
    vec2 p = tex * vec2(80.,45.);
    float granules = .43 * texNoise(p * 1.4 + .05 * time) + .26 * texNoise(p * 3.2 - .14 * time) + .18 * texNoise(p * 7.) + .13 * texNoise(p * 16. + time * .1);
    float hotSpots = smoothstep(.65,.89,texNoise(p * .19));
    c = mix(vec3(1.2,.227,.045),vec3(1.5,1.3,.693),granules * .99 + .3 * hotSpots) * (1. - .52 * fresnel);
  #else
    vec3 surface = texture2D(albedo,tex).rgb;
    #ifdef PLUTO
      // Unsurveyed areas in the New Horizons mosaic are black. Keep that cap neutral.
      surface = mix(vec3(.24,.205,.18),surface,smoothstep(.006,.05,length(surface)));
    #endif
    c = surface * (.087 + 1.06 * light) + baseColor * fresnel * .22 * light;
  #endif
  gl_FragColor = vec4(c*shiftColor, opacity);
}
