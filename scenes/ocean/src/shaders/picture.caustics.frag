varying vec2 incoming,outgoing;
float area(vec2 p){
  vec2 a=dFdx(p),b=dFdy(p);
  return abs(a.x*b.y-a.y*b.x);
}
void main(){
  float flux=area(incoming)/max(area(outgoing),1.e-9);
  gl_FragColor=vec4(vec3(min(.86,flux*.16)),1.);
}
