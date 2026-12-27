import * as T from '../../../../build/libs/three/three.module.min.js'

// A sea breeze: it comes from the water, a little from the left, and strengthens in gusts that
// travel over the beach. One field in JavaScript and GLSL for everything that the air moves.
// breeze.x: strength from the settings, breeze.y: time, breeze.z: strength of the waves. All rates are whole hundredths, so the
// field returns after this many seconds without a jump: a clock that runs for days would be too
// coarse for the video card.
export const period=200*Math.PI
export const breeze={value:new T.Vector4(1,0,0,0)}
// Direction in which the air moves, world xz.
export const heading=[.42,.9075]
export const airflow={uniforms:{breeze},glsl:`
uniform vec4 breeze;
// Strength of the gust at a point, about .25 in a lull to 1.35 in a squall. Mean about .8.
float gust(vec2 q){
  float t=breeze.y-.16*dot(q,vec2(.42,.9075)),c=.11*dot(q,vec2(.9075,-.42));
  return .8+.3*sin(t*.37+c)+.17*sin(t*.83-1.7*c+1.9)+.11*sin(t*1.61+2.6*c+.7);
}
// Velocity of the air in metres per second at a point.
vec3 wind(vec3 p){
  float t=breeze.y-.16*dot(p.xz,vec2(.42,.9075)),g=breeze.x*gust(p.xz);
  vec3 eddy=vec3(.24*sin(t*1.31+p.y*.9+p.x*.7)+.16*sin(t*2.17-p.z*1.1+1.9),.12*sin(t*1.77+p.x*.8+1.1),
    .2*sin(t*1.13+p.y*.7-p.x*.5+.6)+.13*sin(t*2.63+p.z*.9+2.1));
  return 5.*g*(vec3(.42,0.,.9075)+eddy);
}
`}
export function gust(x,z){
  const t=breeze.value.y-.16*(x*.42+z*.9075),c=.11*(x*.9075-z*.42)
  return .8+.3*Math.sin(t*.37+c)+.17*Math.sin(t*.83-1.7*c+1.9)+.11*Math.sin(t*1.61+2.6*c+.7)
}
export function wind(x,y,z,out){
  const t=breeze.value.y-.16*(x*.42+z*.9075),g=5*breeze.value.x*gust(x,z)
  out.x=g*(.42+.24*Math.sin(t*1.31+y*.9+x*.7)+.16*Math.sin(t*2.17-z*1.1+1.9))
  out.y=g*.12*Math.sin(t*1.77+x*.8+1.1)
  out.z=g*(.9075+.2*Math.sin(t*1.13+y*.7-x*.5+.6)+.13*Math.sin(t*2.63+z*.9+2.1))
  return out
}
