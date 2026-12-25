// Ice clouds nine kilometres up: thin threads that fall behind the wind, drawn on a sheet.
uniform sampler2D skyThreads,skyPatches;
uniform vec2 skyHigh;                 // way of the high clouds
uniform vec3 skyIceSun,skyIceMoon;    // light of sun and moon up there: the sun sets later
float icePhase(float c){return .5*lobe(c,.8)+.35*lobe(c,.35)+.15*lobe(c,-.2);}
vec4 cirrus(vec3 d){
  if(d.y<.003)return vec4(0.,0.,0.,1.);
  float t=reachTo(d.y,8800.);
  vec2 q=d.xz*t-skyHigh;
  float near=texture(skyThreads,q/52000.+vec2(.13,.41)).r,far=texture(skyThreads,mat2(.8,.6,-.6,.8)*q/131000.).r;
  float patch_=smoothstep(.42,.95,texture(skyPatches,q/230000.+.37).r+skyCover.z)*skyCover.w;
  float thick_=patch_*(.45*near+.9*far*near+.25*far);
  // Seen along the sheet the threads lie behind one another.
  float depth=thick_*min(.55/max(d.y,.05),4.)*.29,cover=1.-exp(-depth);
  vec3 light=PI*1.5*(skyIceSun*icePhase(dot(d,toSun))+skyIceMoon*icePhase(dot(d,toMoon)))+skyAbove*.55;
  vec3 left=exp(-t*vec3(.35e-5,.8e-5,1.9e-5));
  return vec4(cover*(light*left+airAt(d)*(1.-left)),1.-cover);
}
