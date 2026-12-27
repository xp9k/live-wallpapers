in float across;
flat in vec2 about;
out vec4 colour;
void main(){
  float half_=about.x*.5*pixels,wide=max(half_,.5);
  float solid=clamp(wide+.5-abs(across),0.,1.)*min(1.,half_/.5);
  colour=vec4(toScreen(air(lit(vec3(.045,.040,.036),vec3(0.,.3,.95),.9,.8,vec3(0.)),about.y)),1.)*solid;
}
