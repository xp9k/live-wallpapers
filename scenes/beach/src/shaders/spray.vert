uniform highp sampler2D spraySpot,spraySpeed; // see surf.spray.frag
uniform float sprayPixel; // share of the picture that a pixel is high
varying vec3 sprayAt;     // place in the card, kind
varying vec4 sprayLight;  // light, opacity
varying vec3 sprayOwn;    // its number, how far it has torn open, length of the card in widths
varying float sprayOver;  // height above the water
void main(){
  int id=gl_InstanceID,wide=textureSize(spraySpot,0).x;
  vec4 spot=texelFetch(spraySpot,ivec2(id%wide,id/wide),0),speed=texelFetch(spraySpeed,ivec2(id%wide,id/wide),0);
  sprayAt=vec3(0.);sprayLight=vec4(0.);sprayOwn=vec3(0.);sprayOver=1.;
  gl_Position=vec4(2.,2.,2.,1.);
  if(spot.w<=0.)return;
  float kind=floor(speed.w),own=fract(speed.w),seen=1.;
  vec3 p=spot.xyz,toEye=cameraPosition-p;
  float far=length(toEye),pixel=2.*far*sprayPixel/projectionMatrix[1][1];
  toEye/=far;
  float age=max(0.,(kind<1.?1.8:kind<2.?1.2:kind<3.?.5+.4*own:.2+.3*own)-spot.w),torn=0.;
  vec4 here=surfAt(spot.xz);
  vec3 way,side;
  float across,along;
  if(kind>2.){
    // A patch of bubbles lies on the water and spreads.
    across=along=.012+.03*own+.07*age;
    way=vec3(1.,0.,0.);side=vec3(0.,0.,1.);
    p.y=here.x+.012;
    torn=.35+age;
    seen=.4*smoothstep(0.,.05,age)*smoothstep(0.,.2,spot.w);
  }else{
    // A sheet is drawn out as it flies, so it gets narrow, a puff of mist opens up.
    float size=kind<1.?mix(.0028,.0105,own):kind<2.?(.012+.056*own)/sqrt(1.+4.*age):.03+.13*own+.35*age;
    torn=kind<2.?smoothstep(.03,.5,age):0.;
    // Less than a pixel is paler instead.
    float least=1.05*pixel;
    across=max(size,least);
    seen=pow(size/across,1.25)*(kind<1.?.95:kind<2.?.72*(1.-.5*torn):.15*smoothstep(0.,.05,age)*exp(-2.4*age)*smoothstep(0.,.2,spot.w));
    // It is drawn out by its own way during a hundredth and a half of a second.
    way=speed.xyz-toEye*dot(speed.xyz,toEye);
    float pace=length(way);
    way=pace>.05&&kind<2.?way/pace:normalize(vec3(toEye.z,0.,-toEye.x));
    side=cross(toEye,way);
    // The pieces of a twig hang together until the holes part them.
    along=across*(kind>.5&&kind<2.?1.3:1.)+(kind<2.?.0075*pace:0.)+(kind>.5&&kind<2.?.018*pace*min(age,.4):0.);
    if(kind<1.)seen*=mix(1.,across/along,.75);
  }
  p+=way*position.x*along+side*position.y*across;
  sprayAt=vec3(position.xy,kind);
  sprayOwn=vec3(own,torn,along/across);
  sprayOver=kind>2.?1.:p.y-here.x;
  // Behind a wave that stands before a low lamp the drops fly in its shade.
  float flat_=max(.05,length(toLamp.xz));
  vec2 to=toLamp.xz/flat_;
  float wall=surfAt(spot.xz+.45*to).x;
  float shade=cloudLight(spot.xyz)*mix(palmLight(spot.xyz),1.,weather.x);
  shade*=mix(1.,smoothstep(-.08,.10,spot.y+.45*toLamp.y/flat_-wall-.6*max(0.,wall-here.x)),kind>2.?0.:.85);
  // A drop bends most of the light a little and sends it on, within some 25 degrees: it shines before the lamp, and is
  // grey like the sky with the lamp above. Thick torn water is white from all sides.
  float ahead=max(0.,dot(-toEye,toLamp)),thin=kind<1.?1.:kind<2.?.5+.5*torn:kind<3.?.9:0.;
  float sun=mix(.62*max(0.,.35+.65*toLamp.y)+.12,.34+.14*max(0.,dot(toEye,toLamp)),thin)+thin*(1.5*pow(ahead,6.)+3.*pow(ahead,40.));
  vec3 light=vec3(.86,.875,.87)*(lampTint*shade*sun*smoothstep(-.1,.2,toLamp.y)
    +skyLight(normalize(vec3(toEye.x*.5,1.,toEye.z*.5)))*palmOpen(spot.xyz)*mix(1.,.86,thin));
  sprayLight=vec4(haze(light,spot.xyz,cameraPosition),seen);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
