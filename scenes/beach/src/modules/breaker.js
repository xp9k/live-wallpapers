import * as T from '../../../../build/libs/three/three.module.min.js'
import data from '../assets/surf/breaker.bin'
import glsl from '../shaders/breaker.glsl'
import lips from '../assets/surf/breaker.json'

// Sections of breaking waves from build/breaker: half floats, 128 places, 64 moments, 3 kinds.
const map=new T.DataTexture(new Uint16Array(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)),128,192,T.RGBAFormat,T.HalfFloatType)
map.minFilter=map.magFilter=T.LinearFilter
map.needsUpdate=true
const number=v=>v.toFixed(5)
export const breakerField={uniforms:{breakerMap:{value:map}},glsl:`
const float BREAKER_ROW=${number(lips.row)};
const vec2 BREAKER_STEPS=vec2(${lips.steps.map(number).join(',')});
const vec4 BREAKER_LIP[3]=vec4[](${lips.lip.map(one=>`vec4(${one.map(number).join(',')})`).join(',')});
`+glsl}
