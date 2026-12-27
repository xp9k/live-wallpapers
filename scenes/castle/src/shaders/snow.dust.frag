uniform sampler2D snowNoise;
flat in vec4 tone;
flat in vec4 body;
flat in vec2 along;
in vec2 at;
out vec4 colour;
void main(){
  vec2 q=at-along*clamp(dot(at,along),-body.y,body.y);
  float d=length(q)/body.x,a;
  if(body.z>.5){
    float n=textureLod(snowNoise,at/body.x*.07+body.w*vec2(3.7,9.1),0.).r;
    a=smoothstep(1.,.1,d+(n-.5)*.9);a*=a;
  }else a=1.-smoothstep(.55,1.2,d);
  a*=tone.a;
  colour=vec4(tone.rgb,1.-.4*phase.w)*a;
}
