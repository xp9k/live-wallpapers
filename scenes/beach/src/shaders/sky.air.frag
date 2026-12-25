// Panorama of the clear air for sun and moon. The haze is kept apart without its phase:
// the bright aureole is too narrow for a small picture.
varying vec2 st;
layout(location=0) out vec4 clear;
layout(location=1) out vec4 sunHaze;
layout(location=2) out vec4 moonHaze;
uniform sampler2D airAgain;
uniform vec3 sunLight,moonLight;
void main(){
  vec3 way=skyToward(st);
  float r=GROUND+.02,far=toTop(r,way.y);
  vec3 pass=vec3(1.),soft=vec3(0.),hazy=vec3(0.),hazyMoon=vec3(0.);
  float sunPhase=rayleighPhase(dot(way,toSun)),moonPhase=rayleighPhase(dot(way,toMoon));
  for(int i=0;i<STEPS;i++){
    float a=float(i)/float(STEPS),b=float(i+1)/float(STEPS),t=.5*(a*a+b*b)*far,part=(b*b-a*a)*far;
    vec3 p=vec3(0.,r,0.)+way*t;
    float h=length(p),sun=dot(p,toSun)/h,moon=dot(p,toMoon)/h,high=sqrt(max(0.,h-GROUND)/(TOP-GROUND));
    vec3 d=density(h-GROUND),scatter=RAYLEIGH*d.x+MIE*d.y,gone=loss(d),left=exp(-gone*part),over=pass*(1.-left)/max(gone,vec3(1e-9));
    vec3 s=sunLight*bands(lightAt(h,sun)),m=lightAt(h,moon);
    // The eye sees no colours by moonlight, only cold grey.
    m=moonLight*mix(m,vec3(dot(m,vec3(.25,.5,.25))),.8);
    soft+=over*(RAYLEIGH*d.x*(s*sunPhase+m*moonPhase)+scatter*(sunLight*texture(airAgain,(vec2(sun*.5+.5,high)*31.+.5)/32.).rgb
      +moonLight*dot(texture(airAgain,(vec2(moon*.5+.5,high)*31.+.5)/32.).rgb,vec3(.3,.5,.2))));
    hazy+=over*MIE*d.y*s;
    hazyMoon+=.6*over*MIE*d.y*m;
    pass*=left;
  }
  // Glow of the night air and of all faint stars together.
  soft+=vec3(.0011,.0015,.0021)*(1.-pass*.6)*phase.w;
  clear=vec4(soft,1.);
  sunHaze=vec4(hazy,1.);
  moonHaze=vec4(hazyMoon,1.);
}
