import * as T from '../../../../build/libs/three/three.module.min.js'

// Air moves in from the open casement: calm spells, then soft gusts that travel through
// the room. The same field exists here and in GLSL, so that everything answers one wind.
// breeze.x: strength from the settings, breeze.y: time.
// All rates of the field are whole hundredths, so it returns after this many seconds without a
// jump. A clock that runs for days would be too coarse for the video card.
export const period=200*Math.PI
export const breeze={value:new T.Vector4(1,0,0,0)}
export const airflow=`
uniform vec4 breeze;
float gust(float t){
  return smoothstep(-1.2,1.6,sin(t*.23)+.6*sin(t*.41+1.7)+.35*sin(t*.97+.4));
}
// Air velocity in metres per second at a point of the room.
vec3 wind(vec3 p){
  float t=breeze.y-.45*p.z-.18*p.x;
  float g=.12+.88*gust(t);
  // Several rates that never fall into step: no rhythm that the eye could learn.
  vec3 eddy=vec3(.2*sin(t*1.31+p.y*2.1+p.x*1.7)+.15*sin(t*.83-p.y*1.3+p.x*2.9+1.9),.153*sin(t*1.07+p.x*2.3+1.1),
    .16*sin(t*1.73+p.y*1.6-p.x*1.2+.6)+.13*sin(t*1.09-p.y*1.1+p.x*2.3+2.1)+.12*sin(t*.67+p.y*.7+p.x*.9+4.));
  return breeze.x*g*(vec3(.16,.02,.95)+eddy);
}
`
const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
const gust=t=>smooth(-1.2,1.6,Math.sin(t*.23)+.6*Math.sin(t*.41+1.7)+.35*Math.sin(t*.97+.4))
export function wind(x,y,z,out){
  const t=breeze.value.y-.45*z-.18*x, g=breeze.value.x*(.12+.88*gust(t))
  out.x=g*(.16+.2*Math.sin(t*1.31+y*2.1+x*1.7)+.15*Math.sin(t*.83-y*1.3+x*2.9+1.9))
  out.y=g*(.02+.153*Math.sin(t*1.07+x*2.3+1.1))
  out.z=g*(.95+.16*Math.sin(t*1.73+y*1.6-x*1.2+.6)+.13*Math.sin(t*1.09-y*1.1+x*2.3+2.1)+.12*Math.sin(t*.67+y*.7+x*.9+4))
  return out
}
