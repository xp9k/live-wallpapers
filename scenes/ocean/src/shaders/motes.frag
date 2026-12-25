varying vec2 disc;
varying vec3 light;
varying float dense;
void main(){
  float r=dot(disc,disc);
  float a=dense*exp(-2.2*r)*smoothstep(1.,.6,r)*1.6;
  gl_FragColor=vec4(light*a,a*.5);
}
