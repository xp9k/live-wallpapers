import * as T from '../../../../build/libs/three/three.module.min.js'
import {shore} from './layout.js'
import {airflow} from './wind.js'
import {lamp} from './light.js'
import {weatherField} from './weather-field.js'
import {skyField} from './sky-field.js'
import {palmShadow} from './palm-shadow.js'
import {surfField} from './surf-field.js'
import {sandField} from './sand-field.js'
import {swellGLSL} from './waves.js'

// Everything that one part of the scene may ask of another, in GLSL. The driver drops what a
// shader does not use.
const fields=[shore,airflow,{glsl:swellGLSL,uniforms:{}},lamp,weatherField,skyField,palmShadow,surfField,sandField]
export const common='precision highp float;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler3D;\n'+fields.map(one=>one.glsl).join('\n')
export const uniforms=()=>Object.assign({},...fields.map(one=>one.uniforms))
// A material that knows the shore, the air and the light. Own uniforms are added to the shared ones.
export function material({vertex,fragment,uniforms:own={},...rest}){
  return new T.ShaderMaterial({vertexShader:common+vertex,fragmentShader:common+fragment,uniforms:{...uniforms(),...own},...rest})
}
// A pass over a whole target: run(renderer, target).
const flat=new T.OrthographicCamera(),screen=new T.Mesh(new T.PlaneGeometry(2,2))
screen.frustumCulled=false
export function pass(renderer,material,target){
  screen.material=material
  renderer.setRenderTarget(target)
  renderer.render(screen,flat)
}
// Lets go of the renderer that drew last.
export function release(){
  screen.geometry.dispose()
  screen.material=null
}
