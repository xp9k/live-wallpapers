// Everything the water carries. foam: x cover, y freshness, z wetness of the sand, w film on it.
// drift: how far the foam in this place has come since its pattern was laid down, for two patterns.
layout(location=0) out vec4 foam;
layout(location=1) out vec4 drift;
uniform sampler2D surfFoamMap,surfDrift,surfWhite; // surfWhite: whiteAt of every cell
uniform vec2 surfPhase; // turns of the patterns now and a step ago
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy);
  float dx=surfGrid.x,dt=surfGrid.y;
  vec4 o=cell(c),l=cell(c-ivec2(1,0)),d=cell(c-ivec2(0,1));
  vec2 q=place(gl_FragCoord.xy),at=gl_FragCoord.xy;
  float h=o.x;
  // Foam floats: it moves with the upper layer, on a front with the front. Eddies turn it.
  vec4 flow=flowAt(at),white=texelFetch(surfWhite,c,0);
  vec2 v=.5*vec2(o.y+l.y,o.z+d.z)+flow.xy;
  float ride=.85*smoothstep(.1,.8,white.x);
  vec2 carry=mix(v,vec2(0.,-white.y),ride)+1.5*flow.w*eddies(q,surfGrid.z)*smoothstep(.01,.1,h)*(1.-ride);
  vec2 from=at-carry*dt/dx;
  foam=pick(surfFoamMap,from);
  // A little of the way is shared with the water around: a pattern may be drawn out, but not combed.
  drift=pick(surfDrift,from)-vec4(carry,carry)*vec4(1.,-1.,1.,-1.)*dt;
  ivec2 near=ivec2(floor(from));
  #define BESIDE(x,y) texelFetch(surfDrift,clamp(near+ivec2(x,y),ivec2(0),last),0)
  drift+=min(.1,dt*.07/(dx*dx))*(BESIDE(1,0)+BESIDE(-1,0)+BESIDE(0,1)+BESIDE(0,-1)-4.*BESIDE(0,0));
  // Where the surface flow runs together the water dives and the foam stays: it gathers in lines. Where it
  // parts the foam is drawn apart.
  float squeeze=(l.y-o.y+d.z-o.z)/dx+.5*(flowAt(at-vec2(1.,0.)).x-flowAt(at+vec2(1.,0.)).x+flowAt(at-vec2(0.,1.)).y-flowAt(at+vec2(0.,1.)).y)/dx;
  foam.x*=exp(dt*clamp(.8*squeeze,-1.2,1.5)*(1.-ride)*smoothstep(.01,.08,h));
  // The thin tongue that runs up the sand pushes a rim of foam ahead.
  bool dry=cell(c-ivec2(0,2)).x<.002;
  float rim=dry&&h>.002?smoothstep(.15,.7,-v.y):0.;
  foam.x+=dt*rim*7.*max(0.,.72-foam.x);
  // Air goes in under the roller, where the lip lands and where two streams meet. No two places take the same amount.
  float patchy=smoothstep(.30,.66,.62*textureLod(surfArt,vec2(q.x*.17,.043*surfGrid.z+.03*q.y),4.5).z+.38*textureLod(surfArt,q*vec2(.41,.33)+.37,4.5).z);
  float air=max(white.x*white.x*(.12+1.1*patchy),max(white.z*(.5+.9*patchy),.6*white.w))*smoothstep(.004,.03,h);
  foam.xy=mix(foam.xy,vec2(1.),1.-exp(-dt*14.*air));
  // Thick froth falls in on itself within some seconds, the lace that it leaves lasts longer, in a thin sheet it bursts.
  foam.y*=exp(-dt/.9);
  foam.x*=exp(-dt*(mix(.12,.07,smoothstep(1.,2.,breeze.z))+.26*smoothstep(.45,.9,foam.x)*(1.-.8*foam.y)+.12*(1.-patchy)+.28*(1.-smoothstep(.008,.05,h))));
  foam.xy=clamp(foam.xy,0.,1.);
  bool wet=h>.0025;
  foam.z=wet?1.:foam.z*exp(-dt/26.);
  foam.w=wet?1.:foam.w*exp(-dt/3.5);
  vec2 turn=surfTurn(q)+vec2(0.,.5),now=fract(surfPhase.x+turn),old=fract(surfPhase.y+turn);
  if(now.x<old.x)drift.xy=vec2(0.);
  if(now.y<old.y)drift.zw=vec2(0.);
}
