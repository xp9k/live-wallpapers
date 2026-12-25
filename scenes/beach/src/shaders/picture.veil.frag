// One pixel: what the clouds before the lamp let through, over the width of its glare.
void main(){
  if(toLamp.y>.33||toLamp.z>-.2){colour=vec4(1.);return;}
  float sum=0.;
  for(int i=0;i<5;i++){
    float a=float(i)*2.4;
    vec3 d=normalize(toLamp+vec3(cos(a),sin(a),0.)*.0045*sqrt(float(i)));
    sum+=clouds(d,vec3(0.),.0005).a*exp(-.4*cirrus(d));
  }
  colour=vec4(sum*.2);
}
