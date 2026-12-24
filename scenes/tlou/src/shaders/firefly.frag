varying vec2 disc;
varying vec3 light;
void main(){
  float r=length(disc);
  if(r>1.)discard;
  // The lantern itself, the glow of the lit belly and a wide halo in the damp night air.
  float q=r*r,rim=1.-r;
  float shape=exp(-150.*q)+.085*exp(-26.*q)*rim+.012*rim*rim*rim;
  gl_FragColor=vec4(light*shape,0.);
}
