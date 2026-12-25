varying vec2 disc;
varying float glow;
void main(){
  float r=dot(disc,disc);
  float a=glow*(exp(-9.*r)+.18*exp(-2.6*r))*smoothstep(1.,.5,r);
  gl_FragColor=vec4(vec3(.01,.3,1.)*a*1.1,0.);
}
