import * as T from '../../../../build/libs/three/three.module.min.js'
import glsl from '../shaders/sand.field.glsl'

// The sand as a material, for the beach itself and for the floor under clear water. sand.js makes
// both pictures at the start. sandMap: height above bed(), its slopes and the open share of the sky
// on the rectangle below. sandGrain: a square of grains that repeats: slopes, tone, bits of shell.
const one=(data,type)=>{const t=new T.DataTexture(data,1,1,T.RGBAFormat,type);t.needsUpdate=true;return t}
export const sandPlace={left:-7.68,near:4.4,width:15.36,depth:6}
export const sandField={
  uniforms:{sandMap:{value:one(new Float32Array([0,0,0,1]),T.FloatType)},sandGrain:{value:one(new Uint8Array([128,128,128,128]),T.UnsignedByteType)}},
  glsl:glsl.replace('PLACE',Object.values(sandPlace).map(v=>v.toFixed(3)).join(','))
}
