// See coral.vert.
varying vec3 at,facing;
flat varying vec3 skinTint,endTint;
flat varying vec2 own;
uniform mediump sampler2DArray skinMap,wideMap; // slopes, height, hollows, see coral-relief.js
#if SHEET
varying vec3 spot;
varying vec2 bare;
#if KIND==4
varying vec3 ray,north;
#elif KIND==2
flat varying vec3 axisX;
#endif
#else
varying vec3 along;
varying vec4 age;
varying vec2 tile;
#endif
const vec3 turf=vec3(.1,.095,.05),dust=vec3(.5,.46,.38);
#if SHEET&&KIND!=4
float chance(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// Smooth noise in space, 0..1.
float cloud(vec3 p){
  vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  vec2 o=vec2(0.,1.);
  return mix(mix(mix(chance(i),chance(i+o.yxx),f.x),mix(chance(i+o.xyx),chance(i+o.yyx),f.x),f.y),mix(mix(chance(i+o.xxy),chance(i+o.yxy),f.x),mix(chance(i+o.xyy),chance(i+1.),f.x),f.y),f.z);
}
#endif
#if SHEET
// The side of a cube of picture that faces the surface most.
vec4 skin(vec3 p,vec3 n,float layer,out vec3 slope){
  vec3 w=abs(n),dx=dFdx(p),dy=dFdy(p);
  int side=w.y>max(w.x,w.z)?1:w.x>w.z?0:2;
  vec2 q=side==1?p.xz:side==0?p.zy:p.xy,a=side==1?dx.xz:side==0?dx.zy:dx.xy,b=side==1?dy.xz:side==0?dy.zy:dy.xy;
  vec4 c=textureGrad(skinMap,vec3(q,layer),a,b);
  vec2 s=c.xy*2.-1.;
  slope=side==1?vec3(s.x,0.,s.y):side==0?vec3(0.,s.y,s.x):vec3(s,0.);
  return c;
}
#endif
void main(){
  vec3 n=normalize(facing),eye=normalize(cameraPosition-at),albedo,g=vec3(0.);
  float s=length(cameraPosition-at),open,thin=0.,fuzz=0.,away=0.;
#if KIND==5
  if(!gl_FrontFacing)n=-n;
#endif
  vec3 smoothN=n;
  // Triangles thinner than a pixel are also asked for values beyond their edges.
#if SHEET
  float shade=clamp(bare.x,0.,1.);
#else
  vec4 life=clamp(age,0.,1.);
#endif
#if !SHEET
  // Branches: cups or warts around the axis.
  vec3 b=normalize(along),t=cross(b,n);
#if KIND==1
  vec4 c=texture(skinMap,vec3(tile*vec2(1.,.8),2.));
  float rough=.75;
#else
  vec4 c=texture(skinMap,vec3(tile*.7,0.));
  float rough=1.25;
#endif
  g=t*(c.x*2.-1.)+b*(c.y*2.-1.);
  n=normalize(n-g*rough);
  open=life.x;
  float tip=life.y;
#if KIND==0
  float pale=smoothstep(.62,1.,tip)*.85;
  thin=.55*pale+.08;
#elif KIND==1
  float pale=smoothstep(.35,1.,tip)*.6;
  thin=.12;
#else
  float pale=smoothstep(.25,.95,tip);
  thin=.4*pale+.1;
#endif
  albedo=mix(skinTint,endTint,pale)*mix(.62,1.3,c.z)*(.55+.9*c.w)*(.9+.2*life.w);
  // The old wood below is dead and overgrown.
#if KIND<2
  float dead=smoothstep(.34,.06,life.z+.3*(life.w-.5)-.12*open);
#else
  float dead=0.;
  // The spokes under the plate have no pale ends and the colour of the plate there.
  albedo*=mix(vec3(1.),vec3(.75,.75,.8),1.-smoothstep(0.,.02,tip));
#endif
  albedo=mix(albedo,mix(turf,vec3(.22,.15,.14),step(.6,life.w)*.6)*mix(.7,1.3,c.z),dead*.9);
  thin*=1.-dead;
  fuzz=.5;
#elif KIND==2
  // The plate of a table coral: fused spokes below, shaded skin between the branches above.
  vec4 c=texture(wideMap,vec3(.5+.5*spot.xz/1.16,1.));
  vec2 slope=c.xy*2.-1.;
  float under=smoothstep(.2,-.2,n.y);
  g=axisX*slope.x+vec3(-axisX.z,0.,axisX.x)*slope.y;g-=n*dot(g,n);
  n=normalize(n-g*mix(.3,1.1,under));
  open=shade;
  float rim=smoothstep(.8,1.,bare.y),trunk=smoothstep(.1,.02,bare.y);
#if FAR
  // Too far for real branches: a picture of them.
  vec4 w=texture(skinMap,vec3(spot.xz/.13,2.));
  vec3 g2=axisX*(w.x*2.-1.)+vec3(-axisX.z,0.,axisX.x)*(w.y*2.-1.);
  n=normalize(n-(g2-n*dot(g2,n))*.8*(1.-under));
  open*=mix(mix(.5,1.15,w.z),1.,under);
  vec3 upper=mix(skinTint*.8,mix(skinTint,endTint,.7),smoothstep(.2,.7,w.z));
#else
  // Little light reaches the plate between the branches.
  vec3 upper=skinTint*.5;
  open*=mix(.45,1.,under);
#endif
  albedo=mix(upper,mix(skinTint*.62,turf*1.5,.25)*mix(.35,1.35,c.z),under);
  albedo=mix(albedo,endTint*mix(.6,1.1,c.z),rim*mix(.2,.75,under));
  // The trunk: old wood under turf and pink crusts, which turns into the living net where it spreads.
  vec3 q=spot*vec3(1.,.55,1.);
  float grain=cloud(q*46.),crust=smoothstep(.5,.62,.6*cloud(spot*13.+own.x*50.)+.4*grain);
  vec3 bark=mix(mix(vec3(.16,.145,.085),vec3(.33,.28,.18),grain),vec3(.38,.23,.26),crust*.75);
  float old=trunk*smoothstep(-.88,-.5,smoothN.y);
  albedo=mix(albedo,bark*mix(.6,1.2,grain),old);
  // The volume of surrounding light is coarse: next to the trunk its cells are full of the coral itself. What can
  // be seen is open towards the eye.
  away=.8*trunk;open*=1.-.35*trunk;
  n=normalize(n+old*.5*(vec3(cloud(q*46.+vec3(.5,0.,0.)),0.,cloud(q*46.+vec3(0.,0.,.5)))-grain));
  // Light finds its way through the holes near the rim.
  thin=under*(.05+.5*rim)*(1.-.6*c.z)*(1.-trunk);
#elif KIND==3
  // Cells of the polyps, small knobs, and lumps of a few centimetres. The finest fade out by themselves.
  vec3 slope,knob,lump;
  vec3 place=spot+own.x*7.;
  vec4 c=skin(place/.056,n,1.,slope),far=skin(place/.13,n,2.,knob),big=skin(place.zxy/.37,n.zxy,2.,lump);
  // Growth is uneven: mottled skin, a little paler on top and on the knobs.
  float patches=.6*cloud(spot*9.+own.x*40.)+.4*cloud(spot*26.),fine=cloud(spot*95.),pores=mix(.45,1.2,smoothstep(.2,.75,c.z));
  g=slope*.8+knob*.3+lump.yzx*.28;
  // Folds between the lobes: turf and sand lie where nothing washes them out.
  float hollow=smoothstep(.86,.5,shade+.3*(patches-.5)+.12*(fine-.5));
  albedo=mix(skinTint*.72,endTint,clamp(patches*1.1+.3*smoothN.y-.25+.35*(far.z-.4),0.,1.))*pores*mix(.82,1.12,fine)*mix(.8,1.1,big.z);
  // Dead places lie a little deeper and have ragged edges.
  float lost=.62*cloud(spot*6.+own.x*90.)+.22*cloud(spot*23.)+.16*cloud(spot*71.)+.05*(c.z-.5),scar=smoothstep(.6,.625,lost);
  vec3 bare_=mix(turf*1.4,vec3(.27,.17,.18),smoothstep(.5,.62,patches))*mix(.55,1.35,fine)*mix(.7,1.2,far.z);
  albedo=mix(albedo,bare_,scar*.92);
  albedo=mix(albedo,mix(turf*mix(.7,1.3,fine),dust*.55,smoothstep(.45,.9,smoothN.y)*.6),max(hollow*.85,smoothstep(.1,-.1,bare.y-.35*(patches-.5))*.9));
  n=normalize(n-(g-n*dot(g,n))*(1.-.5*hollow));
  open=shade*shade*(1.-.35*smoothstep(.57,.61,lost)*(1.-.6*scar))*mix(.75,1.08,c.w);
  fuzz=.35*(1.-scar);thin=.04;
#elif KIND==4
  // The valleys lie over the whole dome: a map from above that keeps areas.
  vec3 d=normalize(spot);
  vec2 way=d.xz/max(length(d.xz),1e-4);
  float r=sqrt(max(1.-d.y,0.));
  vec4 c=texture(wideMap,vec3(.5+.5*way*r/1.19,0.));
  vec2 slope=c.xy*2.-1.;
  vec3 e=normalize(cross(ray,north)),f=cross(n,e);
  g=f*dot(slope,way)+e*dot(slope,vec2(-way.y,way.x));
  n=normalize(n-g*1.1);
  open=shade*mix(.45,1.1,smoothstep(.1,.8,c.z));
  albedo=mix(endTint,skinTint,smoothstep(.35,.7,c.z))*mix(.7,1.2,c.w);
  albedo=mix(albedo,turf,smoothstep(.1,-.12,bare.y)*.9);
  fuzz=.45;thin=.06;
#else
  vec3 slope;
  vec4 c=skin(spot/.042,n,2.,slope);
  g=slope;
  n=normalize(n-(g-n*dot(g,n))*.45);
  open=shade;
  float patches=cloud(spot*22.+own.x*40.),rim=smoothstep(.86,1.,bare.y+.05*(patches-.5));
  albedo=mix(skinTint*mix(.62,1.1,bare.y*.6+.4*patches),endTint,rim*.85)*mix(.78,1.15,c.z);
  albedo=mix(turf,albedo,smoothstep(.02,.35,bare.y+.2*(patches-.5)));
  thin=.18+.45*rim;fuzz=.3;
#endif
  // Polyps stand out of the skin: a soft fuzz that catches light at the edge.
  float side=1.-max(dot(smoothN,eye),0.);
  side*=side;
  albedo*=1.+fuzz*side*(.5+c.z);
  float lamp=dot(n,toLight),depth=.3+.7*open;
  vec3 beam=lampLight(at,smoothN*(dot(smoothN,toLight)<0.?-1.:1.));
  vec3 light=beam*(max(lamp,0.)*depth+thin*(.4*max(-lamp,0.)+.2)*depth)+aroundLight(at+eye*away,n)*open*(1.+.3*thin);
  gl_FragColor=vec4(veil(albedo*light,at),1.);
}
