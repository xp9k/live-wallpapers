// The draught of the cave, shared by everything that moves: x along the world x axis, y along z.
import * as T from '../../../../build/libs/three/three.module.min.js'
export const period=600
export const breeze={value:new T.Vector4()}   // strength, time within the period, 0, 0

// draught(p): the push of the air at a point, about -1..1 on each axis. Air sinks from the hole
// in the vault and creeps along the floor towards the mouth behind the viewer, in slow uneven
// waves. All speeds are whole turns of the period, so that nothing jumps when it starts anew.
export const draught=`
uniform vec4 breeze;
vec2 draught(vec3 p){
  float t=breeze.y*.01047197551;
  float a=dot(p.xz,vec2(.9,-1.7)),b=dot(p.xz,vec2(-1.6,-.8));
  float swell=.55+.45*sin(t*7.+a*.5)*sin(t*11.+1.7+b*.3);
  float wave=sin(t*43.+a+.8*sin(t*17.+b));
  float ripple=sin(t*97.+b*2.3+1.3*sin(t*29.+a));
  return breeze.x*swell*vec2(.35*wave+.3*ripple,.45+.5*wave-.25*ripple);
}
`
