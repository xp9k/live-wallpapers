// The tank knows the mean flow of a column of water. Here the column is split into two layers of the same thickness:
// the upper one runs at mean + S, the lower one at mean - S. A breaking wave carries water ashore on top, below it
// flows back as the undertow. Kept once a picture, stable for every step.
layout(location=0) out vec4 under_;
layout(location=1) out vec4 white_; // see whiteAt: the foam needs it as well
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy),X=ivec2(1,0),Y=ivec2(0,1);
  vec4 o=cell(c);
  float h=o.x,dx=surfGrid.x,dt=surfGrid.y;
  under_=white_=vec4(0.);
  if(h<.003)return;
  vec4 l=cell(c-X),r=cell(c+X),d=cell(c-Y),u=cell(c+Y);
  vec2 v=.5*vec2(o.y+l.y,o.z+d.z),q=place(gl_FragCoord.xy),at=gl_FragCoord.xy;
  // Everything is carried along: the difference by the mean flow, the sand by the lower layer.
  vec4 kept=flowAt(at-v*dt/dx);
  vec2 S=kept.xy;
  float stir=kept.w,sand=flowAt(at-(v-S)*dt/dx).z;
  // A column that is squeezed together turns faster.
  mat2 grad=mat2(o.y-l.y,.25*(r.z-l.z+cell(c+X-Y).z-cell(c-X-Y).z),.25*(u.y-d.y+cell(c+Y-X).y-cell(c-Y-X).y),o.z-d.z);
  S-=clamp(dt/dx*(grad*S),-.35*length(S),.35*length(S));
  // Where the surface flow converges, water dives and takes its motion down with it.
  float dive=(r.x*flowAt(at+vec2(1.,0.)).x-l.x*flowAt(at-vec2(1.,0.)).x+u.x*flowAt(at+vec2(0.,1.)).y-d.x*flowAt(at-vec2(0.,1.)).y)*.5/dx;
  S/=1.+dt*abs(dive)/max(h,.02);
  // The roller rides on the front with its speed. A sheet that meets the backwash runs over it.
  vec4 white=white_=whiteAt(c,q);
  float ride=max(white.x,max(.8*white.w,.7*white.z));
  vec2 front=vec2(0.,-white.y);
  S=mix(S,.6*(front-v),1.-exp(-dt*7.*ride));
  // The ground holds the lower layer back: the same drag as in surf.speed.frag.
  float rub=G*.021*.021*length(v-S)*pow(max(h,.004),-4./3.)*dt;
  S=(S+rub*v)/(1.+rub);
  // Turbulence comes from breaking, from the friction of the layers and from the ground. It mixes the layers.
  float slip=length(S);
  stir+=(1.-exp(-dt*6.*max(ride,white.z)))*max(0.,.32*white.y+.25*white.z-stir);
  stir+=dt*(.22*slip*slip*slip/max(h,.08)+.012*dot(v-S,v-S)*length(v-S)/max(h,.08));
  stir/=1.+dt*(.22+.55*stir/max(h,.12));
  float mixes=dt*(.10+1.1*stir/max(h,.05));
  // What is left of the difference then: over the ground the upper half of a current is a tenth faster than the mean, so
  // that foam runs to the edge of a sheet. And the wind moves the surface by three hundredths of its speed.
  vec3 air=wind(vec3(q.x,1.,q.y));
  vec2 drift=.10*v+.015*vec2(air.x,-air.z)*smoothstep(.02,.25,h);
  S=(S+mixes*drift)/(1.+mixes);
  float most=min(1.3,.9*sqrt(G*h));
  S*=min(1.,most/max(1e-4,length(S)));
  // Sand is torn off by the lower layer and by eddies that reach the ground, and sinks about 3 cm in a second.
  float pull=length(v-S)+1.1*stir;
  float lift=1.5*smoothstep(.55,1.9,pull)*.18/(.08+h);
  sand+=(1.-exp(-dt*lift))*(1.-sand);
  sand*=exp(-dt*(.03+.02*smoothstep(.3,1.5,h))/(h+.05)*(1.-.7*smoothstep(0.,.4,stir)));
  under_=vec4(S,sand,min(stir,2.));
}
