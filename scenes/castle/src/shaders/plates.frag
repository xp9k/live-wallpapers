// One plate in the light of the hour. LANTERNS: the courtyard, TREE: the fir shines on it.
uniform sampler2D plateTone,plateForm,plateGlow,plateSunA,plateSunB;
uniform vec4 rect;         // the part of the picture that the plate fills
uniform vec4 pickA,pickB;  // which channel holds the shade of the two stations
uniform vec4 masks;        // from light.js, the share of the second one is the third number
uniform vec4 glint;        // 1 where the sun may glitter on the snow, nearest distance, logarithm of farthest by nearest, wind
#ifdef LANTERNS
uniform vec4 lanterns[LANTERNS];   // x, y, z in metres, strength
uniform vec4 rests[LANTERNS];      // the same without wind
#endif
#ifdef TREE
uniform sampler2D plateLight;
#endif
uniform vec4 fold;         // empty columns that the maps leave out: begin, width, stretch of the rest
in vec2 at;
out vec4 colour;

void main(){
  vec2 uv=(at-rect.xy)/rect.zw;
  vec4 t=textureLod(plateTone,uv,0.);
  if(t.a<.004)discard;
  uv.x=(uv.x>fold.x?uv.x-fold.y:uv.x)*fold.z;
  vec4 f=textureLod(plateForm,uv,0.);
  vec3 n=unocta(f.xy*2.-1.),stuff=toLinear(t.rgb);
  float far=glint.y*exp(f.w*glint.z);
  if(storm>.3&&far<110.)stuff=caked(stuff,n,f.z,t.g);
  float mask=mix(dot(textureLod(plateSunA,uv,0.),pickA),dot(textureLod(plateSunB,uv,0.),pickB),masks.z);
  // The lamps burn quietly: the light of each place swells and sinks by a hundredth or two.
  float quiet=1.+.012*sin(breeze.y*1.7+at.x*.031)+.010*sin(breeze.y*2.9+at.x*.047+at.y*.023);
  vec3 glow=warm>0.?toLinear(textureLod(plateGlow,uv,0.).rgb)*2.*quiet:vec3(0.);
#ifdef LANTERNS
  // The lanterns of the strings are in the map as they hang without wind, with their shadows. When they
  // swing their share of the light follows them: how much of it is here now, and how much was at rest.
  if(warm>0.&&glint.w>0.&&far<64.&&glow.r>.003){
    vec3 way=vec3((at-vec2(640.,492.))/820.,-1.);way.y=-way.y;
    vec3 p=vec3(0.,2.3,0.)+way*far;
    float now=0.,rest=1e-4;
    for(int i=0;i<LANTERNS;i++){
      vec3 a=lanterns[i].xyz-p,b=rests[i].xyz-p;
      vec2 e=vec2(dot(a,a),dot(b,b)),light=max(vec2(dot(n,a),dot(n,b))+.1,0.)/(sqrt(e)*(e+.5))*max(1.-e/90.,0.);
      now+=light.x*lanterns[i].w;rest+=light.y*rests[i].w;
    }
    glow+=min(glow,stuff*vec3(1.,.60,.25)*rest)*(clamp(now/rest,.3,2.)-1.);
  }
#endif
  vec3 c=lit(stuff,n,f.z,mask,glow);
#ifdef TREE
  c+=soft(stuff*garland(textureLod(plateLight,uv,0.)));
#endif
  float sun=glint.x*mask*dot(n,toLamp);
  if(sun>.02&&far<60.){
    float white=smoothstep(.62,.78,min(stuff.r,min(stuff.g,stuff.b)));
    if(white>0.)c+=lampTone*glitter(at,n)*white*min(1.,sun*4.)*1.6;
  }
  colour=vec4(toScreen(air(c,far)),1.)*t.a;
}
