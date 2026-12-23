// Apply a rotation-free boost to an incoming source direction. The inverse uses -beta.
uniform vec3 eyeBeta;
uniform float eyeGamma, eyeLapse;
vec3 aberrate(vec3 n, vec3 beta, out float frequency) {
  float b = dot(n, beta);
  frequency = eyeGamma * (1.0 + b);
  return (n + beta * (eyeGamma * (1.0 + eyeGamma * b / (1.0 + eyeGamma)))) / frequency;
}
// A display-referred approximation to a frequency-shifted spectrum. Exposure compresses the bolometric gain.
vec3 spectral(float ratio) {
  float octave = clamp(log2(max(0.0001, ratio)), -4.0, 4.0);
  vec3 tintFactor = mix(vec3(1.0), octave >= 0.0 ? vec3(.58,.84,1.18) : vec3(1.23,.54,.28), min(1.0, abs(octave)*.73));
  return tintFactor * exp2(.58 * octave);
}

// Two projections share one geodesic table. Rows are uniform in log(1 + V/c).
uniform sampler2D warpTable;
uniform vec3 warpAxis;
uniform float warpRatio, warpRow;
vec3 warpSample(float x){
  ivec2 last=textureSize(warpTable,0)-ivec2(1);
  vec2 uv=vec2(clamp(x,0.,1.)*float(last.x),min(warpRow,float(last.y)));
  ivec2 at=min(ivec2(uv),last-ivec2(1));
  vec2 f=uv-vec2(at);
  vec3 p=mix(texelFetch(warpTable,at,0).rgb,texelFetch(warpTable,at+ivec2(1,0),0).rgb,f.x);
  vec3 q=mix(texelFetch(warpTable,at+ivec2(0,1),0).rgb,texelFetch(warpTable,at+ivec2(1),0).rgb,f.x);
  return mix(p,q,f.y);
}
vec3 bend(vec3 direction,bool backward,out float ratio) {
  float mu=dot(warpAxis,direction);
  vec3 transverse=direction-warpAxis*mu;
  float s=length(transverse);
  float angle=atan(s,mu)/3.14159265359;
  float shift=warpRatio*mu;
  float limit=shift<0.?min(1.,warpRatio):warpRatio;
  float index=backward?(angle<.5?sqrt(angle*.5):angle):acos(clamp(sign(shift)*asinh(abs(shift))/asinh(limit),-1.,1.))/3.14159265359;
  vec3 lookup=warpSample(index);
  float outAngle=backward?lookup.x:lookup.z;
  ratio=backward?exp(lookup.y):max(.0000001,1.+warpRatio*mu);
  return warpAxis*cos(outAngle)+transverse*(sin(outAngle)/max(s,.0000001));
}
vec3 projectSource(vec3 n,out float frequency){
  float shift=1.;
  if(warpRatio>.001)n=bend(n,false,shift);
  vec3 direction=aberrate(n,eyeBeta,frequency);
  frequency*=shift;
  return direction;
}
vec3 traceSource(vec3 rayDirection,out float receiver){
  float inverse,shift=1.;
  vec3 d=aberrate(rayDirection,-eyeBeta,inverse);
  if(warpRatio>.001)d=bend(d,true,shift);
  receiver=shift/(eyeLapse*inverse);
  return d;
}
