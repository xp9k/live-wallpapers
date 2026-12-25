// Table of the light that passes from a height to space.
varying vec2 st;
layout(location=0) out vec4 result;
void main(){
  vec2 at=clamp((st*vec2(256.,64.)-.5)/vec2(255.,63.),0.,1.);
  float all=sqrt(TOP*TOP-GROUND*GROUND),rho=all*at.y,r=sqrt(rho*rho+GROUND*GROUND);
  float low=TOP-r,high=rho+all,d=low+at.x*(high-low);
  float mu=d<=0.?1.:clamp((all*all-rho*rho-d*d)/(2.*r*d),-1.,1.);
  vec3 depth=vec3(0.);
  for(int i=0;i<48;i++){
    float a=float(i)/48.,b=float(i+1)/48.,t=.5*(a*a+b*b)*d;
    depth+=loss(density(max(0.,sqrt(r*r+t*t+2.*t*r*mu)-GROUND)))*(b*b-a*a)*d;
  }
  result=vec4(exp(-depth),1.);
}
