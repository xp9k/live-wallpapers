varying vec2 disc;
varying float edge;
varying vec3 tint;
void main(){
  float r=length(disc);
  gl_FragColor=vec4(tint*(1.-smoothstep(1.-edge,1.+edge,r))*(.8+.35*r*r),1.);
}
