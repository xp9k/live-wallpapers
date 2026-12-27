varying vec3 palmP,palmN,palmW,palmO;
varying vec4 palmV;
// Colours of a blade from fresh over grown and yellow to dead: upper side, lower side, light that shines through.
vec3 palmTone(float t,vec3 fresh,vec3 grown,vec3 yellow,vec3 dead){
  return t<.3?mix(fresh,grown,t/.3):t<.45?grown:t<.7?mix(grown,yellow,(t-.45)/.25):mix(yellow,dead,min(1.,(t-.7)/.25));
}
void main(){
  float u=palmV.y,chance=palmO.z;
  // The two halves of the blade hang down from its rib. Old tips dry first.
  vec3 w=normalize(palmW),n=normalize(palmN+w*palmV.x*.42),v=normalize(cameraPosition-palmP);
  float tone=palmV.z+.5*smoothstep(.72+.25*chance,1.05,u)*smoothstep(.1,.35,palmV.z);
  vec3 top=palmTone(tone,vec3(.070,.110,.028),vec3(.026,.055,.024),vec3(.165,.145,.05),vec3(.145,.122,.095));
  vec3 below=palmTone(tone,vec3(.10,.140,.055),vec3(.058,.092,.048),vec3(.185,.165,.075),vec3(.16,.137,.108));
  vec3 through=palmTone(tone,vec3(.120,.152,.034),vec3(.062,.104,.018),vec3(.122,.112,.034),vec3(.040,.032,.024));
  // Veins along the blade and uneven growth across it.
  float fine=1.-smoothstep(.02,.12,fwidth(palmV.x));
  float shade=(.8+.4*fract(chance*31.7))*(1.+.07*sin(u*(4.+11.*chance)+chance*50.))*(1.+.10*fine*sin(palmV.x*31.)*sin(palmV.x*13.+chance*9.)),rib=(1.-smoothstep(.06,.2,abs(palmV.x)))*(1.-smoothstep(.15,.5,fwidth(palmV.x)))*(1.-u);
  bool under=dot(n,v)<0.;
  vec3 look=under?-n:n,skin=mix((under?below:top)*shade,vec3(.24,.26,.09),.5*rib),pass=through*shade*(1.-.8*rib);
  // Rain makes the leaves darker and glossy.
  skin*=1.-.22*weather.w;
  float facing=dot(look,toLamp),open=palmO.x;
  vec3 light=lampTint*(palmO.y*palmWithin(palmP,look*sign(facing),.035));
  vec3 c=light*(skin*max(0.,facing)+pass*max(0.,-facing));
  c+=open*(skin*skyLight(look)+pass*.8*skyLight(-look));
  // Wax: a broad sheen of the lamp and a pale one of the sky.
  vec3 h=normalize(toLamp+v),r=reflect(-v,look);
  float nh=max(0.,dot(look,h)),rough=under?.3:.13,q=nh*nh*(rough-1.)+1.;
  float f=.04+.96*pow(1.-clamp(dot(h,v),0.,1.),5.),nv=clamp(dot(look,v),.05,1.);
  c+=light*max(0.,facing)*f*rough/(4.*q*q*max(.1,nv+facing-nv*facing));
  // The lamp behind the leaf lights up the edges that turn away.
  c+=light*(.16+.5*phase.w)*pow(1.-nv,3.)*smoothstep(.1,.9,-dot(v,toLamp));
  c+=skyAt(vec3(r.x,abs(r.y),r.z),3.5)*(.05+.035*weather.w+.5*pow(1.-nv,5.))*open*smoothstep(-.5,.4,r.y)*(under?.5:1.);
  gl_FragColor=vec4(c,palmV.w);
}
