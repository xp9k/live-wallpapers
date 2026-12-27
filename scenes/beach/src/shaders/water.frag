varying vec2 waterAt,waterTilt;
varying vec3 waterPoint;
#define PI 3.14159265
void main(){
  vec2 q=waterAt;
  vec3 p=waterPoint,toEye=cameraPosition-p;
  float share=surfShare(q),far=length(toEye),ground=bed(p.xz),depth=p.y-ground;
  // The cells of the surf would show as steps along the waterline: there the depth is a mean.
  if(share>.5&&depth<.05){
    float mean=.25*(surfAt(q+vec2(.13,.05)).w+surfAt(q+vec2(-.05,.13)).w+surfAt(q-vec2(.13,.05)).w+surfAt(q+vec2(.05,-.13)).w);
    depth=mix(mean,depth,smoothstep(.02,.05,depth));
  }
  if(depth<.0008)discard;
  vec3 v=toEye/far;
  vec2 h2=normalize(v.xz);
  float width=min(length(dFdx(q)),length(dFdy(q)));

  // Slope of the surface: swell or surf, and the wind waves on it.
  vec2 slope=waterTilt;
  if(share>0.)slope+=share*surfSlope(q);
  // The thinnest water lies on the ground like the wet film of the sand next to it, also around the mound.
  if(share>.5&&depth<.04){
    vec2 lean=(vec2(bed(p.xz+vec2(.05,0.)),bed(p.xz+vec2(0.,.05)))-ground)/.05;
    slope=mix(lean,slope,smoothstep(.004,.04,depth));
  }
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
  vec2 rough=tilt.zw+(.00006+.0011*min(breeze.x,2.)*smoothstep(.01,.12,depth)+.0011*sheet+.004*weather.z);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  float c=dot(v,n);
  if(c<.02){n=normalize(n+v*(.02-c)*1.02);c=.02;}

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
  float lod=log2(1.+1.6*sqrt(rough.x+rough.y)*float(textureSize(skyMap,0).x)/6.2832);
  vec3 sky=skyAt(normalize(r),lod)*mix(.55,1.,smoothstep(-.12,.02,up));

  // What throws the shade stands in the mirror too: leaves instead of blue sky. Foam and floor see less sky there.
  float under=mix(palmLight(p),1.,weather.x),shade=cloudLight(p)*under,roof=palmOpen(p);
  vec3 open=skyLight(vec3(0.,1.,0.))*roof;
  sky=mix(open*.14+lampTint*vec3(.05,.052,.03),sky,mix(.25,1.,under));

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
  vec4 lace=share>0.?foamAt(q,width):vec4(0.);
  float cover=lace.x*share;
  bool buried=cover>.985;

  // Into the water. The ray ends on the floor, or leaves through the back of a crest.
  vec3 t=refract(-v,normalize(mix(vec3(0.,1.,0.),n,.85)),.75);
  float sink=max(-t.y,.12),way=depth/sink;
  vec2 end=p.xz+t.xz*min(way,30.);
  way=clamp((p.y-bed(end))/sink,0.,60.);
  end=p.xz+t.xz*min(way,30.);
  float below=way*sink,through=0.;
  if(!buried&&share>.5&&rise>.1){
    float last=0.,over=0.,own=p.y-surfAt(p.xz).x;
    for(int i=1;i<=6;i++){
      float d=.09*float(i*i+i)*.5;
      vec3 at=p+t*d;
      float free=at.y-surfAt(at.xz).x-own;
      if(free>0.){
        float out_=mix(last,d,over/(over+free+1e-4));
        through=smoothstep(.1,.3,rise)*(1.-smoothstep(1.1,1.85,out_));
        way=mix(way,out_,through);
        break;
      }
      last=d;over=-free;
    }
  }
  vec3 lightDown=refract(-toLamp,vec3(0.,1.,0.),.75),lose=waterTake+waterGive;
  float slant=1./max(-lightDown.y,.4),enters=(1.-waterFresnel(max(toLamp.y,.06)))*max(toLamp.y,.03);
  // Surf stirs the sand up.
  float stirred=0.;
  if(share>0.)stirred=share*(.5*smoothstep(0.,.5,surfFoam(q).x)*(1.-smoothstep(.5,1.5,depth))+.06*(1.-smoothstep(.1,.9,depth)));
  vec3 dust=vec3(.62,.52,.36)*stirred*1.6;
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
    vec3 behind=mix(skyAt(normalize(vec3(-v.x,.12,-v.z)),5.)*.6,open*vec3(.16,.27,.25),.6)+lampTint*shade*.8*exp((ahead-1.)*14.);
    end_=mix(end_,behind,through);
  }
  // Light scattered on the way, most of it forward: against the lamp the water glows.
  vec3 inside=(lampTint*shade*enters*(.8+1.6*pow(max(0.,-dot(t,lightDown)),4.))+open)*.33*(waterGive+dust)/lose;
  vec3 colour=mix(inside*(1.-left)+end_*left,sky,gloss)+glint;

  // Foam lies on top, with a relief of its own.
  if(breeze.x>1.&&share<1.){
    // White horses: only where a strong wind folds the crests.
    float cap=waterCap(q,width)*(1.-share)*smoothstep(1.,1.5,breeze.x)*(1.-smoothstep(300.,1200.,far));
    colour=mix(colour,waterFoam(slope*.5,shade,1.),cap);
  }
  if(cover>0.)colour=mix(colour,waterFoam(slope*.7+lace.zw,shade,roof)*lace.y,cover);
  colour=haze(colour,p,cameraPosition);
  // The simulation ends at s = 6: a very high wave thins out before that line.
  float alpha=max(smoothstep(.0008,.016,depth),cover)*smoothstep(6.05,6.9,-q.y);
  gl_FragColor=vec4(min(colour,vec3(90.))*alpha,alpha);
}
