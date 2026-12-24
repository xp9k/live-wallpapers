uniform sampler2D map;
uniform vec2 pixel;
uniform float share;
varying vec2 st;
vec3 at(float x,float y){return texture2D(map,st+vec2(x,y)*pixel).rgb;}
void main(){
  vec3 c=4.*at(0.,0.)+2.*(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
  gl_FragColor=vec4(c/16.*share,share);
}
