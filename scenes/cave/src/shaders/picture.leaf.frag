uniform sampler2D leaves,sway;     // sway: cover, how far it gives way, number of the plant
uniform vec4 cut;
uniform float time,swayTop;
in vec2 st;
out vec4 colour;
// The draught of wind.js: whole turns in 600 seconds.
void main(){
  vec3 own=texture(sway,st).rgb;
  float t=time*.01047197551,a=own.b*31.+st.x*5.,b=own.b*17.-st.x*6.;
  float swell=.55+.45*sin(t*7.+a*.5)*sin(t*11.+1.7+b*.3);
  float wave=sin(t*43.+a+.8*sin(t*17.+b)),ripple=sin(t*97.+b*2.3+1.3*sin(t*29.+a));
  vec2 air=swell*vec2(.35*wave+.3*ripple,.45+.5*wave-.25*ripple);
  float beat=t*floor(61.+own.b*50.);
  float shiver=.13*(.5*sin(beat+own.b*40.)+.5*sin(beat*2.+own.b*120.));
  vec2 push=vec2(air.x+shiver,.25*abs(air.y)+.2*shiver)*own.g*swayTop*1.9;
  vec2 from=st-push*vec2(1.,16./9.);
  float cover=texture(sway,from).r;
  if(cover<.004)discard;
  vec2 on=(from-cut.xy)/cut.zw;
  colour=vec4(texture(leaves,vec2(on.x,1.-on.y)).rgb*cover,cover);
}
