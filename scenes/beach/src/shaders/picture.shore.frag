// Everything below the horizon: a ray from the eye meets the simulated surface or the sand.
uniform sampler2D surfMap,surfFoam,surfFlow,waveMap,foamMap,sandMap,shadeMap;
uniform vec4 surfPlace;
uniform vec2 surfTurn;   // age of the two patterns of foam, 0..1
uniform vec3 palmPlace;  // x of the trunk, shift of its layers in photo pixels, share of the shadow
uniform vec4 strength;   // wind, waves, way of the clouds to the right and to the viewer
const float eyeHeight=3.6;

vec2 surfUV(vec2 q){return (q-surfPlace.xy)/surfPlace.zw;}
// The swell farther out, continued from the open side of the tank with the speed of shallow water.
const float seam=SEAM;
vec3 swell(vec2 q){ // height, slope to the right, slope out to sea
  float depth=.86+.036*(q.y-seam),first=.86;
  float way=2.*(sqrt(depth)-sqrt(first))/(.036*3.132),k=1./(3.132*sqrt(depth)),fade=pow(first/depth,.25)*SWELL*strength.y/(.72+.28*max(1.,strength.y));
  vec3 sum=vec3(0.);
  for(int i=0;i<8;i++){
    vec4 w=train[i];
    float a=w.x*(clock+way)+w.z*q.x+w.w;
    sum+=w.y*vec3(cos(a),-w.z*sin(a),-w.x*k*sin(a));
  }
  return sum*fade;
}
// Height of what the ray can meet.
float surface(vec2 q){
  vec4 v=textureLod(surfMap,surfUV(q),0.);
  float far=smoothstep(seam-5.,seam,q.y),h=max(v.x,v.w);
  if(far>0.)h=mix(h,swell(q).x,far);
  return h;
}

// Way of a pattern after some time, in repeats: whole ones when the clock begins anew.
float drift(float speed){return round(speed*628.31853)/628.31853*clock;}
// Wind waves: five sizes of one pattern, each as fast as waves of its length are. The part that is
// finer than a pixel goes into the roughness of the surface. xy: slopes, z: variance of the rest.
vec3 ripples(vec2 q,float depth,vec2 foot){
  vec3 sum=vec3(0.);
  float calm=smoothstep(.0,.55,depth);
  float lengths[5]=float[](11.,4.1,1.5,.52,.17),steep[5]=float[](.050,.062,.064,.062,.058),turn[5]=float[](.21,-.33,.42,-.12,.30);
  for(int i=0;i<WAVES;i++){
    float l=lengths[i],size=steep[i]*strength.x*mix(calm,1.,float(i)*.12)*smoothstep(0.,.04*l+.01,depth);
    if(i<2)size*=mix(smoothstep(6.,30.,q.y-10.),1.,.25);
    float speed=min(sqrt(1.56*l),2.9);
    float seen=exp(-pow(foot.y/l*1.6,2.))*exp(-pow(foot.x/l*1.6,2.));
    sum.z+=size*size*(1.-seen*seen);
    if(seen<.02)continue;
    for(int j=0;j<(i<3?CROSS:1);j++){
      float a=turn[i]+(j==0?0.:-.62)-.10,c=cos(a),s=sin(a),tile=11.*l*(j==0?1.:1.31);
      mat2 m=mat2(c,-s,s,c);
      // Along the pattern the waves run down its columns: out to sea is up.
      vec2 p=m*q,uv=p/tile+vec2(0.,drift(speed/tile));
      vec2 g=(textureGrad(waveMap,uv,m*vec2(foot.x,0.)/tile,m*vec2(0.,foot.y)/tile).rg-.502)*8.*vec2(1.,-1.);
      sum.xy+=size*(CROSS==1||i>2?1.:.72)*(vec2(g.x,g.y)*m);
    }
  }
  // Far out only long waves are wider than a pixel: two neighbouring sizes of them pass into each other.
  float k=log2(max(1.,foot.y*3.4/11.)),near=floor(k),part=k-near;
  if(foot.y>1.2)for(int i=0;i<2;i++){
    float l=11.*exp2(near+float(i)),tile=l*5.,speed=sqrt(1.56*min(l,60.));
    vec2 g=(textureGrad(waveMap,vec2(q.x*.43+q.y*.2,q.y)/tile+vec2(0.,drift(speed/tile)),vec2(foot.x/tile,0.),vec2(0.,foot.y/tile)).rg-.502)*8.;
    sum.xy-=vec2(-.3*g.x,g.y)*.046*strength.x*(i==0?1.-part:part)*smoothstep(1.2,3.,foot.y);
  }
  return sum;
}
// Patches of cloud shadow that travel over sea and beach.
float cloudLight(vec2 q){
  if(toLamp.y<.09)return 1.;
  vec2 p=vec2(q.x,q.y)+vec2(toLamp.x,-toLamp.z)/toLamp.y*900.+strength.zw;
  float a=textureLod(cloudMap,p/2900.,4.6).b*.62+textureLod(cloudMap,p.yx/1300.+.3,3.4).b*.38;
  float shade=smoothstep(.54,.70,a+.6*(.5-cloudCover.x))*smoothstep(.09,.24,toLamp.y);
  return 1.-shade*mix(.38,.68,smoothstep(30.,140.,q.y));
}
// The shadow of the palm: its own picture, turned to face the lamp and thrown on the ground.
float trunkLine(float row){return 2318.+197.*pow(clamp((row-505.)/695.,0.,1.),1.35);}
float palmLight(vec3 p){
  float flat_=length(toLamp.xz);
  if(palmPlace.z<=0.||flat_<.02)return 1.;
  vec2 way=toLamp.xz/flat_,right=vec2(-way.y,way.x),foot=vec2(palmPlace.x,-9.3)-p.xz;
  float k=dot(foot,way)/flat_,row;
  for(int i=0;i<2;i++){
    row=521.+(3.6-p.y-k*toLamp.y)*197.4;
    k=dot(foot+vec2((trunkLine(row)-2510.)/197.4,0.),way)/flat_;
  }
  if(k<-.2)return 1.;
  float fore=smoothstep(-.2,.05,k);
  k=max(k,0.);
  // The ground before the mound lies lower than the foot of the trunk.
  row=min(1196.,521.+(3.6-p.y-k*toLamp.y)*197.4);
  float line=trunkLine(row),x=line+dot(k*toLamp.xz-foot-vec2((line-2510.)/197.4,0.),right)*197.4;
  vec2 uv=vec2((x-1760.)/960.,row/1216.);
  if(uv.x<-.05||uv.x>1.05||uv.y>1.02||uv.y<-.05)return 1.;
  // The sun is half a degree wide, haze makes it wider.
  float blur=.7+k*(.0105+.012*exp(-9.*toLamp.y))*197.4,lod=max(0.,log2(blur*.55)-1.);
  float sum=0.;
  for(int i=0;i<4;i++){
    float a=float(i)*1.5708+.6;
    sum+=textureLod(shadeMap,uv+vec2(cos(a),sin(a))*blur*.27/vec2(960.,1216.),lod).r;
  }
  return 1.-.97*fore*palmPlace.z*sum*.25*smoothstep(-.05,0.,uv.x)*(1.-smoothstep(1.,1.05,uv.x));
}

vec3 lit(vec3 n){return sky*(.72+.28*n.y)+low*max(0.,-n.z)*.55+flashLight(n);}
// Mirror image of the lamp in a rough surface. slope: of the ground or water, rough: variance of
// the slopes that are too fine to see.
vec3 sparkle(vec3 v,vec2 slope,float rough,float limit){
  vec3 h=toLamp-v;
  h/=length(h);
  if(h.y<.05||toLamp.y<-.02)return vec3(0.);
  vec2 off=vec2(-h.x,h.z)/h.y-slope;
  float s=rough*.5+.00004,p=exp(-dot(off,off)/(2.*s))/(2.*PI*s);
  float f=.02+.98*pow(1.-clamp(dot(h,toLamp),0.,1.),5.);
  return lamp*min(limit,PI*f*p/(4.*max(.06,-v.y)*h.y*h.y*h.y*h.y));
}

// Far waves are finer than the picture, but their flashes are seen one by one. px: place in the photo.
float flashes(vec2 px,float far){
  float live=step(1e-4,strength.x+strength.y);
  vec2 c=px/vec2(5.2,2.3);
  float a=noise(c+256.*vec2(drift(.013),drift(.0041))*live),b=noise(c*vec2(.61,1.37)+vec2(31.-256.*drift(.0092)*live,77.));
  return mix(1.,min(9.,pow(a*b*3.3,3.)*1.45),far);
}
// White horses: crests of the two longest wind waves of ripples() that a storm tears open.
float caps(vec2 q,vec2 foot){
  float force=smoothstep(1.3,2.4,strength.x);
  if(force<=0.)return 0.;
  float sum=0.,fall=0.;
  for(int i=0;i<2;i++){
    float l=i==0?11.:4.1,a=i==0?.11:-.43,tile=11.*l,c=cos(a),s=sin(a),part=i==0?5.:3.4;
    mat2 m=mat2(c,-s,s,c);
    vec2 at=m*q/tile+vec2(0.,drift(min(sqrt(1.56*l),2.9)/tile)),gx=m*vec2(foot.x,0.)/tile,gy=m*vec2(0.,foot.y)/tile;
    float high=textureGrad(waveMap,at,gx,gy).b;
    sum+=(high-.5)*part;
    fall+=(high-textureGrad(waveMap,at-m*vec2(0.,.55+.3*foot.y)/tile,gx,gy).b)*part;
  }
  // Only the front of a crest breaks, a narrow band that falls towards the beach.
  float front=mix(smoothstep(.02,.30,fall),.6,smoothstep(2.,14.,foot.y));
  vec2 p=vec2(q.x,q.y+2.*clock);
  float torn=textureGrad(foamMap,p/6.1,vec2(foot.x/6.1,0.),vec2(0.,foot.y/6.1)).r-.5;
  // No crest breaks over its whole length.
  torn+=2.6*(textureLod(cloudMap,vec2(p.x/47.,p.y/160.),max(1.,log2(foot.x*11.))).b-.58);
  float group=textureLod(cloudMap,(q+vec2(0.,1.3*clock))/420.,3.).b-.5;
  // Far out a pixel holds several of them.
  float soft=.42+.5*smoothstep(1.5,20.,foot.y);
  return force*front*smoothstep(-soft,soft,sum+1.1*torn+1.1*group-mix(1.5,1.08,force))*mix(.75,.10,smoothstep(.4,5.,foot.y));
}
struct Foam{float cover,relief,bump;};
// The foam as one sees it. Two patterns drift with the water and take turns.
Foam lace(vec2 q,vec2 foot,vec4 flow,float cover,float fresh){
  vec2 a=q-flow.xy,b=q-flow.zw+vec2(1.37,.61);
  float turn=smoothstep(.25,.75,abs(surfTurn.x*2.-1.));
  vec2 gx=vec2(foot.x,0.),gy=vec2(0.,foot.y);
  vec3 big=mix(textureGrad(foamMap,a/3.1,gx/3.1,gy/3.1).rgb,textureGrad(foamMap,b/3.1,gx/3.1,gy/3.1).rgb,turn);
  vec3 small=mix(textureGrad(foamMap,a.yx/1.07,gx.yx/1.07,gy.yx/1.07).rgb,textureGrad(foamMap,b.yx/1.07,gx.yx/1.07,gy.yx/1.07).rgb,turn);
  float keep=big.r*.62+small.r*.38,soft=.04+.30*length(foot)/(length(foot)+.09);
  float need=1.-cover*1.12;
  Foam f;
  float over=keep*.84+.08-need;
  // A single skin of bubbles is half clear.
  f.cover=smoothstep(-soft,soft,over)*smoothstep(0.,.10,cover)*mix(.62,1.,smoothstep(0.,.30,over+.4*fresh));
  // Bubbles lie thickest far from the holes.
  f.relief=.50+.42*big.g+.42*(small.g-.5)+.16*(small.b-.4)*(1.-smoothstep(.004,.03,foot.x))+.12*fresh;
  // The side of a lump that faces the lamp is brighter.
  vec2 to=vec2(toLamp.x,-toLamp.z)*.035;
  f.bump=(big.g-textureGrad(foamMap,(turn<.5?a+to:b+to)/3.1,gx/3.1,gy/3.1).g)*(1.-smoothstep(.015,.06,foot.x));
  return f;
}

vec3 sandColour(vec2 q,float wet){
  float tone=.94+.12*textureLod(cloudMap,q/7.3,1.).b;
  return mix(vec3(.50,.405,.295),vec3(.245,.182,.118),wet)*tone;
}
// The beach itself. px: place in the photo, wet and film as in the simulation.
vec3 beach(vec3 p,vec2 q,vec2 px,vec3 v,vec2 foot,vec4 state,float shade){
  float ragged=textureLod(cloudMap,q/3.7,2.5).b-.5+.4*(textureLod(cloudMap,q/.9,2.5).b-.5),wet=smoothstep(.04,.80,state.z+.16*ragged*step(.001,state.z)),film=state.w*wet;
  if(weather.w>0.){
    // Rain darkens all sand. Water stands in shallow pools between the ridges.
    float pool=smoothstep(.52,.80,textureLod(cloudMap,q*vec2(.31,.55),3.).b*.75+textureLod(cloudMap,q*vec2(1.3,1.9)+.4,3.).b*.25);
    wet=max(wet,weather.w*(.92+.25*ragged));
    film=max(film,weather.w*(.10+.80*pool*smoothstep(0.,.6,weather.z)));
  }
  float grain=noise(q*vec2(420.,420.))*.6+noise(q*170.)*.4-.5,seen=(1.-smoothstep(.003,.012,foot.x));
  vec3 albedo=sandColour(q,wet)*(1.+.22*grain*seen*(1.-film));
  vec2 slope=vec2(0.);
  if(px.y>1196.){
    vec2 at=vec2((px.x-palmPlace.y)/2720.,(px.y-1196.)/334.),one=vec2(grainOf(),0.);
    vec3 photo=textureGrad(sandMap,at,one/2720.,one.yx/334.).rgb;
    photo=pow(photo,vec3(2.2))/.42;
    // Under a high sun the hollows are filled with light.
    albedo*=mix(vec3(1.),pow(photo,vec3(mix(1.12,.72,smoothstep(.05,.6,toLamp.y))*(1.-.35*weather.w))),1.-film);
  }
  float plain=(1.-smoothstep(1200.,1270.,px.y)),soft=(textureLod(cloudMap,q*vec2(.9,.35),2.).b-.5)*plain;
  albedo*=1.+.10*soft*(1.-film);
  slope=vec2(0.,.02*soft);
  vec3 n=normalize(vec3(-slope.x,1.,slope.y-.085));
  float open=1.-.55*exp(-dot((p.xz-vec2(palmPlace.x,-9.3))*vec2(1.2,1.5),(p.xz-vec2(palmPlace.x,-9.3))*vec2(1.2,1.5))*1.6)*palmPlace.z;
  // Sand is rough: even low light brings out half of its brightness.
  // A low lamp behind the viewer reaches the upper beach, which is flatter, before the slope to the sea.
  float fall=toLamp.z>0.?.085*(1.-exp(.185*min(0.,q.y-shoreline(q.x)))):0.;
  float face=max(0.,dot(n+vec3(0.,0.,fall),toLamp));
  vec3 c=albedo*(lamp*shade*face*(1.+.35*(1.-face))+lit(n)*open);
  if(wet>0.){
    // Water between the grains mirrors the sky, smooth as long as a film stands on it.
    float rough=mix(.05,.0012,film)+.0006,cosine=clamp(-v.y,.02,1.);
    float f=.02+.98*pow(1.-cosine,5.)/(1.+14.*sqrt(rough));
    vec2 tilt=(textureLod(waveMap,q/1.9+.1,2.).rg-.502)*.06*(1.-.6*film)+rainRings(q,sqrt(foot.x*foot.y))*film*.5;
    vec3 r=reflect(v,normalize(vec3(-tilt.x,1.,tilt.y)));
    r.y=abs(r.y)+.25*sqrt(rough);
    c=mix(c,dome(normalize(r)),min(1.,f*(1.+1.4*weather.w))*wet*mix(.55,1.,film)*open);
    c+=sparkle(v,tilt,rough,30.)*wet*wet*mix(.05,.8,film)*shade;
  }
  return c;
}

void main(){
  vec2 px=framePlace();
  float grain=grainOf(),down=max(px.y-521.,.25)/1836.,side=(px.x-1360.)/1836.;
  vec3 v=normalize(vec3(side,-down,-1.));
  // The first meeting of the ray with the waves lies between the heights of crest and trough.
  float s=eyeHeight/down;
  vec2 q;
  float high=.30+.42*min(2.,strength.y);
  bool near=s<SHORE;
  if(!near&&s<44.){
    float from=max(SHORE,(eyeHeight-high)/down),to=(eyeHeight+.28*min(2.,strength.y)+.02)/down,last=from,over=1.;
    float flat_=s;
    s=to;
    for(int i=1;i<=STEPS;i++){
      float here=mix(from,to,float(i)/float(STEPS)),gap=eyeHeight-down*here-surface(vec2(side*here,here));
      if(gap<0.){
        float a=last,b=here,ga=over,gb=gap;
        for(int k=0;k<2;k++){
          float m=a+(b-a)*ga/(ga-gb),g=eyeHeight-down*m-surface(vec2(side*m,m));
          if(g<0.){b=m;gb=g;}else{a=m;ga=g;}
        }
        s=a+(b-a)*ga/(ga-gb);
        break;
      }
      last=here;over=gap;
    }
    // Farther out the waves are too low to hide each other.
    s=mix(s,flat_,smoothstep(34.,44.,flat_));
  }
  q=vec2(side*s,s);
  if(!near&&s<14.){vec4 w=textureLod(surfMap,surfUV(q),0.);near=w.x<=w.w-.002;}
  if(near){
    // Dry ground, finer than the cells of the tank know it.
    float a=s*.84,b=s*1.03+.05,ga=eyeHeight-down*a-bed(vec2(side*a,-a)),gb=eyeHeight-down*b-bed(vec2(side*b,-b));
    for(int i=0;i<4;i++){
      s=a+(b-a)*ga/(ga-gb);
      float g=eyeHeight-down*s-bed(vec2(side*s,-s));
      if(g>0.){a=s;ga=g;}else{b=s;gb=g;}
    }
    q=vec2(side*s,s);
  }
  float height=eyeHeight-down*s;
  vec3 p=vec3(q.x,height,-s);
  vec2 foot=vec2(s,s*s/eyeHeight)*grain/1836.;
  float shade=cloudLight(q)*veil(),floor_=bed(p.xz);
  // A lamp behind the viewer throws the shadow far out over the water.
  if(s<16.||toLamp.z>0.&&s<140.)shade*=palmLight(p);

  // Wind and swell at the place.
  float inTank=1.-smoothstep(seam-5.,seam,s);
  vec4 state=vec4(0.),flow=vec4(0.),view=vec4(height,0.,0.,floor_);
  vec2 uv=surfUV(q),slope=vec2(0.);
  if(inTank>0.){
    view=textureLod(surfMap,uv,0.);
    state=textureLod(surfFoam,uv,0.);
    flow=textureLod(surfFlow,uv,0.);
    slope=view.yz*inTank;
  }
  if(inTank<1.)slope+=swell(q).yz*(1.-inTank)*(1.-smoothstep(120.,420.,s));
  // The edge of a sheet of water is ragged by the grains and by its own skin.
  float ragged=(textureLod(cloudMap,q/2.9,3.).b-.5)*.014+(textureLod(cloudMap,q/.71,3.).b-.5)*.0035;
  float depth=inTank>0.?view.x-floor_+ragged*(1.-smoothstep(.0,.12,view.x-floor_)):height-floor_;
  vec3 c;
  float edge=smoothstep(0.,.012,depth);
  bool dry=near||depth<=0.;
  vec3 sand=vec3(0.);
  if(dry||edge<1.)sand=beach(p,q,px,v,foot,state,shade);
  if(dry)c=sand;
  else{
    vec3 wave=ripples(q,depth,foot);
    slope+=wave.xy+rainRings(q,sqrt(foot.x*foot.y));
    // Faces that lean away from the eye hide behind their own crests.
    float hide=slope.y+.62*down;
    slope.y=.5*(hide+sqrt(hide*hide+.09*down*down))-.62*down;
    // Broken water is rough.
    float rough=wave.z+.0009*strength.x+.02*state.y+.0002+.003*smoothstep(25.,300.,s)+.006*weather.z;
    vec3 n=normalize(vec3(-slope.x,1.,slope.y));
    float cosine=max(.0,-dot(v,n)),spread=sqrt(rough);
    cosine=sqrt(cosine*cosine+.35*rough);
    float f=.02+.98*pow(1.-min(1.,cosine),5.*exp(-2.69*spread))/(1.+22.7*pow(spread,1.5));
    vec3 r=reflect(v,n);
    r.y=abs(r.y)+.75*spread;
    vec3 mirror=dome(normalize(r));

    // Clear water over sand: the light goes down and up again and loses its red first.
    float path=depth*(1.32+.6/max(.35,toLamp.y+.35));
    // Bad weather stirs the sand up, the sea turns grey and green.
    float muddy=weather.x*(.18+.82*weather.y);
    vec3 through=exp(-(vec3(.62,.075,.066)+muddy*vec3(.50,.42,.52))*path);
    vec2 bent=q+vec2(side,1.)*depth*.75;
    float shimmer=0.;
    if(depth<2.5&&s<60.){
      // Waves gather the sun into moving nets of light on the floor.
      float a=textureLod(waveMap,bent/2.3+vec2(0.,drift(.18)),1.).b,b=textureLod(waveMap,bent.yx*vec2(1.,-1.)/1.9+vec2(drift(.16),0.),1.).b;
      shimmer=(pow(max(0.,1.-abs(a-b)*3.2),3.)-.42)*smoothstep(.03,.2,depth)*(1.-smoothstep(.4,1.6,depth))*exp(-foot.y*6.)*min(1.,strength.x+strength.y);
    }
    float sun=clamp(toLamp.y,0.,1.);
    vec3 above=lamp*shade*sun*(1.-.5*pow(1.-sun,4.))+sky*.95;
    vec3 floorLight=vec3(.43,.385,.30)*(above+lamp*shade*sun*shimmer*.6);
    // A storm keeps the whole surf white with old foam.
    float froth=smoothstep(1.35,2.4,strength.x)*inTank*smoothstep(.02,.2,depth);
    if(froth>0.)state.x=max(state.x,froth*(.20+.62*smoothstep(.3,.75,textureLod(cloudMap,(q-flow.xy*.5)/23.,3.).b)));
    float stirred=clamp(state.x*.6+state.y,0.,1.);
    vec3 body=mix(vec3(.005,.040,.078),vec3(.022,.150,.158),exp(-depth*.16));
    body=mix(body,vec3(.092,.118,.115),muddy*.9);
    body=mix(body,vec3(.16,.21,.18),stirred*.42);
    vec3 below=floorLight*through+body*above*(1.-exp(-path*mix(.32,1.7,stirred)));
    // A crest against the light is a window of green glass.
    float face=max(0.,slope.y),thin=smoothstep(.03,.30,height)*smoothstep(.08,.5,face)*(1.-smoothstep(25.,70.,s));
    below+=vec3(.045,.23,.165)*(lamp*shade*(.35+.65*max(0.,dot(v,toLamp)))+low*.5)*thin*(1.-.85*muddy);
    vec3 light=sparkle(v,slope,rough,60.)*shade*mix(1.,.42,smoothstep(.04,.2,toLamp.y))*(disc.x>0.?1.:.65);
    // Small wrinkles of a thin sheet let one see the sand through it.
    c=mix(below,mirror,f*mix(.62,1.,smoothstep(.02,.25,depth)));
    // Under grey clouds the green fades.
    c=mix(c,dot(c,vec3(.2126,.7152,.0722))*vec3(.95,1.01,1.),.66*muddy);
    if(light.g>.002)c+=light*flashes(px,smoothstep(.04,.3,foot.y)*.96);

    if(state.x>.004&&inTank>0.){
      Foam o=lace(q,foot,flow,state.x*inTank,state.y);
      vec3 m=normalize(vec3(-slope.x*.8,1.,slope.y*.8));
      float ndl=max(0.,dot(m,toLamp)+.9*o.bump*(1.-toLamp.y));
      // Light wanders inside foam: its shaded side is not dark.
      vec3 white=.90*o.relief*(lamp*shade*(.88*ndl+.06*max(0.,dot(v,toLamp))+.10*sun)+lit(m)*1.05);
      c=mix(c,white,o.cover*.94);
    }
    float cap=caps(q,foot)*(1.-inTank);
    if(cap>.01){
      Foam o=lace(q,foot,vec4(0.,-2.,0.,-2.)*clock,cap,.4);
      c=mix(c,.92*o.relief*(lamp*shade*(.6*sun+.12)+lit(normalize(vec3(-slope.x,1.,slope.y)))*1.05),o.cover*.92);
    }
    c=mix(sand,c,edge);
    // The foremost bubbles push a narrow seam before them.
    float seamLine=smoothstep(.0,.010,depth)*(1.-smoothstep(.014,.040,depth))*smoothstep(.02,.3,state.x+.3*state.w);
    c=mix(c,.80*(lamp*shade*(.5*sun+.12)+lit(vec3(0.,1.,0.))),seamLine*.55);
  }
  // Air before the far sea. The horizon stays a line.
  float far=1.-exp(-s/16000.);
  vec3 rim=dome(vec3(v.x,.012,v.z));
  c=mix(c,rim,far*.85);
  c=mix(rim,c,rainPass(s,vec2(side,-1.)));
  c+=glare(v)*.8;
  vec3 seen=develop(c);
  colour=vec4(seen+dither(),clamp((px.y-521.)/grain+.5,0.,1.));
}
