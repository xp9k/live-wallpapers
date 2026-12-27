import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,pass} from './shared.js'
import {simple} from './detail.js'
import vertex from '../shaders/screen.vert'
import march from '../shaders/rays.march.frag'
import calm from '../shaders/rays.calm.frag'

// Shafts of sun or moon in the water. The waves gather the beam in some places and thin it out in others, the
// reef cuts pieces out of it. waterGlow() in medium.js has the mean of this light in the picture
// already: here only the difference is worked out, brighter or darker, in a smaller picture.
// part: how many pixels of the frame become one, steps: places along the way of a look.
const levels={low:{part:4,steps:8},medium:{part:3,steps:10},high:{part:3,steps:12},ultra:{part:4,steps:18}}
export function shafts(renderer,settings,depthMap){
  const plain={type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}
  const raw=new T.WebGLRenderTarget(1,1,plain),clean=new T.WebGLRenderTarget(1,1,plain)
  const own={depthMap:{value:depthMap},unproject:{value:new T.Matrix4()},eyeAt:{value:new T.Vector3()},steps:{value:14},fine:{value:1},strength:{value:0}}
  const flat={depthTest:false,depthWrite:false}
  const marching=material({vertex,fragment:march,uniforms:own,...flat})
  const calming=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:calm,uniforms:{from:{value:raw.texture}},...flat})
  return {map:clean.texture,
    resize(width,height,{name}){
      const light=simple(settings,'haze'),{part,steps}=light?levels.low:levels[name]
      own.steps.value=steps
      own.fine.value=light?0:1
      for(const target of [raw,clean])target.setSize(Math.ceil(width/part),Math.ceil(height/part))
    },
    // Gives the strength: nothing to add when there is no beam.
    draw(camera,now){
      const wanted=settings.rays/100,lit=Math.max(...now.lampTint)>.002
      own.strength.value=lit?wanted*(1+.5*now.gold+.35*now.night):0
      if(!own.strength.value)return 0
      own.unproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
      own.eyeAt.value.setFromMatrixPosition(camera.matrixWorld)
      pass(renderer,marching,raw)
      pass(renderer,calming,clean)
      return own.strength.value
    },
    dispose(){raw.dispose();clean.dispose();marching.dispose();calming.dispose()}
  }
}
