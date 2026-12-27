import * as T from '../../../../build/libs/three/three.module.min.js'
import {area} from './layout.js'
import glsl from '../shaders/surf.field.glsl'

const blank=new T.DataTexture(new Uint8Array(4),1,1)
blank.needsUpdate=true
// The two patterns of the foam take turns: each is laid down anew when nothing of it is seen, not
// everywhere at the same moment.
export const turn={period:5,glsl:`
float surfTurn(vec2 q){return .35*sin(q.x*.31+q.y*.23)+.3*sin(q.x*.13-q.y*.37+1.7)+.2*sin(q.x*.71+.4);}
`}
// What the simulated surf gives to the water and to the sand. q is a point of the ground, world xz.
export const surfField={
  // Layers: 0 height, its slopes along x and z, roller; 1 velocity, foam, freshness; 2 wetness, film;
  // 3 way of the foam since its pattern was laid down, for both patterns. surfClock: turns of the patterns.
  uniforms:{surfLayers:{value:blank},surfArt:{value:blank},surfClock:{value:0}},
  glsl:turn.glsl+glsl.replaceAll('AREA',`vec4(${[area.left,area.near,area.right-area.left,area.far-area.near].map(v=>v.toFixed(1)).join(',')})`)
}
