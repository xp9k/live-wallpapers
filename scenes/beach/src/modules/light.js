import * as T from '../../../../build/libs/three/three.module.min.js'
import {heavens} from './heavens.js'

// Light of the hour. Brightness is relative: at noon the sun gives a white sheet that faces it
// the radiance 1, and every hour is already exposed for its own mean light.
//   lit surface = albedo * (lampTint * dot(n, toLamp) * cloudLight(p) * palmLight(p) + skyLight(n))
export const lamp={
  uniforms:{toLamp:{value:new T.Vector3(0,1,0)},lampTint:{value:new T.Vector3(1,1,1)},
    phase:{value:new T.Vector4(1,0,0,0)},toSun:{value:new T.Vector3()},toMoon:{value:new T.Vector3()},moonLit:{value:new T.Vector3()}},
  glsl:`
uniform vec3 toLamp,lampTint,toSun,toMoon; // unit vectors; radiance of a white sheet that faces the lamp
uniform vec3 moonLit;                      // unit vector from the moon to the sun
uniform vec4 phase;                        // day, golden hour, twilight, night
// What mirrors see of the lamp. Its light lingers a little after it has set, its disc does not: the
// middle of the part above the horizon, and the size of this part, 0..1.
const float lampRadius=.0056;
vec3 lampSeen(){return normalize(vec3(toLamp.x,max(toLamp.y,.5*(toLamp.y+lampRadius)),toLamp.z));}
float lampPart(){return smoothstep(-lampRadius,lampRadius,toLamp.y);}
`}
// The air, per metre at sea level, for red, green and blue: scattering of the molecules, of the
// haze, and what ozone swallows. The shaders use the same numbers, see sky.air.glsl.
export const air={ground:6360e3,top:6440e3,rayleigh:[5.802e-6,13.558e-6,33.1e-6],mie:6.5e-6,mieLoss:7.2e-6,
  ozone:[.75e-6,2.16e-6,.1e-6],
  // Sunlight above the air, balanced so that the noon sun is a little warm.
  sun:[1.1,1.17,1.27],moon:[.125,.165,.225]}
// Share of the light of a body that comes down to a place some metres above the sea.
export function through(height,above=4){
  const mu=Math.sin(height*Math.PI/180),r=air.ground+above,b=r*mu
  const length=-b+Math.sqrt(b*b-r*r+air.top*air.top),depth=[0,0,0],steps=48
  for(let i=0;i<steps;i++){
    // Short steps in the dense air near the ground.
    const a=(i/steps)**2*length,c=((i+1)/steps)**2*length,t=(a+c)/2
    const h=Math.max(0,Math.sqrt(r*r+t*t+2*t*b)-air.ground)
    const thin=Math.exp(-h/8000),haze=Math.exp(-h/1200),ozone=Math.max(0,1-Math.abs(h-25000)/15000)
    for(let k=0;k<3;k++)depth[k]+=(air.rayleigh[k]*thin+air.mieLoss*haze+air.ozone[k]*ozone)*(c-a)
  }
  // For high places the body sets later, behind the edge of the earth.
  const low=mu<0?r*Math.sqrt(1-mu*mu)-air.ground:above,open=above>4?Math.max(0,Math.min(1,(low+350)/700)):1
  const [r1,g1,b1]=depth.map(d=>open*Math.exp(-d))
  // A camera sees wide bands of colour, so that the light of the low sun is orange, not pure red.
  return [.92*r1+.08*g1,.13*r1+.83*g1+.04*b1,.03*r1+.13*g1+.84*b1]
}
// Exposure of the camera, in stops, for the height of the sun in degrees. After the end of
// the twilight it stays: from then on the moon and the stars have a brightness of their own.
const stops=[[-14,9.7],[-10,9.4],[-6.5,7.7],[-3.4,4.8],[-1,2.95],[1,2.2],[3.4,1.65],[8,.95],[14,.5],[25,.15],[50,0]]
function expose(height){
  const [low,high]=[stops[0],stops[stops.length-1]]
  if(height<=low[0])return 2**low[1]
  if(height>=high[0])return 2**high[1]
  const i=stops.findIndex(([h])=>h>height),slope=n=>{
    const a=stops[Math.max(0,n-1)],b=stops[Math.min(stops.length-1,n+1)]
    return (b[1]-a[1])/(b[0]-a[0])
  }
  const [[h0,s0],[h1,s1]]=[stops[i-1],stops[i]],w=h1-h0,t=(height-h0)/w,u=1-t
  return 2**((1+2*t)*u*u*s0+t*u*u*w*slope(i-1)+t*t*(3-2*t)*s1-t*t*u*w*slope(i))
}
export function lighting(){
  const now={}
  // cover: share of the sky under a grey deck, see weather.js. It hides sun and moon.
  function daytime(hour,settings,{cover}={cover:0}){
    Object.assign(now,heavens(hour,settings))
    const u=lamp.uniforms
    u.toLamp.value.set(...now.lamp.to)
    u.toSun.value.set(...now.sun.to)
    u.toMoon.value.set(...now.moon.to)
    u.moonLit.value.set(...now.moon.lit)
    u.phase.value.set(now.day,now.gold,now.twilight,now.night)
    now.exposure=expose(now.sun.height)
    const body=now.lamp,source=now.solar?air.sun:air.moon,gain=body.power*(now.solar?now.exposure:1)
    const part=through(Math.max(-.4,body.height))
    // The low moon keeps more of its light than the real one: it is the only lamp of the night.
    now.bare=part.map((p,k)=>(now.solar?p:p**.6)*source[k]*gain)
    u.lampTint.value.set(...now.bare).multiplyScalar((1-cover)**2)
    return now
  }
  return {now,daytime}
}
