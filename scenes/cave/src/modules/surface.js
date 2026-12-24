import * as T from '../../../../libs/three/three.module.min.js'
import {hole} from './heavens.js'
import beam from '../shaders/beam.glsl'
import pars from '../shaders/light.glsl'
import body from '../shaders/light.body.glsl'

// What every surface knows about the light. light.js keeps the values; all of them are already
// exposed for the eye of the moment, so that white paper in good light is about 1.
export const lit={
  bodyMap:{value:null},movingMap:{value:null},bodyMatrix:{value:new T.Matrix4()},bodySpan:{value:new T.Vector4(4,4,1,1)},
  bodyDisc:{value:.023},body:{value:new T.Vector3(0,1,0)},bodyLight:{value:new T.Vector3()},
  gap:{value:new T.Vector4()},gapDepth:{value:1},
  holeMap:{value:null},nookMap:{value:null},gathered:{value:new T.Vector4(1,1,1,0)},
  skyHole:{value:new T.Vector3()},hole:{value:new T.Vector3(...hole.at)},holeRadius:{value:new T.Vector2(...hole.radius)},
  probes:{value:null},probeMin:{value:new T.Vector3()},probeSpan:{value:new T.Vector3(1,1,1)},probeCount:{value:new T.Vector3(2,2,2)},
  sparks:{value:Array.from({length:12},()=>new T.Vector4())},sparkColour:{value:new T.Vector3(.62,1,.10)},
  strip:{value:new T.Vector2()},
  moving:{value:0},
  bare:{value:0}}
const lightPars=pars.replace('#include <beam>',()=>beam)

// The one material of all solid things. options: every MeshPhysicalMaterial option, and
//   through: share of light that shines through (leaves, thin cloth), a colour or number
//   shape: {uniforms, pars, normal, position, fpars, colour, rough, bump} GLSL of the module itself:
//     pars      declarations for the vertex shader
//     normal    vertex code that may change objectNormal
//     position  vertex code that may change transformed
//     fpars     declarations for the fragment shader
//     colour    fragment code after the maps that may change diffuseColor
//     rough     fragment code that may change roughnessFactor
//     bump      fragment code after the normal maps that may change normal (view space)
// Everything that casts a moving shadow needs caster(shape) as customDepthMaterial.
export function surface({through=0,shape={},...options}={}){
  const material=new T.MeshPhysicalMaterial({metalness:0,roughness:.85,...options})
  const inner=new T.Color()
  if(typeof through==='number')inner.setRGB(through,through,through);else inner.set(through)
  material.userData.through=through
  const insert=(code,mark,extra)=>extra?code.replace(mark,()=>mark+'\n'+extra):code
  const swap=(code,mark,extra)=>code.replace(mark,()=>extra)
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,lit,{through:{value:inner}},shape.uniforms)
    let v=shader.vertexShader,f=shader.fragmentShader
    v=insert(v,'#include <common>','varying vec3 litAt;\n'+(shape.pars??''))
    v=insert(v,'#include <beginnormal_vertex>',shape.normal)
    v=insert(v,'#include <begin_vertex>',shape.position)
    v=insert(v,'#include <project_vertex>',`vec4 litPoint=vec4(transformed,1.);
#ifdef USE_INSTANCING
litPoint=instanceMatrix*litPoint;
#endif
litAt=(modelMatrix*litPoint).xyz;`)
    f=insert(f,'#include <map_fragment>',shape.colour)
    f=insert(f,'#include <roughnessmap_fragment>',shape.rough)
    f=insert(f,'#include <normal_fragment_maps>',shape.bump)
    f=insert(f,'#include <common>',shape.fpars)
    f=insert(f,'#include <lights_physical_pars_fragment>','#define BEAM_TAPS 32\n'+lightPars)
    f=swap(f,'#include <lights_fragment_begin>',body)
    f=swap(f,'#include <lights_fragment_maps>','')
    f=swap(f,'#include <lights_fragment_end>','RE_IndirectSpecular(radiance,iblIrradiance,clearcoatRadiance,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);')
    // The bake asks for the plain colour.
    f=insert(f,'#include <opaque_fragment>',`// Very bright light is bent before the samples of an edge are mixed: edges stay smooth.
// All three colours are bent alike, so that wood in the sun stays brown and red cloth red.
float peak=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)),over=max(peak-.25,0.);
if(!(peak<1e4)){gl_FragColor.rgb=diffuseColor.rgb*.1;peak=.1;over=0.;}
// What is lost in brightness is given back in colour, or sunlit things look chalky.
gl_FragColor.rgb=max(mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,1.+.14*over/(over+.5)),0.);
gl_FragColor.rgb*=(peak-over+.42*log(1.+over/.42))/max(peak,1e-6);
if(bare>.5)gl_FragColor=vec4(material.diffuseColor,1.);`)
    shader.vertexShader=v
    shader.fragmentShader=f
  }
  const key=JSON.stringify([shape.pars,shape.normal,shape.position,shape.fpars,shape.colour,shape.rough,shape.bump])
  material.customProgramCacheKey=()=>key
  return material
}
export function caster({uniforms={},pars='',position=''}={},options={}){
  const material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,...options})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>',()=>'#include <common>\n'+pars)
      .replace('#include <begin_vertex>',()=>'#include <begin_vertex>\n'+position)
  }
  material.customProgramCacheKey=()=>pars+position
  return material
}
