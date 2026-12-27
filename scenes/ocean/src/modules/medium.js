import * as T from '../../../../build/libs/three/three.module.min.js'
import {view} from './layout.js'

// Sea water. Per metre, for red, green and blue: what it swallows and what it scatters. A camera sees wide
// bands of colour: some orange belongs to its red and goes further than pure red.
const kinds={crystal:{swallow:[.185,.034,.013],scatter:.02},clear:{swallow:[.2,.045,.019],scatter:.036},
  hazy:{swallow:[.225,.062,.036],scatter:.08},murky:{swallow:[.26,.09,.078],scatter:.18}}
// Height of the mean sea level.
export const levels={shallow:4.2,usual:6.6,deep:11}

const v3=()=>({value:new T.Vector3()})
export const water={seaLevel:{value:levels.usual},waterLoss:v3(),waterFall:v3(),glowSky:v3(),glowLamp:v3()}
export const mediumField={uniforms:water,glsl:`
uniform float seaLevel;
uniform vec3 waterLoss; // share of a picture that is lost per metre on the way to the eye
uniform vec3 waterFall; // share of the light from above that is lost per metre of depth
uniform vec3 glowSky,glowLamp; // what a metre of water at the height of the eye throws towards the eye
// Share of the light just below the surface that reaches a place: from the sky, and along the beam of the lamp.
vec3 skyFall(float y){return exp(-waterFall*max(0.,seaLevel-y));}
vec3 lampFall(float y){return exp(-waterFall*max(0.,seaLevel-y)/toLight.y);}
// Water scatters forwards: it glows around the lamp. dir: unit vector from the eye.
float lampLobe(vec3 dir){float m=dot(dir,toLight),w=.5+.5*m;return .3+.55*w*w*w*w+1.5*pow(max(m,0.),14.);}
// The light that the water between the eye and a point adds. It is brighter above than below.
vec3 waterGlow(vec3 dir,float s){
  vec3 k=max(waterLoss-waterFall*dir.y,vec3(.006));
  return (glowSky+glowLamp*lampLobe(dir))*(1.-exp(-k*s))/k;
}
// A radiance at the point p as the eye sees it. Every material ends with this.
vec3 veil(vec3 c,vec3 p){
  vec3 v=p-cameraPosition;
  float s=length(v);
  return c*exp(-waterLoss*s)+waterGlow(v/s,s);
}
`}
// Sets the water for the light of the moment. lamp, sky: radiance of a white sheet just below the surface.
// Returns the balance of the camera for this depth: it gives back most of the red that the water takes.
export function balance({depth,clarity}){
  const {swallow,scatter}=kinds[clarity],level=levels[depth]
  water.seaLevel.value=level
  const fall=swallow.map(a=>1.04*a+.16*scatter),loss=swallow.map(a=>a+.62*scatter),way=level+2.4
  water.waterFall.value.set(...fall)
  water.waterLoss.value.set(...loss)
  return fall.map(k=>Math.exp((.88*(k-fall[1])+.58*fall[1])*way))
}
// The balance is meant for the reef: the open water keeps its own deep blue. white: what balance() gave.
export function glow({clarity},lamp,sky,toLight,white){
  const {scatter}=kinds[clarity],own=white.map(w=>(white[1]/w)**.9),{x,y,z}=water.waterFall.value,deep=water.seaLevel.value-view.eye[1]
  const fall=[x,y,z]
  // Light that has been scattered several times is part of it.
  water.glowSky.value.set(...sky.map((v,k)=>.5*scatter*v*own[k]*Math.exp(-fall[k]*deep)))
  water.glowLamp.value.set(...lamp.map((v,k)=>.34*scatter*v*own[k]*Math.exp(-fall[k]*deep/toLight)))
}
