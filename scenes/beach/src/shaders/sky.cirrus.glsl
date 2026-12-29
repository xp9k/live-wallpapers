// Ice clouds nine kilometres up: thin threads that fall behind the wind, drawn on a sheet.
uniform sampler2D skyThreads,skyPatches;
uniform vec4 skyHigh;                 // way of trailing ice and high clouds in their tiles
uniform vec2 skyPatch;
uniform vec3 skyIceSun,skyIceMoon;    // light of sun and moon up there: the sun sets later
float icePhase(float c){return .5*lobe(c,.8)+.35*lobe(c,.35)+.15*lobe(c,-.2);}
// The same optical thickness along the view and along a shadow ray to the lamp.
float iceDepth(vec2 q,float up){
  // The trailing filaments settle into slower air and stretch behind the ice.
  float near=texture(skyThreads,q/52000.+vec2(.13,.41)-skyHigh.xy).r;
  float far=texture(skyThreads,mat2(.8,.6,-.6,.8)*q/131000.-skyHigh.zw).r;
  float patch_=smoothstep(.42,.95,texture(skyPatches,q/230000.+.37-skyPatch).r+skyCover.z)*skyCover.w;
  float thick_=patch_*(.45*near+.9*far*near+.25*far);
  // Seen along the sheet the threads lie behind one another.
  return thick_*min(.55/max(up,.05),4.)*.29*smoothstep(.003,.022,up);
}
vec4 cirrus(vec3 d){
  if(d.y<.003||skyCover.w==0.)return vec4(0.,0.,0.,1.);
  float t=reachTo(d.y,8800.);
  float cover=1.-exp(-iceDepth(d.xz*t,d.y));
  vec3 light=PI*1.5*(skyIceSun*icePhase(dot(d,toSun))+skyIceMoon*icePhase(dot(d,toMoon)))+skyAbove*.55;
  vec3 left=exp(-t*vec3(.35e-5,.8e-5,1.9e-5));
  return vec4(cover*(light*left+airAt(d)*(1.-left)),1.-cover);
}
