// The light of the hour and the water in front of a point, as in godrays.frag. All of it is
// smooth, so it is worked out for the corners of the meshes only.
uniform vec4 cycle;
uniform vec2 sourceAngle;
uniform float direct;
uniform vec3 sunTint;
uniform float rays;           // strength of the shafts of light
uniform vec3 view;            // width and height a metre away, shift of the lens
varying vec3 keep,grey,blush,veil,shaft;
void grade(){
  float depth=gl_Position.w,height=gl_Position.y/depth;
  vec2 dir=vec2(gl_Position.x/depth*view.x,(height+view.z)*view.y)*.5-sourceAngle;
  float day=cycle.x,gold=cycle.y,twilight=cycle.z,moon=cycle.w;
  float upper=smoothstep(.51,.91,height*.5+.5),path=smoothstep(.5,11.,depth);
  float pool=exp(-abs(dir.x)*2.65)*min(1.,day+gold+twilight+moon);
  float sky=pool*(.21+.79*upper);
  // Shares of the four times of the day.
  float low=1.-day,dusk=low*gold,late=low*(1.-gold)*twilight,dark=low*(1.-gold)*(1.-twilight);
  vec3 night=vec3(.026,.079,.17)*(.49+.34*moon+moon*pool*(.24+.65*upper))*dark;
  keep=day*(.96+.12*sky)*exp(-vec3(.86,.34,.18)*path*low)*mix(vec3(1.),vec3(1.34,.83,.66),gold)
    +dusk*(vec3(.32,.23,.29)+sunTint*sky*(.52+gold*.49))+late*vec3(.12,.17,.35)+.39*night;
  grey=.61*night;
  blush=late*sunTint*sky*(.064+.19*upper);
  veil=path*(dusk*vec3(.03,.006,.02)+late*vec3(.014,.007,.032)+dark*vec3(.0005,.002,.006))
    +sunTint*(gold*.19+twilight*.067)*sky*sky*(.45+.55*path);
  // Share of the lit water that lies in front of the point.
  float center=2.1/sourceAngle.y;
  shaft=(sunTint*mix(vec3(.105,.205,.226),vec3(.21,.155,.095),gold)*direct+vec3(.002,.008,.019)*moon)
    *smoothstep(center-1.7,center+1.5,depth)*rays;
}
