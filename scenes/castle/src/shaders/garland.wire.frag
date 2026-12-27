in float across;
flat in float half_;
in vec3 here;
uniform vec3 glowTone;
out vec4 colour;
void main(){
  float solid=clamp(max(half_,.5)+.5-abs(across),0.,1.)*min(1.,half_/.5)*step(here.z-.05,firAway(here.xy));
  if(solid<.004)discard;
  colour=vec4(toScreen(air(lit(vec3(.020,.034,.022),vec3(0.,.5,.85),.8,.4,vec3(0.))+vec3(.020,.034,.022)*glowTone,24.)),1.)*solid;
}
