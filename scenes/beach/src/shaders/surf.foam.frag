// Everything the water carries. foam: x cover, y freshness, z wetness of the sand, w film on it.
// drift: how far the foam in this place has come since its pattern was laid down, for two patterns.
layout(location=0) out vec4 foam;
layout(location=1) out vec4 drift;
uniform sampler2D surfFoamMap,surfDrift;
uniform vec2 surfPhase; // turns of the patterns now and a step ago
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy);
  float dx=surfGrid.x,dt=surfGrid.y;
  vec4 o=cell(c),l=cell(c-ivec2(1,0)),d=cell(c-ivec2(0,1));
  vec2 v=.5*vec2(o.y+l.y,o.z+d.z);
  float h=o.x,squeeze=(l.y-o.y+d.z-o.z)/dx,front=0.;
  // The tumbling water lies on the front and a little ahead of it. It is as fast as the wave, not as
  // the water below: it rides along and leaves its foam behind.
  int far=int(ceil(.12/dx));
  vec2 fast=v;
  for(int i=0;i<=far;i++){
    vec4 there=texelFetch(surfHeap,min(c+ivec2(0,i),last),0);
    front=max(front,there.x);
    if(there.z<fast.y)fast=there.yz;
  }
  vec2 carry=mix(v,fast*1.75,front),from=gl_FragCoord.xy-carry*dt/dx;
  foam=pick(surfFoamMap,from);
  // A little of the way is shared with the water around: a pattern may be drawn out, but not combed.
  drift=pick(surfDrift,from)-vec4(carry,carry)*vec4(1.,-1.,1.,-1.)*dt;
  ivec2 near=ivec2(floor(from));
  #define BESIDE(x,y) texelFetch(surfDrift,clamp(near+ivec2(x,y),ivec2(0),last),0)
  drift+=min(.1,dt*.07/(dx*dx))*(BESIDE(1,0)+BESIDE(-1,0)+BESIDE(0,1)+BESIDE(0,-1)-4.*BESIDE(0,0));
  // The thin tongue that runs up the sand pushes a rim of foam ahead.
  bool dry=cell(c-ivec2(0,2)).x<.002;
  float rim=dry&&h>.002?smoothstep(.15,.7,-v.y):0.;
  float born=texelFetch(surfHeap,c,0).x;
  foam.x+=dt*(born*24.*(1.-foam.x)+rim*7.*max(0.,.72-foam.x)+foam.x*clamp(squeeze,-.4,1.5)*.4);
  foam.y+=dt*(born*24.*(1.-foam.y)-foam.y/.9);
  foam.x*=exp(-dt*(.17+.13*smoothstep(.1,.6,h)+.3*(1.-smoothstep(.01,.06,h))));
  foam.xy=clamp(foam.xy,0.,1.);
  bool wet=h>.0025;
  foam.z=wet?1.:foam.z*exp(-dt/26.);
  foam.w=wet?1.:foam.w*exp(-dt/3.5);
  vec2 turn=surfTurn(place(gl_FragCoord.xy))+vec2(0.,.5),now=fract(surfPhase.x+turn),old=fract(surfPhase.y+turn);
  if(now.x<old.x)drift.xy=vec2(0.);
  if(now.y<old.y)drift.zw=vec2(0.);
}
