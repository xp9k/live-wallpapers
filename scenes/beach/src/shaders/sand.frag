varying vec3 place;
varying vec3 ground;
uniform sampler2D sandShade;
// Beckmann distribution of slopes with this variance, by the slope that mirrors the lamp to the eye.
float sandMirror(vec3 n,vec3 h,float variance){
  float c=max(1e-3,dot(n,h)),c2=c*c;
  return exp((c2-1.)/(c2*2.*variance))/(6.2831853*variance*c2*c2);
}
void main(){
  vec2 q=place.xz,uv=sandUV(q),dx=dFdx(q),dy=dFdy(q);
  float share=sandShare(uv),r=ground.z;
#ifdef SHADOW_OF_THINGS
  // On water it would lie like a strip of sand, and ground that the lamp does not reach has no shadows.
  if(surfAt(q).w>.004||dot(vec3(-ground.x,1.,-ground.y),toLamp)<.01)discard;
#endif
  // Under so much water only the floor that the water draws itself is seen.
  if(r>-1.5&&surfAt(q).w>.08){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec4 map=mix(vec4(0.,0.,0.,1.),texture2D(sandMap,uv),share);
  // Neither the eye nor the ground moves, so sharper mips cannot shimmer.
  vec4 grain=sandGrains(texture2D(sandGrain,q/1.3,-.9),texture2D(sandGrain,sandTurn*q/.94+.37,-.9));
  vec4 surf=vec4(0.),foam=vec4(0.,1.,0.,0.);
  float width=sqrt(length(dx)*length(dy));
  float wet=0.;
  if(place.y<.65){
    foam=foamAt(q,width);
    // The cells of the surf are wide. Between them the edge of the wet sand is a smooth line with
    // small scallops, sharp to a few centimetres, however long ago the water was there.
    vec2 at=q+vec2(0.,.022*abs(sin(q.x*4.7+1.3*sin(q.x*1.9)))+.012*sin(q.x*17.+3.*sin(q.x*5.3))+.02*grain.z);
    vec4 a=surfFoam(at+vec2(.08,.03)),b=surfFoam(at+vec2(-.03,.08)),c=surfFoam(at-vec2(.08,.03)),d=surfFoam(at+vec2(.03,-.08));
    surf=.25*(a+b+c+d);
    float inside=(surf.z-.1)/max(.35,length(vec2(a.z-c.z,b.z-d.z))/.171);
    wet=smoothstep(-.015,.025,inside)*(.66+.34*smoothstep(.1,.4,surf.z));
    // The line of an earlier, higher tide: the sand below it is still half dry.
    float line=r+2.9+.13*sin(q.x*.9+.7)+.07*sin(q.x*2.3+2.)-.04*abs(sin(q.x*3.1+sin(q.x*1.3)))+.03*grain.z;
    wet=max(wet,.3*smoothstep(-.02,.03,line)*(.7+.3*(1.-smoothstep(0.,.9,line))));
  }
  if(weather.w>0.){
    // Rain darkens all sand. Water stands in the deepest hollows.
    float patch_=textureLod(cloudMap,q*vec2(.31,.55),3.).b*.75+textureLod(cloudMap,q*vec2(1.3,1.9)+.4,3.).b*.25;
    wet=max(wet,weather.w*(.78+.3*(patch_-.5)));
    surf.w=max(surf.w,weather.w*(.06+.7*smoothstep(0.,.6,weather.z)*smoothstep(.012,-.028,map.x-.05*(patch_-.5))));
  }
  Sand s=sandMix(q,r,wet,map,grain);
  // The mound of the palm and the bends of the shore are not in the simple slope of sandMix.
  vec3 v=normalize(cameraPosition-place);
  vec2 slope=s.normal.xz/s.normal.y-vec2(ground.x,ground.y-sandFall(r));
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float shade=mix(1.,texture2D(sandShade,uv).r,share);
#ifdef SHADOW_OF_THINGS
  vec3 lampHere=vec3(0.);
#else
  vec3 lampHere=lampTint*(cloudLight(place)*palmLight(place+vec3(0.,.004,0.))*shade);
#endif
  // Rough ground: flatter than a white wall and darker towards the light.
  float nl=max(0.,dot(n,toLamp)),nv=max(.05,dot(n,v)),away=dot(toLamp,v)-nl*nv;
  float lit=nl*(.79+.28*away/(away>0.?max(nl,nv):1.));
  float open=s.open*palmOpen(place);
  vec3 sky=skyLight(n)*open;
  // Hollows are lit by their own warm walls as well.
  vec3 c=s.albedo*(lampHere*lit+sky+s.albedo*(1.-s.open)*(lampHere*.35+sky*.6));
  vec3 h=normalize(lampSeen()+v),mirrored=lampHere*lampPart();
  // Here and there the face of a grain mirrors the lamp.
  vec2 cell=floor(q/.006);
  vec3 roll=fract(sin(vec3(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3)),dot(cell,vec2(419.2,371.9))))*43758.5453);
  vec2 face=(roll.xy-.5)*2.4-(h.xz/h.y);
  c+=mirrored*(1.-wet)*step(dot(face,face),.0006)*2.5*roll.z*min(1.,.0055/width);
  // Water in the sand: a rough mirror, that a film of water makes smooth.
  float gloss=smoothstep(.3,.95,wet)*mix(.22,1.,smoothstep(.1,.7,surf.w));
  if(gloss>0.){
    float film=surf.w,variance=mix(.0125,.0006,film);
    vec2 tilt=mix(map.yz*.8+grain.xy*.07,map.yz*.25+grain.xy*.012,film)+rainRings(q,width)*film*vec2(.5,-.5);
    vec3 m=normalize(vec3(-ground.x-tilt.x,1.,-ground.y+tilt.y));
    float mv=clamp(dot(m,v),.04,1.),dull=sqrt(variance);
    vec3 way=reflect(-v,m);
    way.y=max(way.y,.02)+dull*.35;
    float f=.02+.98*pow(1.-mv,5.)/(1.+9.*dull);
    float lod=max(0.,log2(dull*float(textureSize(skyMap,0).x)*.32));
    c=mix(c,skyAt(normalize(way),lod)*mix(1.,open,.6),f*gloss);
    float fh=.02+.98*pow(1.-clamp(dot(h,v),0.,1.),5.),low=max(.02,dot(m,toLamp));
    // Facets hide one another at low light.
    float seen=1./(1.+1.2*dull*(1./mv+1./low));
    c+=mirrored*3.14159*fh*gloss*sandMirror(m,h,variance+.0006)*seen/(4.*mv);
  }
  // Bubbles that the water has left behind burst as it drains.
  foam.x*=smoothstep(.12,.75,surf.w+.35*grain.z-map.x*4.);
  if(foam.x>0.){
    vec3 b=normalize(n+vec3(-foam.z,0.,-foam.w));
    c=mix(c,vec3(.86)*foam.y*(lampHere*(.25+.75*max(0.,dot(b,toLamp)))+sky),foam.x);
  }
  gl_FragColor=vec4(c,1.);
}
