// Backwards Schwarzschild null geodesics. Radius and impact parameter are in units of m = GM/c².
// Each column is a local angle to the inward radial direction. A quadratic grid resolves the photon ring.
export const CRITICAL=3*Math.sqrt(3)
export const shadowAngle=(radius:number)=>Math.asin(CRITICAL*Math.sqrt(1-2/radius)/radius)
export const RAY_COLUMNS=2048, RAY_SAMPLES=192, ANGLE_STEP=3*Math.PI/RAY_SAMPLES
export const RAY_ROWS=RAY_SAMPLES+2

// Row zero stores the angle at infinity or −1 for capture. Subsequent rows store m/r at constant azimuth intervals.
// Returning the radius history lets the same table resolve multiple crossings of an inclined disk.
export function traceRay(radius:number,psi:number,out?:Float32Array,column=0) {
  const b=radius*Math.sin(psi)/Math.sqrt(1-2/radius)
  let u=1/radius,v=Math.cos(psi)/Math.max(1e-14,b)
  const h=ANGLE_STEP
  if(out)out[RAY_COLUMNS+column]=u
  let endpoint=-1
  for(let i=1;i<=RAY_SAMPLES;i++){
    if(v<0&&u<=-v*h) {
      // The ray exits before the next azimuth sample. Integrating dφ/du avoids a singular step on the radial axis.
      const integrand=(x:number)=>b/Math.sqrt(1-b*b*x*x*(1-2*x))
      endpoint=h*(i-1)+u/6*(integrand(0)+4*integrand(u/2)+integrand(u))
      if(out)for(let j=i;j<=RAY_SAMPLES;j++)out[(j+1)*RAY_COLUMNS+column]=0
      break
    }
    const previous=u
    // Classical RK4 for u'' = 3u² − u with affine scale removed by the conserved angular momentum.
    const a=u*(3*u-1)
    const u2=u+v*h/2,v2=v+a*h/2,b2=u2*(3*u2-1)
    const u3=u+v2*h/2,v3=v+b2*h/2,b3=u3*(3*u3-1)
    const u4=u+v3*h,v4=v+b3*h,b4=u4*(3*u4-1)
    u+=h/6*(v+2*v2+2*v3+v4)
    v+=h/6*(a+2*b2+2*b3+b4)
    const done=u<=0||u>=.5
    if(done){
      if(u<=0)endpoint=h*(i-1+previous/(previous-u))
      const terminal=u<=0?0:.5
      if(out)for(let j=i;j<=RAY_SAMPLES;j++)out[(j+1)*RAY_COLUMNS+column]=terminal
      break
    }
    if(out)out[(i+1)*RAY_COLUMNS+column]=u
  }
  if(out)out[column]=endpoint
  return endpoint
}

export function traceSky(radius:number,table:Float32Array) {
  for(let i=0;i<RAY_COLUMNS;i++)traceRay(radius,Math.PI*(i/(RAY_COLUMNS-1))**2,table,i)
}
