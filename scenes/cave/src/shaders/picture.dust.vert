layout(location=0) in vec3 seat;
layout(location=1) in vec4 trait;   // size, brightness, two phases
uniform float time,pixels;
uniform vec3 body,bodyLight;
out vec3 tone;
out float blur;
const vec3 hole=vec3(.15,5.05,-7.4);
float drift(float turns,float phase){return sin(6.2831853*(turns*time/1200.+phase));}
// The motes of dust.vert. The oval of the hole tells what is lit instead of a depth map.
void main(){
  float fall=fract(seat.y-time*floor(1.+3.*trait.z)/1200.);
  float y=.03+fall*(hole.y-.1);
  vec3 at=hole+vec3((seat.x-.5)*3.6,0.,(seat.z-.5)*2.6)-body*((hole.y-y)/max(body.y,.2));
  at.y=y;
  at+=vec3(drift(37.+floor(trait.w*30.),trait.z),.4*drift(51.,trait.w),drift(29.+floor(trait.z*30.),trait.w*3.))*.09;
  at+=vec3(drift(211.,trait.w*7.),drift(173.,trait.z*5.),drift(197.,trait.z*9.))*.012;
  vec2 q=(at+body*((hole.y-at.y)/max(body.y,.01))-hole).xz/vec2(1.45,.85);
  float lit=smoothstep(1.,.85,length(q));
  vec2 st=seenAt(at);
  gl_Position=onScreen(st);
  if(lit<=0.||at.z>-.6||at.z<-metres(st)+.05){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;tone=vec3(0.);blur=1.;return;}
  float real=trait.x*.0026*pixels/-at.z,shown=max(real,1.35);
  gl_PointSize=shown+1.;
  blur=shown/(shown+1.);
  float flash=.35+.65*pow(.5+.5*drift(floor(160.+240.*trait.w),trait.z*11.),4.)*2.4;
  float forward=dot(normalize(at-vec3(0.,1.57,0.)),body);
  tone=bodyLight*lit*trait.y*flash*(.05+.16*pow(max(forward,0.),3.))*min(1.,real*real/(shown*shown));
}
