varying vec3 tone;
varying float blur;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  gl_FragColor=vec4(tone*smoothstep(1.,blur*.5,r),1.);
}
