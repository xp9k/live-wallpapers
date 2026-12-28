import * as T from '../../../../build/libs/three/three.module.min.js'
import {area} from './layout.js'
import glsl from '../shaders/surf.field.glsl'
import crest from '../shaders/surf.crest.glsl'

const blank=new T.DataTexture(new Uint8Array(4),1,1)
blank.needsUpdate=true
// The two patterns of the foam take turns: each is laid down anew when nothing of it is seen, not
// everywhere at the same moment.
export const turn={period:5,glsl:`
uniform highp sampler2D surfArt; // lace, bubbles, billows: see build/textures/foam.cjs
float surfTurn(vec2 q){return .35*sin(q.x*.31+q.y*.23)+.3*sin(q.x*.13-q.y*.37+1.7)+.2*sin(q.x*.71+.4);}
// How hard a part of the crest strikes the water, 0..1: no two places throw it up equally high.
float surfBurst(vec2 q){
  float a=0.,b=0.;
  // The mean of a few looks: the net of the water cannot follow narrow tips.
  for(int i=0;i<3;i++){
    vec2 at=q+vec2(.09*float(i-1),0.);
    a+=textureLod(surfArt,at*vec2(.37,.05)+.17,5.5).z;b+=textureLod(surfArt,at*vec2(.71,.11)+.61,6.).z;
  }
  return smoothstep(.36,.70,.2*a+.133*b);
}
`}
// The waves one by one. map: name of the picture that holds them.
export const crests=map=>crest.replaceAll('CREST_MAP',map)
// What the simulated surf gives to the water and to the sand. q is a point of the ground, world xz.
export const surfField={
  // Layers: 0 height, its slopes along x and z; 1 velocity of the upper layer, foam, freshness;
  // 2 wetness, film, sand in suspension, turbulence; 3 way of the foam since its pattern was laid down, for both patterns;
  // 4 velocity of the lower layer, mean velocity. surfClock: turns of the patterns.
  uniforms:{surfLayers:{value:blank},surfLines:{value:blank},surfArt:{value:blank},surfClock:{value:0}},
  glsl:turn.glsl+'uniform highp sampler2D surfLines; // the waves, as wide as the tank\n'+crests('surfLines')+glsl.replaceAll('AREA',`vec4(${[area.left,area.near,area.right-area.left,area.far-area.near].map(v=>v.toFixed(1)).join(',')})`)
}
