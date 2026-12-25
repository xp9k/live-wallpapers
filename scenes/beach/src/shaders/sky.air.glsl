// The air as in "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" by
// Sebastien Hillaire. Lengths in kilometres. The numbers are those of light.js.
const float GROUND=6360.,TOP=6440.;
const vec3 RAYLEIGH=vec3(5.802e-3,13.558e-3,33.1e-3),OZONE=vec3(.75e-3,2.16e-3,.1e-3);
const float MIE=6.5e-3,MIE_LOSS=7.2e-3,PI=3.14159265;
vec3 density(float h){return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
vec3 loss(vec3 d){return RAYLEIGH*d.x+MIE_LOSS*d.y+OZONE*d.z;}
float toTop(float r,float mu){return max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+TOP*TOP)));}
// Place of a height and a direction in the table of transmittance, after Eric Bruneton.
vec2 passPlace(float r,float mu){
  float all=sqrt(TOP*TOP-GROUND*GROUND),rho=sqrt(max(0.,r*r-GROUND*GROUND)),low=TOP-r,high=rho+all;
  return vec2((toTop(r,mu)-low)/(high-low),rho/all);
}
#ifdef PASS_TABLE
uniform sampler2D airPass;
// Light of a body on its way from space to a height. It sets behind the edge of the earth.
vec3 lightAt(float r,float mu){
  float edge=-sqrt(max(0.,1.-GROUND*GROUND/(r*r)));
  return texture(airPass,passPlace(r,max(mu,edge+.0004))).rgb*smoothstep(-.0055,.0055,mu-edge);
}
#endif
// A camera sees wide bands of colour: light that was reddened a lot is orange, not pure red.
vec3 bands(vec3 c){return vec3(.92*c.r+.08*c.g,.13*c.r+.83*c.g+.04*c.b,.03*c.r+.13*c.g+.84*c.b);}
float rayleighPhase(float c){return 3./(16.*PI)*(1.+c*c);}
float lobe(float c,float g){return (1.-g*g)/(4.*PI*pow(max(1e-4,1.+g*g-2.*g*c),1.5));}
// Haze over the sea: a wide lobe and the narrow aureole around the lamp.
float miePhase(float c){return .74*lobe(c,.7)+.26*lobe(c,.93);}
