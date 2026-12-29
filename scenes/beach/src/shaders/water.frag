varying vec2 waterAt,waterTilt;
varying vec3 waterPoint;
#ifdef BREAKER
varying vec4 breakerTurn;  // see breaker.vert
varying vec4 breakerIn;
varying vec4 breakerWave;
varying vec4 breakerRoof;
varying vec3 breakerMark;
#else
varying float waterHide;
#endif
#define PI 3.14159265
#ifdef BREAKER
// White water is a thick heap of bubbles. Light enters it, runs about and comes out beside: the side in the shade
// is dim and bluish, never dark, and its relief is soft. view: from the eye, deep: 0 on a lump, 1 between them.
vec3 breakerFoam(vec3 n,vec3 view,float shade,float roof,float deep){
  float turn=dot(n,toLamp),day=smoothstep(-.1,.4,toLamp.y),ahead=max(0.,dot(view,toLamp));
  // The side towards the lamp is bright, the other one gets what wanders through. Against the lamp every thin rim glows.
  float high=smoothstep(.1,.65,toLamp.y),lit=mix(.50,.66,high)*smoothstep(-.1,1.05,turn)*mix(1.,.38,deep)+(.02+.31*day)*high*mix(1.,.72,deep)+.008;
  float rim=pow(1.-clamp(dot(n,-view),0.,1.),3.);
  lit+=(.55*rim+.16*pow(ahead,5.))*ahead*(1.-.75*deep);
  vec3 up=normalize(n+vec3(0.,.8,0.));
  return vec3(.84,.855,.855)*(lampTint*lit*shade*lampPart()+skyLight(up)*roof*mix(mix(vec3(.50,.76,.86),vec3(.90,1.03,1.02),high),vec3(1.),.85*weather.x))*mix(vec3(1.),mix(mix(vec3(.60,.70,.74),vec3(.76,.82,.85),high),vec3(.46,.50,.52),weather.x),deep);
}
#endif
void main(){
  vec2 q=waterAt;
  vec3 p=waterPoint,toEye=cameraPosition-p;
#ifdef BREAKER
  // The two halves of a strip overlap at the blow, or a slit would stay open between them. Before and behind the lip both
  // are the same water.
  float seam=breakerWave.z+fwidth(breakerIn.z),same=30.*(smoothstep(.36,.26,breakerMark.y)+smoothstep(.84,.92,breakerMark.y));
  if(!(breakerWave.z>.01)||(breakerMark.z<.5?breakerIn.z>seam+same:breakerMark.z<1.5&&breakerIn.z<=-same))discard;
#endif
  float share=surfShare(q),far=length(toEye),ground=bed(p.xz),depth=p.y-ground;
  // The cells of the surf would show as steps along the waterline: there the depth is a mean.
  if(share>.5&&depth<.05){
    float mean=.25*(surfAt(q+vec2(.13,.05)).w+surfAt(q+vec2(-.05,.13)).w+surfAt(q-vec2(.13,.05)).w+surfAt(q+vec2(.05,-.13)).w);
    depth=mix(mean,depth,smoothstep(.02,.05,depth));
  }
  if(depth<.0008)discard;
  vec3 v=toEye/far;
  vec2 h2=normalize(v.xz);
#ifdef BREAKER
  // Along a steep face, not across its shadow on the ground.
  float width=min(length(dFdx(p)),length(dFdy(p)));
#else
  float width=min(length(dFdx(q)),length(dFdy(q)));
#endif

  // Slope of the surface: swell or surf, and the wind waves on it.
  vec2 slope=waterTilt;
  float bubbles=0.;
  vec2 uneven=vec2(0.);
  float flat_=1.; // of the glitter that is left on the side of a wave: its own ripples are too short for the pictures
  if(share>0.){
    // The slopes of the tank differ from cell to cell. Their mean is the wave, the rest is roughness: as slopes they would
    // set a row of bright beads on every crest.
    vec2 top=surfLayer(q,0.).yz,one=surfLayer(q-vec2(.12,0.),0.).yz,two=surfLayer(q+vec2(.12,0.),0.).yz,mean=.5*top+.25*(one+two);
    slope+=share*mean;
    uneven=share*.5*((one-top)*(one-top)+(two-top)*(two-top));
    flat_-=.86*share*smoothstep(.05,.22,length(mean));
    bubbles=share*surfLayer(q,1.).w;
  }
#ifdef BREAKER
  float own=clamp(breakerTurn.w,0.,1.);
  vec3 form=normalize(breakerTurn.xyz+vec3(0.,1e-5,0.));
  // As a slope for what asks for one. A face past the vertical stays the steepest slope there is.
  slope=mix(slope,-form.xz/max(form.y,.28),own);
#endif
  // The thinnest water lies on the ground like the wet film of the sand next to it, also around the mound.
  if(share>.5&&depth<.04){
    vec2 lean=(vec2(bed(p.xz+vec2(.05,0.)),bed(p.xz+vec2(0.,.05)))-ground)/.05;
    slope=mix(lean,slope,smoothstep(.004,.04,depth));
  }
#ifdef BREAKER
  vec2 smooth_=slope;
#endif
  float rise=-dot(slope,h2); // the face of a wave that comes up to the eye
  vec4 tilt=swellTilt(q,waterShare(depth))*waterPatch(q);
  slope+=tilt.xy+.6*rainRings(q,width);
  // A thin sheet that runs over the sand is wrinkled by its own flow.
  float sheet=0.;
  if(share>.5&&depth<.3){
    // It keeps some of its wrinkles when it comes to rest: a sudden mirror would lie around the mound like a halo.
    sheet=smoothstep(.0008,.005,depth)*(1.-smoothstep(.08,.3,depth))*max(.5*min(1.,breeze.x+breeze.z),smoothstep(.02,.6,length(surfAt(q).yz)));
    vec4 wrinkle=waterWrinkle(q)*sheet;
    slope+=wrinkle.xy;
    tilt.zw+=wrinkle.zw*sheet;
  }
  // Seen from above the ripples of a steep face are drawn out: there they are laid along the face.
  float face=share*smoothstep(.22,.7,rise);
  if(face>0.){
    vec4 wrinkle=waterWrinkle(q*.6+vec2(0.,p.y*1.3))*face;
    slope+=wrinkle.xy*1.6;
    tilt.zw+=wrinkle.zw*face*2.5;
  }
  // What no picture holds: the finest ripples.
  vec2 rough=tilt.zw+min(uneven,vec2(.03))+(.000008+.0011*min(breeze.x,2.)*smoothstep(.01,.12,depth)+.0011*sheet+.004*weather.z);
#ifdef BREAKER
  // The ripples lie on the wave as it stands, also where it hangs over.
  vec2 ripple=(slope-smooth_)*(1.-.2*own);
  // A steep face draws the ripples out into ribs that run up to the lip. They stay with the wave.
  float drawn=own*smoothstep(-4.5,-1.2,breakerIn.z)*(1.-smoothstep(.55,1.,form.y));
  vec2 rib=vec2(p.x*.62+.11*breakerMark.x,.085*breakerIn.w);
  float ribs=max(3.,log2(1024.*.62*max(width,.0015)));
  ripple.x+=drawn*.85*(textureLod(surfArt,rib+vec2(.006,0.),ribs).z-textureLod(surfArt,rib-vec2(.006,0.),ribs).z);
  vec3 stand=normalize(mix(vec3(-smooth_.x,1.,-smooth_.y),form,own)),right=normalize(vec3(1.,0.,1e-4)-stand*stand.x);
  vec3 n=normalize(stand-ripple.x*right-ripple.y*cross(right,stand));
  slope=smooth_+ripple;
#else
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
#endif
  float c=dot(v,n);
  if(c<.02){n=normalize(n+v*(.02-c)*1.02);c=.02;}

  // Bubbles scatter the reflection over many facets instead of flashing like a mirror.
  rough+=.009*bubbles;
  // Of a rough surface one sees mostly the slopes that face the eye. This is their mean, and how
  // much of the view they fill, for slopes that are normally distributed.
  float sigma=sqrt(dot(rough,h2*h2)),side=sqrt(1.-c*c),a=c/max(side,1e-3)/sigma;
  float peak=.39894*exp(-.5*a*a),part=1./(1.+exp(-1.702*a)),fill=a*part+peak;
  vec3 facing=normalize(n+vec3(h2.x,0.,h2.y)*sigma*part/fill);
  float cosine=min(1.,side*sigma*fill);

  // Mirror of the sky. Rays that would go down meet other waves.
  float gloss=waterFresnel(dot(v,facing));
  vec3 r=reflect(-v,facing);
  float up=r.y;
  r.y=abs(r.y)+.002;
  // At grazing angles a pixel sees a tall, narrow patch of sky. Integrate along
  // elevation with three taps instead of blurring clouds as much across the water.
  // The lower facets reflect more light (Fresnel) than the steeper ones.
  r=normalize(r);
  float radius=sqrt(rough.x+rough.y),width_=mix(.64,1.12,smoothstep(.05,.70,r.y));
  float lod=log2(1.+width_*radius*float(textureSize(skyMap,0).x)/6.2832);
  vec3 sky=skyAt(r,lod);
  if(sigma>.008&&r.y<.72){
    float spread=1.16*sigma;
    vec3 arc=vec3(-r.x*r.y,1.-r.y*r.y,-r.z*r.y)*spread;
    vec3 lower=normalize(r-arc);
    // At the horizon the next crest screens the lowest rays.
    float visible=smoothstep(.0,spread*.8,lower.y);
    vec3 sides=mix(skyAt(normalize(r+arc),lod),skyAt(lower,lod),.62*visible);
    sky=mix(sky,sides,.56*smoothstep(.008,.04,sigma)*(1.-smoothstep(.35,.72,r.y)));
  }
  sky*=mix(.55,1.,smoothstep(-.12,.02,up));

  // What throws the shade stands in the mirror too: leaves instead of blue sky. Foam and floor see less sky there.
  float under=mix(palmLight(p),1.,weather.x),shade=cloudLight(p)*under,roof=palmOpen(p);
#ifdef BREAKER
  // What the wave hides from itself. In the hollow a point sees the sky through the mouth alone, in the trough the
  // wave stands before a part of it. Angles in the section: 0 towards the shore, PI out to sea.
  bool splash=breakerMark.z>1.5;
  // Before the lip curls over nothing begins at its tip: the face darkens slowly downwards.
  float open_=1.-clamp(breakerWave.y,0.,1.);
  float after=splash?1.:smoothstep(.56-.15*open_,.615+.215*open_,breakerMark.y),mouth=PI;
  vec2 crest=breakerRoof.xy-p.zy,tip=breakerRoof.zw-p.zy;
  if(crest.y>0.)mouth=min(mouth,atan(crest.y,crest.x));
  // Close to the tip its direction says nothing, and after the blow it is only a lump among others.
  float gone=smoothstep(0.,1.2,breakerIn.z),lips=smoothstep(.04,.16,length(tip)/max(breakerWave.x,.1))*(1.-gone);
  if(tip.y>0.||tip.x>0.)mouth=mix(mouth,min(mouth,max(0.,atan(tip.y,tip.x))),lips);
  mouth=mix(PI,mouth,own*after*(1.-.45*gone));
  // Clear water is no wall: a low wave and a thin lip let most of the light through, a thick one and foam do not.
  float clear_=.88*exp(-1.9*clamp(breakerIn.y,0.,2.))*(1.-.75*clamp(breakerIn.x,0.,1.));
  roof*=mix(.10+.45*(1.-cos(mouth)),1.,.7*clear_);
  float lit=smoothstep(-.16-.3*gone,.12+.3*gone,mouth-atan(toLamp.y,toLamp.z));
  shade*=mix(1.,mix(lit,1.,clear_),own*after*(1.-.35*gone));
#endif
  vec3 open=skyLight(vec3(0.,1.,0.))*roof;
  sky=mix(open*.14+lampTint*vec3(.05,.052,.03),sky,mix(.25,1.,under));

#ifdef BREAKER
  // Below the horizon the face mirrors the trough, and in the trough stands the wave.
  sky=mix(sky,open*vec3(.18,.27,.28)+lampTint*shade*.03,own*smoothstep(.04,-.22,up));
  sky=mix(sky,open*vec3(.19,.31,.31)+lampTint*cloudLight(p)*vec3(.02,.06,.055)*max(0.,toLamp.y),.8*own*own*after*(1.-smoothstep(-.45,.45,mouth-atan(r.y,r.z))));
#endif

  // The lamp in the slopes that mirror it to the eye (Cox and Munk).
  vec3 middle=normalize(v+lampSeen());
  vec2 off=-middle.xz/max(middle.y,1e-3)-slope,wide=rough+.000012;
  float chance=exp(-.5*dot(off*off,1./wide))/(2.*PI*sqrt(wide.x*wide.y));
  // Real waves have more steep slopes than the normal distribution: a high sun lives on them.
  float steep=.006+.026*min(breeze.x,2.),rare=.15*exp(-.5*dot(off,off)/steep)/(2.*PI*steep)*smoothstep(.02,.25,depth);
  if(rare>1e-4){
    // Laid out on the level sea, or the faces of waves would draw the sparks out.
    float range=cameraPosition.y/max(v.y,2e-4);
    chance+=rare*waterSpark(cameraPosition.xz-v.xz*range,range*length(dFdx(v)),range/cameraPosition.y);
  }
  float low=max(toLamp.y,.004)/sqrt(max(1e-4,1.-toLamp.y*toLamp.y))/sigma;
  float hidden=1./(1.+max(0.,.39894*exp(-.5*low*low)/low-1./(1.+exp(1.702*low))));
  float y2=middle.y*middle.y;
  vec3 glint=lampTint*min(PI*waterFresnel(dot(v,middle))*chance*hidden/(4.*max(cosine,.01)*y2*y2),90.)*shade*lampPart();

  // Under thick foam nothing of the water is seen.
#ifdef BREAKER
  vec4 lace=share>0.?foamAt(p.xz,width):vec4(0.);
  float cover=lace.x*share,air=clamp(breakerIn.x,0.,1.),thick=clamp(breakerIn.y,0.,2.);
  // White water. Its grain belongs to the wave and rolls with it.
  vec2 grain=vec2(p.x+.41*breakerMark.x,breakerIn.w);
  float size=1024.*max(width,.0015);
  float big=textureLod(surfArt,grain*vec2(.27,.34),max(4.,log2(size*.34))).z;
  vec3 near_=textureLod(surfArt,grain.yx*vec2(.83,.74)+.31,max(2.6,log2(size*.83))).xyz;
  vec3 fine=textureLod(surfArt,grain*1.9+.7,max(1.,log2(size*1.9))).xyz;
  // Full of air it is closed, with less it opens into the same net of threads that the old foam behind it has.
  float torn=.30*big+.38*near_.x+.22*fine.x+.10*fine.z-.5;
  float white=smoothstep(.02,.6,own)*smoothstep(-.05,.22,1.30*air-.44+2.3*torn*(1.12-air))*smoothstep(.04,.22,air);
  // Between the lumps it is a little darker.
  float deep=clamp(.92-.85*big-.62*(near_.z-.5)-.40*(fine.z-.5),0.,1.);
  float keep=1.;
  // Where the lip strikes everything turns white at once.
  if(breakerMark.z>.5&&!splash)white=max(white,own*smoothstep(.49,.587,breakerMark.y)*(1.-smoothstep(.815,.873,breakerMark.y))*smoothstep(.62,.30,.5*near_.x+.5*big+.3*fine.x-.75*smoothstep(-.05,.22,breakerIn.z)));
  if(splash){
    // The higher, the more holes, and as it falls it goes to pieces.
    float v=breakerMark.y,holes=.42*near_.x+.34*fine.x+.24*fine.z,left=(.86-.72*v)*(1.-.45*smoothstep(1.2,3.4,breakerIn.z));
    roof*=.45+.35*v;
    keep=smoothstep(-.02,.22,left-holes)*smoothstep(0.,.16,v)*smoothstep(.02,.10,breakerWave.w);
    white=1.;
  }
  // The rim of the falling lip tears into fingers and beads.
  float fall=smoothstep(-1.1,-.05,breakerIn.z)*(1.-smoothstep(.1,.9,breakerIn.z)),rim=1.-smoothstep(0.,.047,abs(breakerMark.y-.6));
  float comb=.55*textureLod(surfArt,vec2(p.x*1.9+.11*breakerMark.x,.21*breakerIn.w),max(3.4,log2(size*1.9))).z+.45*fine.z;
  if(!splash){
    keep*=1.-own*smoothstep(0.,.25,rim*fall-.42-.62*comb);
    white=max(white,own*fall*smoothstep(.15,.70,rim*1.2-.75*comb));
  }
  // The last air that is pressed out of the hollow fills it with white water.
  if(!splash)white=max(white,own*after*(1.-open_)*smoothstep(-.42,-.02,breakerIn.z)*(1.-smoothstep(.77,.845,breakerMark.y))*smoothstep(.30,.62,.55*near_.x+.45*big+.25*smoothstep(-.3,0.,breakerIn.z)));
  if(keep<.02)discard;
  // Bubbles and grains of white water, light grey against white. Far away they run together.
  float speck=.42*near_.x+.33*fine.y+.25*fine.x-.5;
  cover=mix(cover,1.,white);
#else
  vec4 lace=share>0.?foamAt(q,width):vec4(0.);
  float cover=lace.x*share;
#endif
#ifdef BREAKER
  bool buried=cover>.985;
#else
  bool under_=waterHide>.12,buried=under_||cover>.985; // the strip of a wave lies over this
#endif
  glint*=flat_*(1.-smoothstep(.05,.87,max(bubbles,cover)));

  // Into the water. The ray ends on the floor, or leaves through the back of a crest.
  vec3 t=refract(-v,normalize(mix(vec3(0.,1.,0.),n,.85)),.75);
  float sink=max(-t.y,.12),way=depth/sink;
  vec2 end=p.xz+t.xz*min(way,30.);
  way=clamp((p.y-bed(end))/sink,0.,60.);
  end=p.xz+t.xz*min(way,30.);
  float below=way*sink,through=0.;
#ifdef BREAKER
  // Through the thin crest one sees the light behind it.
  through=splash?0.:.85*own*(1.-smoothstep(.015,.20,thick))*(1.-smoothstep(.63-.13*open_,.75+.12*open_,breakerMark.y));
  way=mix(way,1.4*thick,through);
#else
  if(!buried&&share>.5&&rise>.1){
    float top_=p.y-surfAt(p.xz).x,exitDistance=0.;
    for(int i=1;i<=6;i++){
      float d=.09*float(i*i+i)*.5;
      vec3 at=p+t*d;
      float free=at.y-surfAt(at.xz).x-top_;
      // The rough back of a breaker transmits only a fraction of the
      // rays that graze it. A binary exit gives sharp holes at sunset.
      float visible=smoothstep(-.035,.25,free)*(1.-smoothstep(1.,2.,d));
      exitDistance+=d*max(0.,visible-through);
      through=max(through,visible);
    }
    float path=exitDistance/max(.001,through);
    through*=.36*smoothstep(.1,.38,rise);
    way=mix(way,path,through);
  }
#endif
  vec3 lightDown=refract(-toLamp,vec3(0.,1.,0.),.75),lose=waterTake+waterGive;
  float slant=1./max(-lightDown.y,.4),enters=(1.-waterFresnel(max(toLamp.y,.06)))*max(toLamp.y,.03);
  // Surf stirs the sand up.
  float stirred=0.;
  vec3 dust=vec3(0.);
  if(share>0.){
    // [part C] Clouds of sand go out to sea with the undertow, below the foam. Where water has just broken it is milky with air.
    vec2 stir=surfStir(q);
    stirred=share*(.85*stir.x+.05*(1.-smoothstep(.1,.9,depth)));
    float milk=share*(.55*bubbles/max(share,.001)+.30*smoothstep(.12,.7,stir.y)*surfFoam(q).x)*smoothstep(.03,.2,depth);
    dust=vec3(.62,.52,.36)*stirred*1.6+vec3(.80,.90,.90)*milk;
    lose+=vec3(.42,.40,.42)*milk;
  }
  // Bad weather stirs it up everywhere, the sea turns grey and green.
  float muddy=weather.x*(.18+.82*weather.y);
  vec3 murk=vec3(.13,.105,.092)*muddy;
  dust+=murk;
  lose+=dust*.55+stirred*.35+murk*.45+vec3(.02,.07,.09)*muddy;
  vec3 left=exp(-lose*way),end_=vec3(0.);
  if(!buried&&through<1.&&below<26.){
    // At the edge the floor is as dark as the wet sand beside it.
    Sand sand=sandAt(end,mix(1.,.45,smoothstep(0.,.15,below)),max(width,.01));
    float net=waterNet(end-lightDown.xz*below*slant,below,max(width,.02));
    end_=sand.albedo*(lampTint*shade*enters*mix(1.,net,smoothstep(.03,.25,below)*(1.-stirred))*exp(-lose*below*slant)
      +open*.9*exp(-lose*below*1.25))*(1.-smoothstep(15.,26.,below));
  }
  if(through>0.){
    // Behind the crest lies the sea under the low sky, and the lamp shines through the rough back.
    float ahead=max(0.,dot(-v,toLamp));
    vec3 behind=mix(skyAt(normalize(vec3(-v.x,.12,-v.z)),5.)*.42,open*vec3(.16,.27,.25),.66)
      +lampTint*shade*vec3(.035,.20,.17)*exp((ahead-1.)*14.);
#ifdef BREAKER
    behind*=vec3(1.22,1.42,1.38)*exp(-vec3(2.4,.6,.8)*thick)*(1.+clamp(1.7*ripple.x+1.2*ripple.y,-.45,.6));
#endif
    end_=mix(end_,behind,through);
  }
  // Light scattered on the way, most of it forward: against the lamp the water glows.
  vec3 inside=(lampTint*shade*enters*(.8+1.6*pow(max(0.,-dot(t,lightDown)),4.))+open)*.33*(waterGive+dust)/lose;
  vec3 colour=mix(inside*(1.-left)+end_*left,sky,gloss)+glint;
#ifdef BREAKER
  {
    // Light wanders inside the wave: the sky from above, the lamp from behind. The farther it has come, the greener it is.
    float ahead=max(0.,dot(-v,toLamp));
    vec3 soak=exp(-vec3(2.6,.62,.72)*thick-vec3(.36,.20,.20));
    float body=(1.-exp(-thick/.09))*exp(-.55*thick);
    vec3 sun=lampTint*cloudLight(p)*lampPart(),glow=soak*body*(open*.15+sun*(.15*max(toLamp.y,0.)+.01+.13*ahead*ahead*ahead));
    // The ripples of the surface gather this light in some places and take it from others.
    float lens=clamp(1.+2.4*ripple.y+1.6*ripple.x,.45,1.8);
    colour+=own*glow*lens*(1.-gloss)*mix(1.,.6,after*smoothstep(-1.5,-.2,breakerIn.z));
  }
#endif

  // Foam lies on top, with a relief of its own.
  if(breeze.x>1.&&share<1.){
    // White horses: only where a strong wind folds the crests.
    float cap=waterCap(q,width)*(1.-share)*smoothstep(1.,1.5,breeze.x)*(1.-smoothstep(300.,1200.,far));
    colour=mix(colour,waterFoam(slope*.5,shade,1.),cap);
  }
#ifdef BREAKER
  if(cover>0.){
    // Old foam that a wave lifts lies on its face and is lit there from all sides, like the water under it.
    vec3 thin=mix(waterFoam(slope*.7+lace.zw,shade,roof),breakerFoam(normalize(n+vec3(-lace.z,0.,-lace.w)*.5),-v,mix(shade,cloudLight(p)*under,.45),max(roof,.45),.35),smoothstep(.1,.6,own))*lace.y;
    if(white>0.){
      // Its lumps, finer than the net, as soft as light that wanders makes them.
      const float e=.05;
      vec2 at=grain*vec2(.27,.34);
      float lod=max(4.,log2(size*.34));
      vec2 round_=vec2(textureLod(surfArt,at+vec2(e*.27,0.),lod).z,textureLod(surfArt,at+vec2(0.,e*.34),lod).z)-big;
      // The relief of foam is soft, grain is what one sees of it.
      vec3 body_=normalize(stand+vec3(0.,.50,.38));
      vec3 lump=normalize(body_-clamp(.045*round_.x/e,-.5,.5)*right-clamp(.045*round_.y/e,-.5,.5)*cross(right,stand)-.40*(near_.z-.5)*right-.40*(fine.z-.5)*cross(right,stand)-.22*(fine.x-.5)*right);
      // Where the strip runs out it looks like the foam around it.
      vec3 heap=breakerFoam(lump,-v,mix(shade,cloudLight(p)*under,.16),roof,deep);
      heap=mix(waterFoam(slope*.7,shade,roof)*(1.-.25*deep),heap,smoothstep(.08,.8,own));
      thin=mix(thin,heap*(1.+.40*speck),white);
    }
    colour=mix(colour,thin,cover);
  }
#else
  if(cover>0.)colour=mix(colour,waterFoam(slope*.7+lace.zw,shade,roof)*lace.y,cover);
#endif
#ifndef BREAKER
  // Should the strip leave a gap, the sea shows there in its own colour, without the floor.
  if(under_)colour+=(1.-gloss)*left*open*vec3(.10,.19,.18);
#endif
  colour=haze(colour,p,cameraPosition);
  // The simulation ends at s = 6: a very high wave thins out before that line.
  float alpha=max(smoothstep(.0008,.016,depth),cover)*smoothstep(6.05,6.9,-q.y);
#ifdef BREAKER
  alpha*=keep;
#endif
  gl_FragColor=vec4(min(colour,vec3(90.))*alpha,alpha);
}
