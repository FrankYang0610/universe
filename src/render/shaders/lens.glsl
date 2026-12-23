// The static observer is outside the photon sphere. The lookup is an integration of u'' = 3u² − u.
// Values are sampled explicitly so a floating-point linear filtering extension is unnecessary.
uniform sampler2D geodesics, nucleusSky;
uniform vec3 holeDirection, diskPole, diskEast;
uniform float holeRadius, holeBlend, diskTime;
float columnValue(float column, int row) {
  int left = int(column);
  return mix(texelFetch(geodesics, ivec2(left, row), 0).r, texelFetch(geodesics, ivec2(left+1, row), 0).r, fract(column));
}
float inverseRadius(float column, float angle) {
  float offset = clamp(angle/STEP_PHI, .0, float(MAX_PHI_STEP)-.0001);
  int row = 1 + int(offset);
  return mix(columnValue(column, row), columnValue(column, row+1), fract(offset));
}
vec3 sourceSky(vec3 n) {
  vec2 uv = vec2(.5 - atan(n.y,n.x)/(2.*PI), .5 + asin(clamp(n.z,-1.,1.))/PI);
  vec3 galaxies = texture2D(nucleusSky,uv).rgb;
  vec3 dust = texture2D(deepSky,uv).rgb;
  return vec3(.009,.013,.024)+galaxies + dust * vec3(.22,.21,.275);
}
vec3 diskRadiance(float u, float angle, vec3 radial, vec3 tangent, float bz, float receiver) {
  if (u < 1./15. || u > 1./6.) return vec3(0.);
  float r=1./u;
  vec3 p=radial*cos(angle)+tangent*sin(angle);
  float phi=atan(dot(p,cross(diskPole,diskEast)),dot(p,diskEast));
  float omega=u*sqrt(u);
  float shift=receiver*sqrt(1.-3.*u)/max(.15,1.+omega*bz);
  float phase=phi-diskTime*omega;
  vec2 swirl=vec2(cos(phase),sin(phase));
  float filaments=.44*noise(vec2(34.*r,9.*swirl.x+3.*swirl.y))+.32*noise(vec2(93.*r+swirl.x*3.,18.*swirl.y))+.24*noise(vec2(178.*r,14.*swirl.x));
  float clouds=fbm(swirl*r*1.7+vec2(r*5.,r*4.));
  float inner=smoothstep(6.,6.7,r);
  float outer=1.-smoothstep(10.,15.,r);
  float emissivity=inner*outer*pow(7./r,2.6)*(.18+.94*filaments+.87*clouds);
  float heat=pow(emissivity,.25)*shift;
  vec3 color=mix(vec3(1.2,.23,.045),vec3(1.,.67,.315),smoothstep(.33,.97,heat));
  color=mix(color,vec3(1.,.964,.847),smoothstep(.95,1.65,heat));
  float flux=emissivity * pow(shift,4.) * (.53 + 1.3*filaments*filaments);
  return color*flux;
}
vec3 blackHole(vec3 direction, float receiver) {
  vec3 radial=-holeDirection;
  float cosine=clamp(dot(direction,holeDirection),-1.,1.);
  vec3 transverse=direction-holeDirection*cosine;
  float sine=length(transverse);
  vec3 tangent=transverse/max(.0000001,sine);
  float psi=atan(sine,cosine);
  float column=min(float(RAY_COUNT-1)-.00025,sqrt(psi/PI)*float(RAY_COUNT-1));
  float endAngle=columnValue(column,0);
  float alpha=sqrt(1.-2./holeRadius);
  float b=holeRadius*sine/alpha;
  bool captured=cosine>0. && b<5.19615242;
  vec3 sky=vec3(0.);
  if(!captured&&endAngle>0.){
    vec3 source=radial*cos(endAngle)+tangent*sin(endAngle);
    sky=sourceSky(source)*spectral(receiver);
  }
  // Equatorial crossings of the ray plane. Integrate direct, secondary and one higher-order image.
  float tilt=dot(radial,diskPole);
  float node=mod(atan(-tilt,dot(tangent,diskPole))+PI,PI);
  float bz=b*dot(cross(radial,tangent),diskPole);
  vec3 emission=vec3(0.);
  for(int i=0;i<3;i++){
    float a=node+float(i)*PI;
    if(endAngle>0.&&a>endAngle)break;
    float u=inverseRadius(column,a);
    emission+=diskRadiance(u,a,radial,tangent,bz,receiver)*pow(.86,float(i));
  }
  vec3 light=1.-exp(-1.36*emission);
  return sky*(1.-light)+pow(max(light,vec3(0.)),vec3(.72));
}
