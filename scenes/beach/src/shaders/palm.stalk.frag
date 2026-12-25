varying vec3 palmP,palmN;
varying vec4 palmV;
void main(){
  vec3 n=normalize(palmN),v=normalize(cameraPosition-palmP);
  // Yellow-green, brown and scaly where it leaves the sheath, straw when the frond is dead.
  vec3 skin=mix(vec3(.17,.19,.055),vec3(.11,.15,.035),smoothstep(.1,.5,palmV.y));
  skin=mix(vec3(.15,.095,.05),skin,smoothstep(.015,.075,palmV.y+.012*sin(palmV.x*9.)));
  skin=mix(skin,vec3(.21,.14,.075),palmV.z);
  float open=palmGap(palmP-palmFoot),facing=dot(n,toLamp);
  vec3 light=lampTint*palmV.w*palmWithin(palmP,n,.05);
  vec3 c=skin*(light*max(0.,facing)+skyLight(n)*open),h=normalize(toLamp+v);
  c+=light*max(0.,facing)*.05*pow(max(0.,dot(n,h)),30.)*3.;
  c+=skyAt(reflect(-v,n),5.)*.35*pow(1.-clamp(dot(n,v),0.,1.),5.)*open*step(0.,reflect(-v,n).y);
  gl_FragColor=vec4(c,1.);
}
