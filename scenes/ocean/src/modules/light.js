import * as T from '../../../../build/libs/three/three.module.min.js'
import {heavens} from './heavens.js'
import {balance,glow} from './medium.js'
import {noise,smooth,mix} from './noise.js'

// Light of the hour under water. Brightness is relative: at noon the sun gives a white sheet that
// faces it just below the surface a radiance near 1, and every hour is already exposed for itself.
//   lit surface = albedo * (lampLight(p) * dot(n, toLight) + aroundLight(p, n))     see shared.js
const v3=(...v)=>({value:new T.Vector3(...v)})
export const lamp={
  uniforms:{toLight:v3(0,1,0),toLamp:v3(0,1,0),lampTint:v3(1,1,1),skyTint:v3(.2,.25,.33),phase:{value:new T.Vector4(1,0,0,0)},
    toSun:v3(),toMoon:v3(),moonLit:v3(),cloudCover:{value:0}},
  glsl:`
uniform vec3 toLight;  // unit vector to the lamp under water, after the refraction at the surface
uniform vec3 toLamp;   // the same in the air: sun or moon
uniform vec3 lampTint,skyTint; // radiance of a white sheet just below the surface: facing the lamp, facing up to the sky
uniform vec4 phase;    // day, golden hour, twilight, night
`}
// The air, per metre at sea level, for red, green and blue.
const air={ground:6360e3,top:6440e3,rayleigh:[5.802e-6,13.558e-6,33.1e-6],mieLoss:7.2e-6,ozone:[.75e-6,2.16e-6,.1e-6],
  sun:[1.12,1.17,1.25],moon:[.15,.2,.28]}
// Share of the light of a body that comes down to the sea.
function through(height){
  const mu=Math.sin(Math.max(-.4,height)*Math.PI/180),r=air.ground+4,b=r*mu
  const length=-b+Math.sqrt(b*b-r*r+air.top*air.top),depth=[0,0,0],steps=32
  for(let i=0;i<steps;i++){
    const a=(i/steps)**2*length,c=((i+1)/steps)**2*length,t=(a+c)/2,h=Math.max(0,Math.sqrt(r*r+t*t+2*t*b)-air.ground)
    const thin=Math.exp(-h/8000),haze=Math.exp(-h/1200),ozone=Math.max(0,1-Math.abs(h-25000)/15000)
    for(let k=0;k<3;k++)depth[k]+=(air.rayleigh[k]*thin+air.mieLoss*haze+air.ozone[k]*ozone)*(c-a)
  }
  const [x,y,z]=depth.map(d=>Math.exp(-d))
  return [.92*x+.08*y,.13*x+.83*y+.04*z,.03*x+.13*y+.84*z]
}
// By the height of the sun in degrees: how far the camera opens for the lamp, and the light of the
// whole sky on the sea, already exposed.
const table=[
  [-14,3,.02,.036,.06],[-9,3,.028,.046,.082],[-5,4,.05,.064,.115],[-2,8,.1,.1,.15],[1,12,.15,.145,.19],[5,8.5,.19,.195,.24],
  [12,4,.21,.23,.295],[25,1.55,.21,.245,.33],[40,1.1,.205,.25,.34],[62,1,.21,.26,.35]]
function lookup(height){
  const above=table.findIndex(([h])=>h>height),i=above<0?table.length-1:Math.max(1,above)
  const a=table[i-1],b=table[i],t=Math.max(0,Math.min(1,(height-a[0])/(b[0]-a[0])))
  return a.map((v,k)=>mix(v,b[k],t))
}
// Share of the light that passes the surface, for the cosines in the air and in the water.
function enters(up,down){
  const s=(up-1.333*down)/(up+1.333*down),p=(1.333*up-down)/(1.333*up+down)
  return 1-.5*(s*s+p*p)
}
export const covers={none:0,few:.16,some:.36,many:.64,most:.9}
export function lighting(){
  const now={}
  // t: a cloud may stand before the sun at this moment.
  function daytime(hour,settings,t=0){
    Object.assign(now,heavens(hour,settings))
    const u=lamp.uniforms,[x,y,z]=now.lamp.to,under=Math.sqrt(1-(x*x+z*z)/1.7769),wide=covers[settings.clouds]
    u.toLamp.value.set(x,y,z)
    u.toLight.value.set(x/1.333,under,z/1.333)
    u.toSun.value.set(...now.sun.to)
    u.toMoon.value.set(...now.moon.to)
    u.moonLit.value.set(...now.moon.lit)
    u.phase.value.set(now.day,now.gold,now.twilight,now.night)
    u.cloudCover.value=wide
    const [,open,...sky]=lookup(now.sun.height),part=through(now.lamp.height).map(p=>p**(1-.3*now.gold)),white=balance(settings)
    // Clouds go by one after another; thin edges first.
    const drift=.5+.5*noise(t*.016,3.7)+.22*noise(t*.052,9.1),hidden=wide?smooth(1.02-wide,1.22-wide,drift):0
    now.hidden=hidden
    const up=Math.max(.004,y),gain=now.lamp.power*up/under*enters(up,under)*(now.solar?open:1)*mix(1,.13,hidden)
    const source=now.solar?air.sun:air.moon
    now.lampTint=part.map((p,k)=>(now.solar?p:p**.6)*source[k]*gain*white[k])
    // Moonlight also comes from the whole sky.
    now.skyTint=sky.map((v,k)=>(v*(1+.35*hidden*now.day)+(now.solar?0:now.lamp.power*[.015,.024,.04][k]))*white[k])
    u.lampTint.value.set(...now.lampTint)
    u.skyTint.value.set(...now.skyTint)
    glow(settings,now.lampTint,now.skyTint,under,white)
    return now
  }
  return {now,daytime}
}
