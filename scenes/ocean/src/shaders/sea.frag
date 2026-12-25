// The surface from below and the open water.
varying vec3 way;
uniform sampler2D waveMap,cloudMap;
uniform float cloudShare;
uniform vec3 sunWay; // to the sun, also when the moon is the lamp
uniform vec3 cloudWay; // drift of the clouds, share of the lamp that a cloud hides
uniform vec4 waveSize; // tiles per metre and variance of the slopes, for waves and ripples
const float dense=1.333,critical=.66126; // refraction of water, cosine of the angle from which on the surface is a mirror
// Towards the top of the picture the view climbs faster than in a plain lens. Else the window to the sky,
// which begins 41 degrees up, would stay outside. To the sides nothing is widened: the edge of the window
// would close to a disc.
vec3 lens(vec3 d){
  float up=clamp(d.y/max(-d.z,.4),0.,1.2);
  return normalize(vec3(d.x,d.y*(1.+4.8*up*up),d.z));
}
// Swell that is longer than the tiles: height and slope.
vec3 swell(vec2 q){
  float t=pulse.y;
  vec4 w=vec4(dot(q,vec2(.15,.34)),dot(q,vec2(-.31,.58)),dot(q,vec2(.21,.12)),dot(q,vec2(.74,.69)))-t*vec4(1.9,2.54,1.54,3.15)+vec4(0.,1.7,3.1,4.4);
  vec4 h=vec4(.075,.034,.08,.018)*sin(w),c=vec4(.075,.034,.08,.018)*cos(w);
  return pulse.z*vec3(h.x+h.y+h.z+h.w,c.x*vec2(.15,.34)+c.y*vec2(-.31,.58)+c.z*vec2(.21,.12)+c.w*vec2(.74,.69));
}
// Share of the slopes that are finer than a pixel, for waves from low to high metres long.
float lost(float pixel,float low,float high){return clamp(log(max(2.4*pixel/low,1e-4))/log(high/low),0.,1.);}
// Radiance of the sky in the direction d, seen through waves of the given roughness.
vec3 heaven(vec3 d,float rough){
  float up=max(d.y,0.),k=max(dot(d,toLamp),0.),dim=dot(skyTint,vec3(.3,.5,.2));
  // Paler and brighter towards the horizon.
  // The camera is balanced for the reef: up here, with less water between, that would turn the blue to grey.
  vec3 blue=skyTint*vec3(.34,.78,1.12),pale=mix(blue,vec3(dim)*vec3(1.,1.04,1.06),.7);
  // Low sun and dusk: a warm horizon, strongest on the side of the sun, pink on the other one.
  float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(sunWay.xz+1e-4)),warm=clamp(phase.y+.8*phase.z,0.,1.);
  pale=mix(pale,skyTint*mix(vec3(1.8,1.05,1.1),vec3(3.6,1.4,.45),side*side),.75*warm);
  vec3 c=mix(pale*1.9,blue*.6,pow(up,mix(.45,.62,warm)));
  float k2=k*k,k8=k2*k2*k2*k2,k32=k8*k8*k8*k8;
  vec3 glow=lampTint*vec3(.6,.95,1.1)*(.02*k2+.12*k8+.7*k32+4.*k32*k32*k32);
#ifdef EASY
  float cloud=0.;
#else
  vec2 q=d.xz/(up+.14)*.16+cloudWay.xy;
  float puff=textureLod(cloudMap,q,1.+rough*9.).r*.8+.2*textureLod(cloudMap,q*3.7+.3,1.+rough*9.).r;
  float near=cloudWay.z*smoothstep(.55,.95,k);
  float cloud=smoothstep(1.-cloudShare-.1,1.-cloudShare+.12,puff+.45*near)*step(.001,cloudShare);
  // Bright where the lamp is behind a thin rim, grey in the thick middle.
  vec3 white=dim*vec3(1.9,2.,2.05)*(1.-.45*smoothstep(1.-cloudShare+.05,1.05,puff))+lampTint*(.16+.5*k8)*(1.-cloudWay.z*.6);
  c=mix(c,white,.9*cloud);
#endif
  // The disc of the lamp, spread by the ripples that are too fine to see. A white sheet in its light has the radiance lampTint.
  float wide=.0075+.42*rough,off=2.*(1.-k)/(wide*wide);
  c+=glow*(1.-.7*cloud)+lampTint*(1.-cloud)*exp(-off)/(wide*wide);
  return c;
}
// What the mirror shows: the reef and the sand far below, through the water between.
vec3 below(vec3 p,vec3 d,float pixel){
  float down=max(-d.y,.05),s=(p.y-.3)/down;
  vec2 q=p.xz+d.xz*s;
  // Where neighbours see quite different places only the average is left, or it would sparkle.
  // In smooth water the path between the reefs would stand upside down in the mirror like a strange thing:
  // there it is left out, only waves show pieces of it.
  float calm=1./(1.+2500.*pixel*pixel);
  vec2 ground=mix(vec2(.7,.55),bed(q),min(calm,.6*pulse.z));
  s=(p.y-ground.x)/down;
  vec3 foot=p+d*s;
  float depth=ground.x;
  vec3 white=lampTint*lampFall(depth)*toLight.y*mix(1.,causticSoft(foot),.6*calm*calm*calm)+skyTint*skyFall(depth);
  // The reef is darker and its corals shade each other.
  vec3 c=white*mix(vec3(.56,.52,.43),vec3(.13,.12,.085),.15+.7*ground.y);
  vec3 k=waterLoss-waterFall*d.y;
  return c*exp(-waterLoss*s)+(glowSky+glowLamp*lampLobe(d))*exp(waterFall*(p.y-cameraPosition.y))*(1.-exp(-k*s))/k;
}
void main(){
  vec3 gaze=normalize(way),d=lens(gaze);
  float climb=max(d.y,.02);
  vec3 ray=normalize(vec3(d.x,climb,d.z));
  float s=(seaLevel-cameraPosition.y)/climb;
  s+=swell(cameraPosition.xz+ray.xz*s).x/climb;
  vec3 p=cameraPosition+ray*s,wave=swell(p.xz);
  // Two tiles of the same waves, turned and of different size, hide the repetition.
  vec2 q=p.xz,r=vec2(.8*q.x+.6*q.y,.8*q.y-.6*q.x);
  vec2 dx=dFdx(q),dy=dFdy(q);
  float broad=max(dot(dx,dx),dot(dy,dy)),narrow=min(dot(dx,dx),dot(dy,dy)),pixel=sqrt(max(narrow,broad/64.));
  vec2 g=wave.yz;
  vec4 one=texture2D(waveMap,q*waveSize.x);
#ifdef EASY
  vec2 w=texture2D(waveMap,r*waveSize.y).zw;
  g+=one.xy+w;
#else
  vec4 two=texture2D(waveMap,r*waveSize.x/2.7+.37);
  g+=.82*one.xy+.62*vec2(.8*two.x-.6*two.y,.8*two.y+.6*two.x);
  vec2 w=texture2D(waveMap,r*waveSize.y).zw;
  w=vec2(.8*w.x-.6*w.y,.8*w.y+.6*w.x);
  g+=w;
#endif
  // The sea is never quite flat: without waves a light breath of wind is left, or the edge of the window
  // would be drawn with a pair of compasses.
  float breath=max(0.,1.-pulse.z);
  vec2 o=vec2(.013,-.009)*pulse.y;
  g+=breath*.34*(vec2(textureLod(cloudMap,q*.09+o,1.).r,textureLod(cloudMap,r*.09-o+.4,1.).r)-.5);
  float rough=(pulse.z+.12*breath)*sqrt(waveSize.z*lost(pixel,.22,5.)+waveSize.w*lost(pixel,.06,.8));
  // Towards the normal that points down into the water.
  vec3 n=normalize(vec3(g.x,-1.,g.y));
  float c=max(-dot(ray,n),.01);
  // Exact reflection of a water surface. Ripples finer than a pixel make its edge soft.
  float soft=max(.006+.035*breath+1.5*rough*length(ray.xz),.8*fwidth(c));
  float open=smoothstep(-soft,soft,c-critical),inner=max(c,critical+.02+.35*soft);
  float outer=sqrt(max(1.-dense*dense*(1.-inner*inner),0.));
  float a=(dense*inner-outer)/(dense*inner+outer),b=(inner-dense*outer)/(inner+dense*outer);
  float through=open*(1.-.5*(a*a+b*b));
  vec3 leave=normalize(dense*ray+n*(dense*inner-outer));
  // Light is packed closer in water: its radiance grows by the square of the refraction.
  vec3 sky=heaven(vec3(leave.x,abs(leave.y),leave.z),rough)*dense*dense;
  // The mirror moves twice as far as the waves turn: far away only the larger ones show, the rest would sparkle.
  float far=smoothstep(.004,.03,pixel);
  vec2 m=mix(g-.7*w,wave.yz+1.1*texture2D(waveMap,q*waveSize.x,1.+2.4*far).xy,far);
  vec3 mirror=below(p,reflect(ray,normalize(vec3(m.x,-1.,m.y))),pixel);
  vec3 surface=veil(min(mix(mirror,sky,through),vec3(48.)),p);
  vec3 water=waterGlow(gaze,250.);
  gl_FragColor=vec4(mix(water,surface,smoothstep(.0,.05,gaze.y)),1.);
}
