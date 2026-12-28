// One step of every wave: where its front is, how high it stands, whether it breaks. A wave is known by its place next
// to that of its neighbours along the crest, never by a region of the beach, and its clock only runs forwards.
layout(location=0) out vec4 put;   // s, speed towards shore, jump of the simulated level, 0..1 how sure the front is
layout(location=1) out vec4 clock; // tau, era and rank, roller, level before it
layout(location=2) out vec4 form;  // height at which the clock runs, level behind, kind, birth
layout(location=3) out vec4 look;  // how much is shown, height to draw, readiness to break, clash
uniform sampler2D crestLook,crestFound,crestSwap;
float dx,dt;
float level(int x,int i){return cell(ivec2(x,i)).x+ground(ivec2(x,i));}
float row(float s){return (s-NEAR)/dx;}
// Uneven along the crest, the same for the whole life of a wave. Mean 0, about -1..1.
float uneven(float x,float seed){return .5*sin(1.31*x+7.*seed)+.32*sin(2.27*x-11.*seed+1.)+.25*sin(.53*x+5.*seed+2.);}
void main(){
  last=textureSize(surfState,0)-1;
  dx=surfGrid.x;dt=surfGrid.y;
  put=clock=form=look=vec4(0.);
  int x=int(gl_FragCoord.x),slot=int(gl_FragCoord.y),k=slot;
  // Where the wave lay before.
  ivec2 swap=ivec2(texelFetch(crestSwap,ivec2(x,0),0).xy)-1;
  if(swap.x>=0&&slot==swap.x)k=swap.y;else if(swap.x>=0&&slot==swap.y)k=swap.x;
  vec4 a=PUT(x,k),b=CLOCK(x,k),c=FORM(x,k),d=texelFetch(crestLook,ivec2(x,k),0);
  float X=place(gl_FragCoord.xy).x,coast=shoreline(X);
  bool fresh=a.w<=0.;
  if(fresh){
    vec4 news=texelFetch(crestFound,ivec2(x,0),0);
    if(news.y<=0.||int(news.w)!=slot||k!=slot)return;
    a=vec4(news.x,news.z,news.y,.02);
    b=vec4(-6.,news.y,0.,0.);
    c=vec4(max(.06,1.2*news.y),0.,0.,surfGrid.z+.0001*float(x));
    d=vec4(0.,1.1*news.y,0.,0.);
    // A front that is a bore already when it is first seen has its fall behind it.
    ivec2 at=ivec2(x,int(row(a.x)));
    if(textureLod(surfPush,(vec2(at)+.5)/vec2(last+1),0.).w>.6&&news.y>.1){b.x=14.;b.z=.6;}
  }
  bool leaves=b.y<0.;
  float era=leaves?-1.-eraOf(b.y):eraOf(b.y),rank=rankOf(b.y),seed=c.w;

  // What the neighbours along the crest know: place, speed and height of the same wave, and how far the break has come there.
  float sum=0.;
  vec2 pull=vec2(-99.); // tau there, less what a break needs to come here: through water that is ready, through other water
  vec3 mean=vec3(0.);
  float room=1.; // it thins out towards the ends of the crest
  if(!leaves)for(int i=1;i<=4;i++){
    float far=float(i)*dx,w=exp(-far*far/.06);
    vec3 pair=vec3(0.);
    int both=0;
    for(int side=-1;side<=1;side+=2){
      int n=x+side*i;
      if(n<0||n>last.x)continue;
      int at=slotAt(n,x,k,a,b.y,far);
      if(i==1)room=min(room,at<0?0.:texelFetch(crestLook,ivec2(n,at),0).x+dx/1.25);
      if(at<0)continue;
      vec4 one=PUT(n,at),when=CLOCK(n,at);
      vec4 shape=FORM(n,at);
      if(fresh&&both==0&&sum==0.){b.xz=when.xz;a.y=one.y;c.xz=shape.xz;d.yz=texelFetch(crestLook,ivec2(n,at),0).yz;}
      seed=min(seed,shape.w);rank=max(rank,rankOf(when.y));
      pair+=one.xyz;both++;
      pull=max(pull,vec2(when.x-1.3*far,min(when.x,10.)-7.*far));
    }
    // Only from both sides: at the end of a crest one side would drag it along its slant.
    if(both==2){sum+=2.*w;mean+=w*pair;}
  }

  // The front goes on at its speed, then its true place is looked for: the first moment of the drop of the surface.
  float expect=a.x-dt*a.y,broken=smoothstep(-1.5,1.5,b.x),reach=mix(1.6,1.25,broken),centre=expect,seen=0.,steep=0.;
  for(int turn=0;turn<2;turn++){
    int from=int(floor(row(centre-reach))),n=int(ceil(2.*reach/dx))+1;
    float moment=0.;
    seen=0.;
    for(int i=0;i<=n;i++){
      // The steepest part counts most: every track nearby ends on the same front.
      float z=(float(from+i)+.5)*dx+NEAR-centre,w=max(0.,1.-z*z/(reach*reach)),drop=max(0.,texelFetch(surfHeap,ivec2(x,clamp(from+i,0,last.y)),0).w)/dx;
      w*=w*drop*drop;seen+=w*dx;moment+=w*dx*z;
    }
    if(seen>1e-6)centre=clamp(centre+moment/seen,expect-.6,expect+.6);
  }
  // Slope of the front itself. A standing jump in the level tumbles, whatever the depth.
  for(int i=-3;i<=3;i++)steep=max(steep,texelFetch(surfHeap,ivec2(x,clamp(int(row(centre))+i,0,last.y)),0).w/dx);
  steep=smoothstep(.22,.5,steep);
  // The waves before and behind it.
  float before_=9.,behind_=9.;
  for(int m=0;m<6;m++){
    vec4 one=PUT(x,m);
    if(m==k||one.w<=0.||CLOCK(x,m).y<0.)continue;
    float gap=one.x-dt*one.y-centre;
    if(gap<0.)before_=min(before_,-gap);else behind_=min(behind_,gap);
  }
  // Levels behind and before it. What lies farther off counts less, what belongs to another wave nothing.
  float crest=-9.,trough=9.;
  int from=int(floor(row(centre-2.2))),n=int(ceil(5./dx));
  for(int i=0;i<=n;i++){
    float z=(float(from+i)+.5)*dx+NEAR-centre,l=level(x,clamp(from+i,0,last.y)),off=max(0.,abs(z)-.8);
    if(z>-.15&&z<max(.35,.6*behind_))crest=max(crest,l-.1*off*off);
    if(z<.15&&-z<max(.35,.6*before_))trough=min(trough,l+.1*off*off);
  }
  float jump=max(0.,crest-trough);
  bool there=seen>2e-4&&jump>.026;
  float bound=clamp(centre-expect,-.3,.3),soft=1.-exp(-dt/.09);
  if(!there)bound=0.;
  float s=expect+soft*bound,speed=a.y-soft*soft/(2.-soft)*bound/dt;
  vec4 back=pick(surfHeap,vec2(float(x)+.5,row(s+.45))),ahead=pick(surfHeap,vec2(float(x)+.5,row(s-.5)));
  float ground0=ground(ivec2(x,int(row(s-.6)))),deep=max(.012,trough-ground0);
  // A bore of this height over this depth runs about so fast. It steadies the measured speed.
  float high=deep+jump,runs=max(0.,-ahead.z)+sqrt(.5*G*high*(1.+high/deep));
  runs=min(runs,1.35*sqrt(G*high));
  speed=clamp(mix(speed,runs,1.-exp(-dt/1.6)),.5*runs,1.25*runs+.4);
  float h=fresh?jump:mix(a.z,jump,1.-exp(-dt/.14));
  if(sum>.01){
    // The crest is a taut line.
    float w=(1.-exp(-dt/.05))*min(1.,sum)*.5;
    s+=clamp(w*(mean.x/sum-dt*mean.y/sum-s),-.05,.05);
    speed+=w*.6*(mean.y/sum-speed);
    h+=w*(mean.z/sum-h);
  }

  s=expect+clamp(s-expect,-2.7*dt,2.7*dt);

  // Two waves that have come together go on as one.
  bool passed=false;
  vec3 taken=vec3(-99.,0.,0.);
  vec4 into=vec4(0.);
  for(int m=0;m<6;m++){
    if(m==k)continue;
    vec4 one=PUT(x,m);
    if(one.w<=0.||CLOCK(x,m).y<0.)continue;
    float at=one.x-dt*one.y,gap=abs(at-s);
    if(gap>=.62)continue;
    // Broken water stays broken water. Otherwise the wave of the higher rank stays, unless it is much lower here.
    vec4 its=CLOCK(x,m);
    float other=rankOf(its.y);
    bool first=(its.x>0.)==(b.x>0.)?other>rankOf(b.y)||other==rankOf(b.y)&&m<k:its.x>0.;
    if(leaves||(first?one.z>.4*a.z:.4*one.z>a.z)){passed=true;into=vec4(at,one.y,one.z,1.);}else taken=vec3(its.xz,1.);
  }
  // The one that goes slides into the other while it fades.
  if(into.w>0.){float w=1.-exp(-dt/.07);s+=clamp(w*(into.x-s),-1.8*dt,1.8*dt);speed+=w*(into.y-speed);h+=w*(into.z-h);}
  if(passed||s<coast-1.8||s<NEAR+.3)leaves=true;

  // Broken water takes the wave along that it runs into.
  if(taken.z>0.&&!leaves){
    if(d.x<.1)b.x=max(b.x,taken.x);
    // A high wave that runs over the last of an old bore still has its own fall before it.
    if(b.x>0.||taken.x<=0.){pull=max(pull,vec2(taken.x));b.z=max(b.z,taken.y*(1.-exp(-dt/.2)));}
  }

  // Breaking. The slope of the ground decides how high a wave can stand on its depth (Weggel) and how it falls (Iribarren).
  float slope=max(0.,(ground(ivec2(x,int(row(s-2.4))))-ground(ivec2(x,int(row(s+.6)))))/3.);
  float stands=1.56/(1.+exp(-19.5*slope)),ratio=1.25*h/deep/stands;
  // and the water of the crest may not outrun the wave.
  float runs_=1.75*max(0.,-back.z)/max(.4,speed);
  float ready=max(ratio,runs_)*(1.+.13*uneven(X,seed));
  float flag=0.;
  for(int i=-1;i<=2;i++)flag=max(flag,textureLod(surfPush,vec2((float(x)+.5)/float(last.x+1),(row(s+.3*float(i)))/float(last.y+1)),0.).w);
  ready=mix(d.z,ready,1.-exp(-dt/.12));
  float tau=b.x,unit=sqrt(max(c.x,.06)/G),tick=dt/unit;
  if(tau<=-2.){
    // The front leans over as it nears its limit. From there on nothing holds it.
    float aim=mix(-6.,-2.,smoothstep(.45,1.,ready));
    if(ready>=1.&&h>.05&&tau>-2.02&&!fresh)tau+=tick;
    else tau+=clamp(aim-tau,-.7*tick,1.3*tick);
    // A break runs along the crest, at some metres a second where the water is ready, at walking pace where it is not.
    if(h>.04)tau=max(tau,min(tau+3.*tick,mix(pull.y,pull.x,smoothstep(.45,.9,ready))+tick));
  }else tau=max(tau+tick,min(tau+3.*tick,pull.y+tick));
  tau=min(tau,40.);

  // The roller: the blow and a steep bore feed it, its own friction eats it (after Svendsen). Over deep water it dies.
  float feeds=tau>0.?max(max(smoothstep(.30,.62,h/deep),steep),1.-smoothstep(1.5,5.,tau)):0.;
  float roller=mix(b.z,feeds,1.-exp(-dt/(feeds>b.z?.22:1.1)));
  // Height to draw. The tank has one level at every place, so its waves stay lower than real ones just before they fall.
  // After the fall the sections sink by themselves, to about .65 of this height.
  float over=mix(1.12,1.6,smoothstep(-6.,-1.5,tau))-.06*smoothstep(3.,14.,tau);
  float tall=min(over*h,.12+deep+.2*h),drawn=fresh?tall:mix(d.y,tall,1.-exp(-dt/.09));
  // The clock takes the height at which the lip starts, and keeps it.
  float beat=tau<-1.?mix(c.x,max(.06,drawn),1.-exp(-dt/.15)):c.x;
  float xi=slope/sqrt(max(.03,drawn)/64.); // swell of about 6.5 s
  float falls=smoothstep(.28,.9,xi-.1*max(0.,breeze.x-1.))*smoothstep(.10,.26,drawn)*(1.+.25*uneven(X+3.,seed));
  float kind=tau<-1.?mix(c.z,clamp(falls,0.,1.),1.-exp(-dt/.25)):c.z;
  float opposed=smoothstep(.04,.40,-back.z)*smoothstep(.025,.35,ahead.z)*smoothstep(.008,.045,deep)*smoothstep(.04,.12,h)
    *smoothstep(1.05,1.8,(ahead.z-back.z)/sqrt(G*max(.015,deep)));

  // Shown as long as it stands out. The bore that has come to rest is water like any other.
  float shown=tau>0.?max(smoothstep(.04,.3,roller),1.-smoothstep(5.,12.,tau)):1.;
  shown*=smoothstep(.035,.09,drawn)*smoothstep(.02,.07,h)*(1.-smoothstep(33.5,38.,s))*smoothstep(-1.6,-.4,s-coast);
  shown=leaves||!there?0.:min(shown,room);
  float show=d.x+clamp(shown-d.x,-dt/(leaves?.18:.4),dt/.5);
  // It has reformed: hidden by now, it may rise and break once more.
  if(tau>14.&&show<=0.&&roller<.05&&flag<.2&&h/deep<.42&&!leaves){era+=1.;rank=h;tau=-6.;roller=0.;}
  float sure=clamp(a.w+(leaves||!there?-dt/.45:dt/.3),0.,1.);
  if(sure<=0.)return;
  put=vec4(s,speed,h,sure);
  clock=vec4(tau,(leaves?-1.:1.)*(8.*era+clamp(max(rank,h),.01,7.9)),roller,fresh?trough:mix(b.w,trough,1.-exp(-dt/.1)));
  form=vec4(beat,fresh?crest:mix(c.y,crest,1.-exp(-dt/.1)),kind,seed);
  look=vec4(show,drawn,ready,mix(d.w,opposed,1.-exp(-dt/.08)));
}
