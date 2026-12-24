attribute vec4 trait;
uniform float time;
uniform float pixels;
uniform vec3 hole;
varying vec3 tone;
varying float blur;
float drift(float turns,float phase){return sin(6.2831853*(turns*time/1200.+phase));}
void main(){
  // A slanted column that follows the beam from the hole to the floor. Air sinks slowly in it.
  float fall=fract(position.y-time*floor(1.+3.*trait.z)/1200.);
  float y=.03+fall*(hole.y-.1);
  vec3 at=hole+vec3((position.x-.5)*3.6,0.,(position.z-.5)*2.6)-body*((hole.y-y)/max(body.y,.2));
  at.y=y;
  at+=vec3(drift(37.+floor(trait.w*30.),trait.z),.4*drift(51.,trait.w),drift(29.+floor(trait.z*30.),trait.w*3.))*.09;
  at+=vec3(drift(211.,trait.w*7.),drift(173.,trait.z*5.),drift(197.,trait.z*9.))*.012;
  float lit=beamThere(at);
  vec4 view=viewMatrix*vec4(at,1.);
  gl_Position=projectionMatrix*view;
  if(lit<=0.||view.z>-.6){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  float true_=trait.x*.0026*pixels/-view.z;      // width in pixels
  float shown=max(true_,1.35);
  gl_PointSize=shown+1.;
  blur=shown/(shown+1.);
  // Flakes turn and flash; small drops shine towards the eye when the light comes from behind.
  float flash=.35+.65*pow(.5+.5*drift(floor(160.+240.*trait.w),trait.z*11.),4.)*2.4;
  float forward=dot(normalize(at-cameraPosition),body);
  tone=bodyLight*trait.y*flash*(.05+.16*pow(max(forward,0.),3.))*min(1.,true_*true_/(shown*shown));
}
