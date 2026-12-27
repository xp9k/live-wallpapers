// Clear coastal water, per metre: what it swallows and what it scatters back.
const vec3 waterTake=vec3(.37,.062,.03),waterGive=vec3(.0065,.0085,.0105);
float waterFresnel(float c){float f=1.-clamp(c,0.,1.);return .0204+.9796*f*f*f*f*f;}
// Bright net of light that the waves throw on the floor, 1 on average. Every wave is a lens: where the
// surface squeezes the light together over this depth, the floor is bright.
float waterNet(vec2 q,float depth,float width){
  vec2 lod=log2(max(vec2(1.),max(width,.012*depth)*swellSize/SWELL_SIDES.yz));
  vec3 f=textureLod(swellFold,vec3(swellTurn[1]*q,1.),lod.x).xyz*min(depth*.9,1.5)
    +textureLod(swellFold,vec3(swellTurn[2]*q,2.),lod.y).xyz*min(depth*4.,1.6);
  float turn=(1.-f.x)*(1.-f.y)-f.z*f.z;
  return min(.55/max(abs(turn),.1)+.38,4.);
}
// Gusts press darker patches into the sea, hundreds of metres long. The slow waves of the largest square,
// drawn forty times as large, are the pattern; it travels with the wind.
uniform vec2 waterWay; // how far, in squares
float waterPatch(vec2 q){
  return 1.+clamp(1.7*textureLod(swellMove,vec3(swellTurn[0]*(q*vec2(1.6,1.)/36.)-waterWay,0.),3.).y,-.4,.45)*smoothstep(25.,120.,-q.y);
}
// Wrinkles of a thin sheet, a hand wide: the short wind waves drawn smaller. Slopes, and in zw the
// mean square of those too small to be seen.
vec4 waterWrinkle(vec2 q){
  vec4 s=texture(swellSlope,vec3(swellTurn[2]*q*vec2(1.7,2.6),2.));
  return vec4(s.xy*.55,max(vec2(0.),s.zw-s.xy*s.xy)*.3);
}
// Sparks of a high sun: few facets are steep enough for it, so a pixel holds one or none. This spreads
// their mean light over rare bright points, about two pixels wide at any distance, that twinkle with
// the short waves. Far away a pixel holds many facets and the light is even again. Its own mean is 1.
// width: of a pixel across the view, metres. stretch: how much longer it lies on the water.
float waterSpark(vec2 q,float width,float stretch){
  float level=log2(width),part=fract(level),sum=0.;
  float mean=textureLod(swellSlope,vec3(.5,.5,2.),12.).z;
  if(mean<1e-6)return 0.;
  for(int i=0;i<2;i++){
    float w=exp2(floor(level)+float(i));
    vec2 at=q/vec2(w,w*w*stretch/width);
    at=i==0?mat2(.829,-.559,.559,.829)*at:mat2(.454,.891,-.891,.454)*at;
    // Without its longer waves, which would line the sparks up.
    vec3 place=vec3(at*3./256.,2.);
    sum+=(i==0?1.-part:part)*(textureLod(swellSlope,place,0.).x-textureLod(swellSlope,place,3.).x);
  }
  float g=clamp(sum/sqrt(.7*mean*(part*part+(1.-part)*(1.-part))),-4.,4.2);
  float rare=mix(2.8,.9,smoothstep(40.,500.,-q.y));
  return exp(rare*g-.5*rare*rare);
}
// Folded crests of the wind waves, torn by the shorter ones.
float waterCap(vec2 q,float width){
  float lod=log2(max(1.,width*swellSize/SWELL_SIDES.x));
  float turn=textureLod(swellFold,vec3(swellTurn[0]*q,0.),lod).w+textureLod(swellFold,vec3(swellTurn[1]*q,1.),lod+2.6).w-1.;
  float torn=textureLod(swellMove,vec3(swellTurn[2]*q*.8,2.),max(0.,lod+3.5)).y*26.;
  // The squalls of a storm tear open more of them, in groups.
  turn-=weather.x*weather.y*(.10+.5*(textureLod(cloudMap,(q-vec2(0.,1.3*breeze.y))/420.,3.).b-.4));
  return (1.-smoothstep(.5,.8,turn+mix(.12,.32,weather.x*weather.y)*torn))*.85;
}
// roof: share of the sky that the palm leaves open.
vec3 waterFoam(vec2 slope,float shade,float roof){
  // Light passes through a heap of foam: its steep side is no rock in the shade.
  slope*=.7/max(.7,length(slope));
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  // Light runs about inside the foam: it is never quite dark.
  float lit=.78*max(0.,dot(n,toLamp))+.14*smoothstep(-.1,.5,toLamp.y);
  return vec3(.86,.875,.87)*(lampTint*lit*shade+skyLight(n)*roof);
}
