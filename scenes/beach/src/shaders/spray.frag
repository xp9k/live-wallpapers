varying vec3 sprayAt;
varying vec4 sprayLight;
varying vec3 sprayOwn;
varying float sprayOver;
void main(){
  vec3 light=sprayLight.rgb;
  float kind=sprayAt.z,far=length(sprayAt.xy),cover;
  if(kind<.5){
    // Soft towards the edge: a hard one would twinkle from picture to picture.
    cover=exp(-2.6*far*far)*(1.-smoothstep(.8,1.,far));
  }else if(kind<1.5||kind>2.5){
    // Holes open in the sheet and grow until only threads are left, and drops on them.
    vec2 at=sprayAt.xy*vec2(.04*min(sprayOwn.z,5.),.04)+vec2(sprayOwn.x*17.3,sprayOwn.x*5.7);
    vec3 art=texture2D(surfArt,at).xyz;
    float edge=length(sprayAt.xy*vec2(.7,1.))+.9*(.5-art.z);
    cover=(1.-smoothstep(.15,.95,edge))*smoothstep(-.2,.2,art.x-1.+mix(.86,.36,sprayOwn.y));
    cover*=1.-smoothstep(.55,1.,far);
    light*=.74+.26*art.z+.14*art.y;
  }else{
    vec2 at=sprayAt.xy*.06+vec2(sprayOwn.x*11.1,sprayOwn.x*7.9);
    cover=exp(-3.2*far*far)*(1.-smoothstep(.75,1.,far))*(.35+1.2*texture2D(surfArt,at).z);
  }
  // No card is cut by the water in a line.
  if(kind<2.5)cover*=smoothstep(-.02,kind<1.5?.03:.14,sprayOver);
  cover*=sprayLight.a;
  if(cover<.004)discard;
  gl_FragColor=vec4(min(light,vec3(90.)),1.)*min(cover,1.);
}
