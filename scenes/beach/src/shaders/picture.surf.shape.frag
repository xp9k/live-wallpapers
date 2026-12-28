// The surface as one sees it. The tank keeps a low step where a real wave stands up, leans over, strikes and throws
// water ahead. x height, y above 0 how far the crest leans over, below 0 how high the broken water boils, z white water, w depth.
out vec4 made;
uniform float surfDay; // 0 under a low lamp, 1 by day: then foam is soft and frays into lace on all sides
// Dry cells take the level of the water beside them, so that the waterline runs smoothly between cells.
float level(ivec2 c){
  c=inside(c);
  vec4 water=waterAt(c);
  float h=water.x,b=groundAt(c);
  // The incoming sheet runs over the return flow. Spread the upwelling
  // a fraction of a cell towards shore, leaving the mass fluxes unchanged.
  float surface=h+b+.65*water.w+.35*waterAt(c+ivec2(0,1)).w;
  if(h<=.0015){
    float sum=0.,n=0.;
    for(int i=0;i<8;i++){
      int k=i<4?i:i+1;
      ivec2 at=inside(c+ivec2(k%3-1,k/3-1));
      float w=texelFetch(surfWater,at,0).x;
      if(w>.0015){sum+=w+groundAt(at);n++;}
    }
    surface=n>0.?min(sum/n,b-.004):b-.03;
  }
  return surface;
}
float top(ivec2 c){return waterAt(c).x+groundAt(c);}
// The outline of broken water, lumps that tumble down the front. way: metres along the ground and up.
float outline(float x,float way){
  return .6*abs(noise(vec2(x*1.7,way*1.7+surfTime.x*2.03718))*2.-1.)+.4*abs(noise(vec2(x*3.7+9.,way*2.3+surfTime.x*3.25949))*2.-1.);
}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),X=ivec2(1,0),Y=ivec2(0,1);
  vec2 q=surfPlace.xy+gl_FragCoord.xy*surfCell;
  float b=groundAt(c),h=level(c)*.6+(level(c-X)+level(c+X))*.12+(level(c-Y)+level(c+Y))*.08;
  made=vec4(h,0.,0.,h-b);
  if(h-b<.03)return;
  // Most of the water lies far from any front: a few wide looks tell.
  int reach=int(.8/surfCell.y);
  float steps_=0.,before_=top(c+(int(1.7/surfCell.y)+2)*Y);
  for(int k=int(1.7/surfCell.y)+2-reach;k>-int(3.6/surfCell.y)-2-reach;k-=reach){
    float next=top(c+k*Y);
    steps_=max(steps_,before_-next);
    before_=next;
  }
  if(steps_<.02)return;
  // Every bit of a front, from 1.7 m out at sea to 3.6 m ahead, has its part in the water here. z: how far this place lies behind it.
  float size=surfCell.y,lift=0.,step_=0.,lean=0.,white=0.,splash=0.,crest=0.,middle=0.,hit=0.,all=.0001,boil=0.,old=0.,frays=0.;
  // Here a crest falls at once, there it stands a moment longer.
  float stands=.30+.75*noise(vec2(q.x*.71+3.,surfTime.x*.40744));
  // No edge of the white water is straight.
  float torn=(noise(vec2(q.x*.83,q.y*.7))-.5)*.9+(noise(q*vec2(2.7,1.9)+5.)-.5)*.6;
  int i=-int(1.7/size),most=int(3.6/size);
  float back=top(c-(i-1)*Y),mid=top(c-i*Y);
  for(;i<=most;i++){
    float ahead=top(c-(i+1)*Y),drop=.5*(back-ahead),z=float(i)*size;
    crest=max(crest,mid);
    back=mid;mid=ahead;
    if(drop<.03*size)continue;
    float age=clockAt(c-i*Y),slope=drop/size,falls=smoothstep(0.,FALL,age),t=age-FALL,wide=age,share=1.;
    if(surfDay>0.){
      // How much of the crest to both sides has broken already.
      share=.2*smoothstep(0.,.3,t);
      for(int k=-2;k<=2;k++)if(k!=0){
        float side=clockAt(c-i*Y+ivec2(3*k,0));
        wide=max(wide,side-.09*abs(float(k)));
        share+=.2*smoothstep(0.,.3,side-FALL);
      }
    }
    drop*=smoothstep(.03,.14,slope);
    all+=drop;
    float r=max(0.,z)/3.6,near=exp(-z*z/1.3);
    // It grows until the lip strikes. After the blow its height is spent.
    lift+=drop*mix(.75*smoothstep(.06,.30,slope),1.,falls)*(1.-smoothstep(0.,stands,t))*smoothstep(-.16,.34,z)*(1.-r)*(1.-r)*(1.-3.7*r);
    step_+=drop*near;
    middle+=drop*near*z;
    lean+=drop*near*falls*(1.-smoothstep(0.,.25,t));
    if(wide>FALL){
      // Lace runs along the crest beyond the ends of the break and is drawn out behind it.
      float at=z+1.3*torn;
      frays+=drop*smoothstep(0.,.5,wide-FALL)*smoothstep(-.9,-.1,at)*(1.-smoothstep(.2,2.9,at));
    }
    if(t>0.){
      // Two jets rise from the place of the blow, the larger one ahead.
      float hop=max(0.,t*(1.-t/.62))*6.45,one=(z+.25+1.15*t)/(.16+.50*t),two=(z-.10-.5*t)/(.16+.45*t);
      splash+=drop*hop*(exp(-one*one)+.45*exp(-two*two));
      // White water is born at the foot, runs ahead with the splash and back into the wave that falls in on itself.
      float w=min(t,1.1),at=z+torn*min(1.,.25+t);
      // The end of the break that runs along the crest is torn too.
      float part=drop*smoothstep(0.,.10,t-.24*max(0.,torn+.35))*smoothstep(-.48-.75*w,-.30-.55*w,at)*(1.-smoothstep(-.34+1.4*w,-.10+1.75*w,at));
      // By day the white water is thin where it has just begun.
      part*=mix(1.,(.3+.7*smoothstep(.05,.6,t))*smoothstep(.05,.95,share+.5*torn),surfDay);
      hit+=part;
      old+=part*t;
      boil+=part*smoothstep(0.,.10,t)*(.18+.82*exp(-t/.8));
      white+=part*smoothstep(0.,.12,t)*(.24+.76*exp(-t/.9));
    }
  }
  if(step_<.004)return;
  middle/=step_;
  // Lumps that ride with the front and roll over it.
  float burst=noise(vec2(q.x*1.15,surfTime.x*.40744)),lump=noise(vec2(q.x*2.3+3.,middle*2.6-surfTime.x*2.03718));
  // A small wave only spills a little foam.
  white=smoothstep(.02,.19,white*(.45+1.1*lump))*smoothstep(mix(.22,.08,surfDay),mix(.58,.80,surfDay),hit/all+.3*(lump-.5));
  splash*=(.25+1.25*burst)*(.6+.8*lump);
  made.x+=1.45*lift+.60*splash+.60*min(step_,.5)*white*(lump-.45);
  made.y=.95*lean/max(.05,crest*crest)*smoothstep(.06,.16,step_)*(1.-smoothstep(.05,.5,white))-min(.42,(.75*boil+.45*splash)*(.45+1.1*burst));
  if(white>.1)made.x-=min(0.,made.y)*smoothstep(.1,.6,white)*(2.7*outline(q.x,.4*q.y+1.3*made.x)-.95)*(1.-.45*surfDay);
  // It opens with its age.
  made.z=white*(.34+.66*exp(-old/max(hit,.001)/.95));
  made.z=max(made.z,.62*surfDay*frays/all*smoothstep(.03,.22,all)*(.55+.9*lump));
  made.w=made.x-b;
}
