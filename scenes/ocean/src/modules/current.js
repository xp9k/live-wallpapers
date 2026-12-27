import * as T from '../../../../build/libs/three/three.module.min.js'

// The water moves everything that is soft: the swell above pushes it to and fro, a slow current
// carries it on, eddies differ from place to place. One field in JavaScript and GLSL.
// pulse.x: strength of the current from the settings, .y: time, .z: strength of the waves. All rates are whole
// hundredths, so the field returns after this many seconds without a jump: a clock that runs for
// days would be too coarse for the video card.
export const period=200*Math.PI
export const pulse={value:new T.Vector4(1,0,1,0)}
// Direction in which the current goes, world xz.
export const heading=[.93,.3676]
export const currentField={uniforms:{pulse},glsl:`
uniform vec4 pulse;
// How far the water at a place has been pushed from its middle position, metres, about -.3 to .3.
vec3 surge(vec3 p){
  float t=pulse.y,a=.35*p.x+.22*p.z;
  float push=.17*sin(.86*t-a)+.08*sin(1.37*t-1.9*a+1.3)+.05*sin(.41*t+.6*a+.7);
  vec3 eddy=vec3(.03*sin(1.93*t+2.3*p.z+1.7*p.y),.02*sin(1.61*t+1.9*p.x+.8*p.z),.045*sin(1.21*t+1.6*p.x+1.1*p.y)+.02*sin(2.47*t+3.1*p.x));
  return pulse.x*(push*vec3(.93,.06,.3676)+eddy+vec3(.05,0.,.02));
}
// The same for the tip of something soft that grows on a root: h is 0 at the root and 1 at the tip, soft its
// reach in metres. Parts farther out follow later, so that the movement runs along the branches.
vec3 bend(vec3 root,float h,float soft){
  float t=pulse.y,a=.35*root.x+.22*root.z+1.1*h;
  float push=.6*sin(.86*t-a)+.27*sin(1.37*t-1.9*a+1.3)+.16*sin(.41*t+.6*a+.7)+.12;
  float side=.3*sin(1.21*t+1.6*root.x-1.4*h)+.14*sin(2.47*t+3.1*root.x+2.*root.z-2.*h);
  float k=pulse.x*soft*h*h;
  return k*vec3(.93*push-.3676*side,-.35*k*(push*push+side*side)/max(soft,.001),.3676*push+.93*side);
}
`}
// Position of the water at a place, as surge() above.
export function surge(x,y,z,out){
  const {x:strength,y:t}=pulse.value,a=.35*x+.22*z
  const push=.17*Math.sin(.86*t-a)+.08*Math.sin(1.37*t-1.9*a+1.3)+.05*Math.sin(.41*t+.6*a+.7)
  out.x=strength*(push*.93+.03*Math.sin(1.93*t+2.3*z+1.7*y)+.05)
  out.y=strength*(push*.06+.02*Math.sin(1.61*t+1.9*x+.8*z))
  out.z=strength*(push*.3676+.045*Math.sin(1.21*t+1.6*x+1.1*y)+.02*Math.sin(2.47*t+3.1*x)+.02)
  return out
}
