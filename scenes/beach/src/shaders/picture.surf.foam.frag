// What the water carries, thirty times a second. foam: x cover, y freshness, z wetness of the sand, w film of water left on it.
layout(location=0) out vec4 foam;
layout(location=1) out vec4 flow;  // how far two patterns have drifted with the surface since they were laid down
layout(location=2) out vec4 under; // see surfUnder
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),X=ivec2(1,0),Y=ivec2(0,1);
  float dt=surfTime.z;
  vec4 own=waterAt(c),l=waterAt(c-X),r=waterAt(c+X),n=waterAt(c-Y),f=waterAt(c+Y);
  vec2 v=speedOf(own.xyz),size=vec2(textureSize(surfWater,0)),q=surfPlace.xy+gl_FragCoord.xy*surfCell;
  #define WAY(speed) ((gl_FragCoord.xy-(speed)*dt/surfCell)/size)
  float h=own.x,here=h+groundAt(c);
  float rise=((f.x+groundAt(c+Y))-(n.x+groundAt(c-Y)))/(2.*surfCell.y);
  float squeeze=(speedOf(n.xyz).y-speedOf(f.xyz).y)/(2.*surfCell.y)+(speedOf(l.xyz).x-speedOf(r.xyz).x)/(2.*surfCell.x);

  // The clock of a breaking front. It goes with the front from cell to cell and never starts anew while the front lives.
  // Beside a part that has broken a crest breaks more easily, so that the fall runs along it with a finite speed.
  float age=0.,beside=0.;
  for(int i=0;i<=2;i++)age=max(age,clockAt(c+i*Y));
  for(int i=0;i<=1;i++)beside=max(beside,max(clockAt(c+X+i*Y),clockAt(c-X+i*Y)));
  float steep=smoothstep(.7,2.1,squeeze)*smoothstep(.08,.21,rise);
  bool front=h>.03&&(age>0.?rise>.018&&squeeze>.08:steep>(beside>surfCell.x/5.?.12:.55));
  age=front?age+dt:0.;
  float blow=smoothstep(-.03,.07,age-FALL),young=exp(-max(0.,age-FALL)/1.3);

  // Two layers. White water rides on the front as fast as the wave, the water below stays behind. The ground holds
  // the lower layer back, the wind pushes the upper one, and their own rubbing mixes them again.
  vec2 shear=texture(surfUnder,WAY(v)).xy,low=v-shear;
  if(front)shear=mix(shear,vec2(0.,-1.05*sqrt(G*max(f.x,h))-v.y),(1.-exp(-dt*11.))*blow*(.45+.55*young));
  shear+=low*(1.-exp(-dt*.014*length(low)/max(h,.04)));
  // The wild water behind a front mixes them at once.
  float wild=front?0.:9.*texelFetch(surfFoam,c,0).y;
  shear=mix(vec2(.42,-.9075)*.05*breeze.x,shear,exp(-dt*(.12+1.3*length(shear)/max(h,.12)+wild)));
  shear*=smoothstep(.01,.06,h)*min(1.,1.6/max(length(shear),.01));
  low=v-shear;
  vec2 top=v+shear;
  // Sand is lifted by the lower layer and by the blow, goes with the lower layer and sinks.
  float sand=texture(surfUnder,WAY(low)).z;
  float lifted=smoothstep(.55,1.5,length(low))*smoothstep(.01,.06,h)+(front?blow*young*(1.-smoothstep(.35,1.1,h)):0.);
  sand=mix(sand,1.,1.-exp(-dt*1.7*lifted))*exp(-dt*(.22+.25*smoothstep(.3,1.2,h)));
  under=vec4(shear,sand,age);

  foam=texture(surfFoam,WAY(top));
  // A little of the way is shared with the water on both sides: a pattern may be drawn out, but not combed.
  vec2 at=WAY(top),beside_=vec2(1.6/size.x,0.);
  flow=mix(texture(surfFlow,at),.5*(texture(surfFlow,at+beside_)+texture(surfFlow,at-beside_)),.22)+(top*dt).xyxy;
  vec2 turn=surfTurned(q)+vec2(0.,.5);
  flow*=step(fract(surfPhase.y+turn),fract(surfPhase.x+turn)).xxyy;
  // White water is born where the lip has struck, more in one place than in another, and where a thin sheet rushes up the sand.
  float torn=noise(vec2(q.x*1.3,q.y*.5))*.65+noise(q*vec2(3.1,1.7)+9.)*.35;
  float roll=front?blow*(.40+.60*young)*smoothstep(.03,.24,(f.x+groundAt(c+Y))-(n.x+groundAt(c-Y)))*(.45+1.1*torn):0.;
  roll=max(roll,.62*smoothstep(1.3,2.6,squeeze)*smoothstep(.004,.02,h)*(1.-smoothstep(.06,.14,h))*(.4+1.1*torn));
  float impact=smoothstep(.003,.042,.65*own.w+.35*f.w)*smoothstep(.003,.025,h);
  roll=min(1.,max(roll,.8*impact));
  foam.y=max(foam.y*exp(-dt/.6),roll);
  foam.x+=(1.-exp(-dt*9.*roll))*(1.-foam.x);
  // The surface gathers the foam where it runs together and tears it where it runs apart.
  float meets=squeeze+(texelFetch(surfUnder,inside(c-Y),0).y-texelFetch(surfUnder,inside(c+Y),0).y)/(2.*surfCell.y);
  foam.x=min(1.,foam.x*(1.+dt*.45*clamp(meets,-.8,1.6)));
  // Thick foam falls apart soon, the lace that it leaves lasts longer. It bursts in patches.
  float weak=.55+.9*noise((q-flow.xy)*vec2(.55,.9));
  foam.x*=exp(-dt*weak/(h>.004?mix(9.,1.6,smoothstep(.40,.85,foam.x)):3.));
  foam.z=h>.004?min(1.,foam.z+dt*5.):foam.z*exp(-dt/24.);
  foam.w=h>.007?1.:foam.w*exp(-dt/2.1);
}
