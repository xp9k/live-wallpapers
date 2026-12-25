uniform float t,flowing,carried; // strength of the current, its way in seconds of the usual one
attribute vec4 origin;
varying float kind,alpha;
varying vec2 disc;
void main(){
  vec3 seed=origin.xyz;
  kind=origin.w; disc=position.xy;
  float d=1.5+seed.z*10.;
  float phase=seed.x*71.+seed.y*57.;
  float a=t*(.35+seed.x*.62)+phase;
  float u=fract(seed.x+carried*.037/d)+flowing*.006*sin(a*.54);
  float y=seed.y+flowing*.012*sin(a);
  float radius=(.00065+.002*seed.y)*sqrt(d);
  if(kind==1.){
    y=fract(seed.y+t*(.039+.063*seed.x));
    u=seed.x+.009*sin(a*2.);
    radius=.003*d;
  }
  if(kind==2.){
    d=4.+seed.z*6.;
    y=.5-(1.55-.17*sin(a))/d;
    u=.29+u*.21;
  }
  alpha=(.12+.09*sin(a*1.54)+.12*exp(-abs(u-.26)*13.))*smoothstep(0.,.04,min(y,1.-y));
  if(kind==1.) alpha*=1.83;
  vec3 p=vec3((u-.5)*1.5,y-.5,-1.)*d;
  gl_Position=projectionMatrix*viewMatrix*vec4(p+position*radius,1.);
}
