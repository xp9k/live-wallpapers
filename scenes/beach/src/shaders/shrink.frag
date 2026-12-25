// Half the size with a wide soft filter, so that small bright things do not flicker in the glare.
varying vec2 st;
uniform sampler2D from;
uniform vec2 pixel;
uniform float first;
vec4 at(float x,float y){
  vec3 c=min(texture2D(from,st+vec2(x,y)*pixel).rgb,vec3(60.));
  // In the first step a single spark weighs less than its brightness.
  return vec4(c,1.)/(1.+first*max(c.r,max(c.g,c.b)));
}
void main(){
  vec4 near=at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
  vec4 cross=at(0.,-2.)+at(-2.,0.)+at(2.,0.)+at(0.,2.),far=at(-2.,-2.)+at(2.,-2.)+at(-2.,2.)+at(2.,2.);
  vec4 sum=near*.125+at(0.,0.)*.125+cross*.0625+far*.03125;
  gl_FragColor=vec4(sum.rgb/sum.a,1.);
}
