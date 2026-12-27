import * as T from '../../../../build/libs/three/three.module.min.js'
import {lamp} from './light.js'
import {mediumField} from './medium.js'
import {currentField} from './current.js'
import {bedField} from './terrain.js'
import {seaField} from './sea-field.js'
import {shadowField} from './shadow.js'
import {coverField} from './cover-field.js'

// What the light does to every surface, on top of the fields of the single modules.
const lighting={uniforms:{},glsl:`
// Radiance of a white sheet at p that faces the lamp: depth, waves and shadow are in it.
vec3 lampLight(vec3 p,vec3 n){return lampTint*lampFall(p.y)*caustic(p)*shade(p,n);}
// Light from everywhere else on a white sheet with the normal n: from the sky above, from the water at the sides,
// from the sand below, less where the reef is in the way.
vec3 aroundLight(vec3 p,vec3 n){
  vec4 open=cover(p+n*.16);
  vec3 sky=skyFall(p.y),beam=lampTint*lampFall(p.y);
  vec3 side=(glowSky+glowLamp*.6)/max(waterLoss,vec3(.03));
  vec3 above=skyTint*sky*1.05+beam*.12+side*.25,below=.42*(beam*toLight.y*.8+skyTint*sky)*vec3(1.,.95,.84);
  float lean=dot(n,normalize(open.xyz+vec3(0.,.25,0.)));
  vec3 c=mix(mix(below*open.w,side*1.25+below*.3,smoothstep(-1.,0.,lean)),above,smoothstep(-.2,1.,lean));
  return c*(.1+.9*open.w);
}
// A dull surface: albedo and normal at the point p. thin: 0..1, how much light comes through from behind.
vec3 lit(vec3 albedo,vec3 p,vec3 n,float thin){
  float d=dot(n,toLight);
  vec3 beam=lampLight(p,n*sign(d));
  return albedo*(beam*(max(d,0.)+thin*(.35*max(-d,0.)+.15))+aroundLight(p,n));
}
`}
// Everything that one part of the scene may ask of another, in GLSL. The driver drops what a shader does not use.
const fields=[lamp,mediumField,currentField,bedField,seaField,shadowField,coverField,lighting]
export const common='precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler3D;precision highp sampler2DArray;\n'+fields.map(one=>one.glsl).join('\n')
export const uniforms=()=>Object.assign({},...fields.map(one=>one.uniforms))
// A material that knows the reef, the water and the light. Own uniforms are added to the shared ones.
export function material({vertex,fragment,uniforms:own={},...rest}){
  return new T.ShaderMaterial({vertexShader:'#define gl_FragCoord vec4(0.)\n'+common+vertex,fragmentShader:common+fragment,uniforms:{...uniforms(),...own},...rest})
}
// What a mesh wears in the shadow map: the same vertex shader. The fragment shader only needs to discard holes.
export const castMaterial=({fragment='void main(){}',...rest})=>material({side:T.DoubleSide,...rest,fragment,colorWrite:false})
// A pass over a whole target, or over one slice of it.
const flat=new T.OrthographicCamera(),screen=new T.Mesh(new T.PlaneGeometry(2,2))
screen.frustumCulled=false
export function pass(renderer,material,target,slice=0){
  screen.material=material
  renderer.setRenderTarget(target,slice)
  renderer.render(screen,flat)
}
// Lets go of the renderer that drew last.
export function release(){
  screen.geometry.dispose()
  screen.material=null
}
