// A ball of thin glass, silvered inside and lacquered: it shows the sky, the snow, the walls with their
// windows, the dark of the fir behind it, and every bulb near it as a small hard light.
in vec2 own,on;
flat in vec3 axisX,axisY,axisZ;
flat in vec4 look;
flat in vec3 scale;
flat in vec3 gleam[4];
flat in vec4 spot[4];
uniform vec3 glowTone;     // mean light of the fir
uniform float festive;
out vec4 colour;
const vec3 lacquers[4]=vec3[4](vec3(.030,.190,.200),vec3(.400,.022,.034),vec3(.70,.71,.73),vec3(.74,.47,.17));
// What the ball sees in a direction.
vec3 mirror(vec3 r,vec3 inside){
  float up=r.y,side=atan(r.x,-r.z);                // side: 0 to the castle, right of it the hall
  vec3 sky=mix(domeTone*1.10+sideTone*max(0.,dot(r,toSide)),domeTone*.72,smoothstep(0.,.75,up));
  vec3 c=mix(snowTone*mix(.45,1.10,smoothstep(-1.,-.12,up)),sky,smoothstep(-.05,.05,up));
  // The walls round the courtyard with their windows, piers and dark trees behind the viewer.
  float hall=smoothstep(.45,.8,side)*(1.-smoothstep(1.9,2.3,side)),front=smoothstep(-.1,.6,r.z);
  float high=mix(mix(.20,.34,hall),.13,front)+.03*sin(side*5.)+.025*sin(side*13.+1.);
  float wall=smoothstep(-.10,-.01,up)*(1.-smoothstep(high-.07,high+.07,up));
  float panes=pow(.5+.5*sin(side*19.),3.)*smoothstep(-.01,.05,up)*(1.-smoothstep(high*.5,high*.75,up))*mix(.55,1.,hall)*(1.-front);
  c=mix(c,vec3(.26,.245,.225)*around(vec3(r.x,0.,r.z))*.75+warm*vec3(1.,.58,.23)*(.10+1.7*panes),wall*.92);
  // The great lantern on the pier in front of the fir.
  float lamp=max(0.,dot(r,vec3(-.152,-.237,.960)));
  c+=warm*vec3(1.,.62,.28)*(5.*pow(lamp,900.)+.25*pow(lamp,40.));
  // The fir itself.
  float fir=smoothstep(-.25,.45,dot(r,inside));
  return mix(c,vec3(.016,.027,.015)*around(-inside)+glowTone*vec3(.050,.050,.028),fir*.94);
}
// The needles before it, drawn softly.
float clear_(vec2 p,float away_){
  vec2 e=vec2(.35,.15)/pixels;
  return (step(away_,firAway(p+e))+step(away_,firAway(p-e))+step(away_,firAway(p+vec2(-e.y,e.x)))+step(away_,firAway(p+vec2(e.y,-e.x))))*.25;
}
void main(){
  float px=1./scale.x,d=length(own),ball=clamp((1.-d)*scale.x+.5,0.,1.);
  // The cap and the loop of wire.
  float cap=clamp((.21-abs(own.x))*scale.x+.5,0.,1.)*clamp((1.17-own.y)*scale.x+.5,0.,1.)*step(.8,own.y);
  float thin=.028*scale.x,line=clamp(max(thin,.5)+.5-abs(own.x)*scale.x,0.,1.)*min(1.,thin/.5)*step(1.,own.y)*step(own.y,look.w);
  if(max(ball,max(cap,line))<.004)discard;
  vec2 q=own/max(d,1.);
  float z=sqrt(max(0.,1.-dot(q,q)));
  vec3 n0=vec3(q,z),n=n0;
  if(look.y>.5){                                   // ribs from the cap to the foot
    float turn=atan(n0.x,n0.z+1e-4);
    n=normalize(n0+vec3(cos(turn),0.,-sin(turn))*.30*sin(turn*9.+scale.z*9.)*sqrt(max(0.,1.-q.y*q.y))*smoothstep(3.,7.,scale.x));
  }
  mat3 frame=mat3(axisX,axisY,axisZ);
  vec3 N=frame*n,r=reflect(-axisZ,N),inside=normalize(vec3(-axisZ.x,-.10,-1.));
  vec3 tint=lacquers[int(look.x+.5)];
  float edge=pow(1.-z,5.),clean=.045+.75*edge;     // the clear glass over the lacquer
  vec3 back=mirror(r,inside);
  vec3 c=tint*(back*.90+around(N)*.12+glowTone*(.045+.07*(1.-z)))+back*clean;
  // Sun or moon: as wide as the lacquer is rough.
  float s=max(0.,dot(r,toLamp));
  c+=lampTone*(tint*.9+.06)*(3.2*pow(s,420.)+.30*pow(s,28.));
  // The bulbs beside it, each where the round glass shows it.
  float least=1.3*px;
  for(int i=0;i<4;i++){
    vec3 to=spot[i].xyz-N;
    float far=length(to),a=max(dot(r,to)/far,0.),wide=spot[i].w/far*1.4+.03,w=max(wide,least);
    float e=(1.-a)*2./(w*w);
    c+=gleam[i]*((tint*.8+.25)*4.5*exp(-e)*min(1.,wide*wide/(w*w)*1.6)+tint*.30/(1.+far*far*.4)*max(0.,dot(N,to)/far))*mix(.35,1.,(festive-.25)/.75);
  }
  vec3 brass=vec3(.42,.30,.14)*(around(N)*.8+glowTone*.25);
  vec3 all=mix(mix(vec3(.10,.09,.07)*(around(axisZ)+glowTone*.3),brass*(own.y>1.12?.75:1.),cap),c,ball);
  float solid=max(ball,max(cap,line))*clear_(on,scale.y-.06);
  colour=vec4(toScreen(air(all,scale.y)),1.)*solid;
}
