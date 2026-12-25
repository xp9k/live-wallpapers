// Plankton that flashes blue in the dark where the water moves fast.
attribute vec4 seed;
uniform float lines;
varying vec2 disc;
varying float glow;
void main(){
  float a=6.2832*seed.w,t=pulse.y;
  vec3 p=vec3(0.);
  // More of it far away than near, because the view is wider there.
  p.z=-1.3-8.*sqrt(seed.z);
  p.x=(seed.x-.5)*(1.95*-p.z+.4);
  p.y=bed(p.xz).x+.03+2.4*seed.y*seed.y;
  p+=surge(p);
  float rounds=30.+floor(50.*fract(seed.w*17.3)),whole=628.31853/rounds,age=mod(t+fract(seed.w*5.7)*whole,whole);
  float flash=smoothstep(0.,.07,age)*exp(-age*mix(1.1,3.2,fract(seed.w*3.1)));
  // Speed of the surge, see current.js.
  float stir=abs(cos(.86*t-.35*p.x-.22*p.z)+.45*cos(1.37*t-.66*p.x-.42*p.z+1.3));
  glow=flash*smoothstep(.35,1.1,stir*min(pulse.x,1.6))*(.35+.65*fract(seed.w*23.))*phase.w*3.4;
  vec4 q=viewMatrix*vec4(p,1.);
  float s=-q.z,radius=max(.01,2.6*1.046*s/lines)*step(.004,glow);
  glow*=exp(-.06*s);
  disc=position.xy;
  q.xy+=position.xy*radius;
  gl_Position=projectionMatrix*q;
}
