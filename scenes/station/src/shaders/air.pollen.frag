in vec2 at;
flat in vec2 cover;
out vec4 colour;
void main(){
  float e=.7/pixels;
  colour=vec4(toScreen((lampTone+domeTone)*vec3(1.05,1.,.72)),1.)*(1.-smoothstep(-e,e,length(at)-cover.y))*cover.x;
}
