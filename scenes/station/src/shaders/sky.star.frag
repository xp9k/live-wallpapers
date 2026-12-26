in vec2 own;
flat in vec4 look;   // colour, light, radius, whether it has a cross of light
out vec4 colour;
void main(){
  float r=look.z,d=length(own),a=clamp((r-d)*pixels+.5,0.,1.);
  if(look.w>0.){
    vec2 q=abs(own);
    float n=min(q.x,q.y)-r*.34*max(0.,1.-max(q.x,q.y)/(r*5.2));
    a=max(a,.7*clamp(.5-n*pixels,0.,1.)*step(max(q.x,q.y),r*5.2));
  }
  vec3 c=look.x<.5?mix(vec3(.40,.62,1.),vec3(.92,.96,1.),look.x*2.):mix(vec3(.92,.96,1.),vec3(1.,.66,.40),look.x*2.-1.);
  a*=clamp(look.y,0.,1.);
  colour=vec4(toScreen(c),1.)*a;
}
