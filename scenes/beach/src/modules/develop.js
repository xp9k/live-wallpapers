import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import vertex from '../shaders/screen.vert'
import shrink from '../shaders/shrink.frag'
import spread from '../shaders/spread.frag'
import develop from '../shaders/develop.frag'

// The frame of light, the glare of bright things around it and the film that makes the picture.
export function developing(renderer,settings){
  const type=T.HalfFloatType,plain={type,depthBuffer:false}
  const frame=new T.WebGLRenderTarget(1,1,{type})
  const down=Array.from({length:6},()=>new T.WebGLRenderTarget(1,1,{...plain})),up=down.slice(1).map(()=>new T.WebGLRenderTarget(1,1,{...plain}))
  const uniforms={frame:{value:frame.texture},halo:{value:up[0].texture},exposure:{value:1},
    phase:{value:new T.Vector4()}}
  const make=(fragmentShader,own)=>new T.ShaderMaterial({uniforms:own,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false})
  const smaller=make(shrink,{from:{value:null},pixel:{value:new T.Vector2()},first:{value:0}})
  const larger=make(spread,{from:{value:null},own:{value:null},pixel:{value:new T.Vector2()}})
  const last=make(develop,uniforms)
  function resize(width,height,level){
    const samples=Math.min(level.samples,renderer.capabilities.maxSamples)
    if(samples!==frame.samples){frame.dispose();frame.samples=samples}
    frame.setSize(width,height)
    down.forEach((target,i)=>target.setSize(Math.max(1,width>>i+1),Math.max(1,height>>i+1)))
    up.forEach((target,i)=>target.setSize(Math.max(1,width>>i+1),Math.max(1,height>>i+1)))
  }
  function draw(scene,camera,now){
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    let from=frame
    down.forEach((target,i)=>{
      smaller.uniforms.from.value=from.texture
      smaller.uniforms.pixel.value.set(1/from.width,1/from.height)
      smaller.uniforms.first.value=i?0:1
      pass(renderer,smaller,target)
      from=target
    })
    for(let i=up.length-1;i>=0;i--){
      larger.uniforms.from.value=from.texture
      larger.uniforms.own.value=down[i].texture
      larger.uniforms.pixel.value.set(1/from.width,1/from.height)
      pass(renderer,larger,up[i])
      from=up[i]
    }
    uniforms.exposure.value=settings.light
    uniforms.phase.value.set(now.day,now.gold,now.twilight,now.night)
    pass(renderer,last,null)
  }
  return {frame,resize,draw,dispose(){for(const target of [frame,...down,...up])target.dispose()}}
}
