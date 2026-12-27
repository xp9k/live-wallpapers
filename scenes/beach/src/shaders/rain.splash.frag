in vec3 at;
in float seen,own;
uniform vec3 rainLight;
float part(float k){return fract(sin(own*91.7+k*37.3)*4375.5);}
void main(){
  // A low crown of water that opens and sinks, a few droplets fly out of it.
  float age=at.z,high=(.25+.75*own)*2.6*age*(1.15-age),wide=.12+.55*age,x=(at.x-(part(4.)-.5)*.3)/wide;
  float cover=.55*exp(-x*x)*smoothstep(high,high*.2,at.y)*smoothstep(0.,.05,at.y+.02);
  for(int i=0;i<3;i++){
    float k=float(i),h=part(k),lean=(part(k+9.)-.5)*1.9;
    vec2 off=at.xy-vec2(lean*age,age*(1.4+1.6*h)-age*age*(1.7+1.5*h));
    float r=.05+.05*part(k+21.);
    cover+=.5*exp(-dot(off,off)/(r*r));
  }
  colour=rainLook(rainLight,min(.42,cover*.40)*(1.-age*age)*seen);
}
