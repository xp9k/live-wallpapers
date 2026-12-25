varying vec2 incoming;
uniform float size;
void main(){
  // Surface that sends its light into this texel.
  vec2 a=dFdx(incoming)*size,b=dFdy(incoming)*size;
  gl_FragColor=vec4(min(abs(a.x*b.y-a.y*b.x),10.),0.,0.,1.);
}
