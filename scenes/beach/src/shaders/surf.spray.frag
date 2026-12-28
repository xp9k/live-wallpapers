// Water in the air. Twelve drops hang together as one twig: a jet tears into fingers, fingers into beads, and all of
// them left the water at the same place and moment. Every twig watches a few places on the shore, each for a
// moment in the life of a wave, and flies when a crest has come that far.
// spot: place, seconds left. speed: velocity, kind with a number of its own: 0 drop, 1 torn sheet, 2 mist, 3 patch of bubbles
// where a drop fell.
layout(location=0) out vec4 spot;
layout(location=1) out vec4 speed;
uniform sampler2D spraySpot,spraySpeed;
uniform vec2 sprayShore; // left end of the shore that is seen, its length
const int LEAVES=12,WATCH=6;
uvec3 toss;
vec3 dice(){
  toss=toss*1664525u+1013904223u;
  toss.x+=toss.y*toss.z;toss.y+=toss.z*toss.x;toss.z+=toss.x*toss.y;
  toss^=toss>>16u;
  toss.x+=toss.y*toss.z;toss.y+=toss.z*toss.x;toss.z+=toss.x*toss.y;
  return vec3(toss)/4294967296.;
}
void cup(int a,int b,int c){toss=uvec3(uint(a),uint(b)*2654435761u+7u,uint(c)*2246822519u+3u);dice();}
// Gravity and the drag of a sphere, which grows with the square of the speed through the air: a drop of
// 5 mm falls at 10 metres a second, one of a fifth of a millimetre at 1.
void fly(float dt){
  float kind=floor(speed.w),own=fract(speed.w);
  float across=kind<1.?mix(.0009,.007,own*own):kind<2.?.011:.00022;
  float drag=9e-4*(.45+3e-4/across)/across;
  // Close to the water the wind is slow.
  vec3 air=wind(spot.xyz)*mix(.4,.8,smoothstep(0.,1.2,spot.y)),old=speed.xyz,through=old-air-vec3(0.,G*dt,0.);
  speed.xyz=air+through/(1.+drag*dt*length(through));
  spot.xyz+=.5*dt*(old+speed.xyz);
  spot.w-=dt;
}
vec4 below(vec2 q,out float level){
  vec2 at=vec2(q.x-LEFT,-q.y-NEAR)/surfGrid.x;
  vec4 water=pick(surfState,at);
  level=water.x+pick(surfBed,at).x;
  return water;
}
// Splashes begin where the blow is stronger than the skin of the water (Weber number of the lip): about 12 cm
// of height. A high wave throws up far more.
float amount(float h){return clamp(log(max(h*h*70.,.01))*.38,0.,1.6);}
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 at=ivec2(gl_FragCoord.xy),size=textureSize(spraySpot,0);
  spot=texelFetch(spraySpot,at,0);
  speed=texelFetch(spraySpeed,at,0);
  float dt=surfGrid.y,t=surfGrid.z,level;
  if(spot.w>0.){
    float kind=floor(speed.w),own=fract(speed.w);
    if(kind>2.){spot.xyz+=dt*vec3(speed.x,0.,speed.z);spot.w-=dt;return;}
    fly(dt);
    if(speed.y<0.){
      vec4 water=below(spot.xz,level);
      if(spot.y<level){
        // The larger ones leave a few bubbles that swim away with the water.
        if(kind<1.&&own>.42&&water.x>.01){speed=vec4(water.y,0.,-water.z,3.+own);spot.w=.2+.3*own;}
        else spot.w=0.;
      }
    }
    return;
  }
  spot=speed=vec4(0.);
  int id=at.y*size.x+at.x,twig=id/LEAVES,leaf=id-twig*LEAVES;
  cup(twig,1,0);
  vec3 fixed_=dice();
  // From time to time a twig moves on, or the same place would always burst in the same way.
  cup(twig,2,int(floor(t/9.+fixed_.x)));
  vec3 a=dice(),b=dice(),c=dice();
  // What it waits for: the torn edge of the falling lip, its blow, the smaller splash where the first one comes down, or
  // anything that goes on for longer.
  int task=fixed_.y<.08?0:fixed_.y<.64?1:fixed_.y<.76?2:3;
  int col=0,slot=0;
  float late=-1.,X=0.,part=0.;
  for(int i=0;i<WATCH*CRESTS;i++){
    int look=i/CRESTS,k=i-look*CRESTS;
    if(late>=0.||task>2&&look>0)break;
    X=sprayShore.x+sprayShore.y*fract(float(twig)*.61803399+float(look)*.2137+.03*a.x);
    part=fract(a.y+float(look)*.381966);
    col=column(X);
    Crest wave=crestOf(col,k);
    // Only what the lens can see, with a little beside it.
    if(wave.life<.3||wave.height<.12||X<-.74*wave.s||X>.9*wave.s)continue;
    float unit=sqrt(wave.height/G),over=wave.tau-(task==0?-.55*part:task==1?-.27*log(1.-.95*part):1.9+1.2*part);
    if(task<3){
      if(over<0.||over*unit>=dt)continue;
      late=over*unit;
    }else{
      cup(twig,3+k,floatBitsToInt(t));
      vec3 d=dice();
      // Spatter of the rolling bore, streams that meet, and the wind that tears the crest away.
      vec3 rate=vec3((3.2+4.*smoothstep(.4,1.,wave.height))*wave.roller*smoothstep(.7,2.2,wave.tau),11.*wave.clash,
        5.*max(0.,breeze.x*gust(vec2(X,-wave.s))-1.5)*smoothstep(-4.,-2.2,wave.tau)*(1.-smoothstep(.3,1.6,wave.tau)));
      float sum=rate.x+rate.y+rate.z;
      if(d.x>=1.-exp(-dt*sum))continue;
      late=dt*d.z;
      task=d.y*sum<rate.x?3:d.y*sum<rate.x+rate.y?4:5;
    }
    slot=k;
  }
  if(late<0.)return;
  Crest wave=crestOf(col,slot);
  float H=wave.height,unit=sqrt(H/G),pace=sqrt(G*H),heavy=smoothstep(.4,1.,H);
  // A low wave that spills hardly splashes, a high one comes down in lumps even then.
  float much=amount(H)*(task==4?1.:mix(mix(.5,1.,heavy),1.,smoothstep(0.,.5,wave.kind)));
  // The blow does not hit evenly. It throws up one crown beside another, each as wide as the wave is high, some high and some hardly
  // at all. Within a crown the water flies apart like a fan. t-tau is the same for the whole life of a wave.
  float wide=max(.3,1.25*H),place_=(X+.3*wide*sin(2.3*X/wide+float(slot)*1.7))/wide,side=2.*fract(place_)-1.;
  cup(int(floor(place_))+4096,slot,int(floor((t-wave.tau*unit)/4.)));
  vec3 crown=dice();
  float strong=.62+.5*crown.x;
  if(b.x*1.5>much*(task==1?.35+.65*strong:1.))return;
  cup(id,40,floatBitsToInt(t));
  vec3 d=dice(),e=dice();
  vec4 lip=breakerLip(wave.kind);
  // Along the twig: 0 at the root, 1 at the tip.
  float along=(float(leaf)+e.x)/float(LEAVES),kind=0.,own=min(.999,(.3+.7*d.x)*(.45+1.1*min(.5,H)));
  vec2 from=vec2(X,-wave.s);
  float high=wave.trough+.01;
  vec3 go;
  if(task==0){
    // Fingers a hand wide run ahead of the lip.
    // The marks of the section move at the contact: stay before it.
    float over=min(-.001,wave.tau);
    vec4 tip=breakerAt(.6,over,wave.kind);
    from+=vec2(.05*H*(d.y-.5),H*(tip.x-.1*(1.-along)));
    from.x=mix(from.x,(floor(X/.13)+.5+.3*(a.z-.5))*.13,.8);
    high+=H*tip.y;
    float down=sqrt(2.*lip.y)*clamp(1.+over/sqrt(2.*lip.y),0.,1.);
    go=vec3(.25*(c.x-.5),-down*pace*(.8+.2*along),wave.speed+pace*(.38+.24*along));
    go+=.22*(e-.5)*pace;
    own*=.7;
  }else if(task==1){
    // The jet bores in and the water before it bursts up: first low and ahead, then steeper. A part flies back into the hollow.
    bool back=b.z<.18;
    float up=back?1.85+.3*c.x:mix(.70,1.28,part)+.26*(c.x-.5)+.24*(crown.y-.5);
    float reach=.45+.6*along,power=1.45*max(lip.w,mix(.85,1.12,heavy))*pace*strong*(1.-.42*side*side)*(.58+.6*b.y*b.y)*sqrt(1.+.4*wave.clash);
    go=power*reach*vec3(.52*side+.45*(crown.z-.5)+.42*(c.y-.5),sin(up),cos(up));
    // The rim breaks into beads that go their own ways.
    go+=power*(.05+.2*along*along)*(e-.5);
    go.z+=wave.speed*(back?.5:.82);
    // The sheet bends and folds before it tears.
    go.xy+=power*.22*vec2(sin(9.*X/wide+7.*along),.6*sin(13.*X/wide+5.*along+2.));
    // It tears off the splash that the mesh of the wave shows, with the speed that is left at that height.
    // A third bursts out at the crest with the air that was shut in.
    bool burst=b.z>.64;
    vec4 top=breakerAt(burst?mix(.40,.47,c.z):mix(.70,.60,along),max(wave.tau,0.),wave.kind);
    from+=vec2((burst?.7*H:.05)*(d.z-.5),H*(top.x+.06*(d.y-.3)));
    high+=H*max(top.y,0.);
    go.y=sqrt(max((burst?.75:.6)*go.y*go.y,go.y*go.y-.8*G*H*max(top.y,0.)));
    // Below it is a sheet with holes, at the edge there are only beads, the finest ones fly the farthest.
    kind=leaf<4?1.:leaf>10&&c.z<.2+.7*H?2.:0.;
    own*=kind==1.?mix(.95,.7,along):mix(1.25,.5,along);
  }else if(task==2){
    // What came down ahead splashes once more, lower and wider.
    float up=mix(.6,2.1,c.x),power=.95*max(lip.w,mix(.7,1.,heavy))*pace*(.4+.6*strong)*(.6+.5*b.y);
    go=power*(.3+.7*along)*vec3(1.3*(c.y-.5),sin(up),cos(up))+.14*power*(e-.5);
    go.z+=.8*wave.speed;
    vec4 top=breakerAt(mix(.70,.88,c.z),wave.tau,wave.kind);
    from.y+=H*(top.x+.08*(d.y-.3));
    high+=H*max(top.y,0.);
    kind=leaf<4?1.:0.;
    own*=.8;
  }else if(task==3){
    // Lumps of the roller spit single drops.
    float up=.5+1.6*c.x,power=pace*(.6+.7*c.y*c.y);
    go=power*(.45+.55*along)*vec3(.9*(c.z-.5),sin(up),cos(up))+.2*power*(e-.5);
    go.z+=.9*wave.speed;
    vec4 top=breakerAt(mix(.46,.80,part),wave.tau,wave.kind);
    from.y+=H*top.x;
    high+=H*max(top.y,0.);
    own*=.6;
    if(leaf>7)return;
  }else if(task==4){
    // Two streams that meet have no way but up.
    float power=(.45*pace+.5*wave.speed)*wave.clash*(.6+.5*b.y);
    go=power*(.35+.65*along)*vec3(.6*side+.4*(c.y-.5),1.,.5*(c.x-.5))+.13*power*(e-.5);
    go.z+=.25*wave.speed;
    from.y+=.12*(c.z-.5);
    below(from,level);
    high=level+.01;
    kind=leaf<4?1.:0.;
    own*=.75;
  }else{
    // The wind tears a veil off the crest.
    vec4 top=breakerAt(.4,wave.tau,wave.kind);
    from+=vec2(.12*(d.y-.5),H*top.x-.1*along);
    high+=H*top.y;
    go=vec3(0.,.35*pace*c.x,wave.speed)+.45*along*wind(vec3(from.x,high,from.y))+.5*(e-.5);
    kind=leaf<5?2.:0.;
    own*=.45;
  }
  spot=vec4(from.x,high,from.y-late*wave.speed,kind<1.?1.8:kind<2.?1.2:.5+.4*own);
  speed=vec4(go,kind+own);
  fly(late);
}
