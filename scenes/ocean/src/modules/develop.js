import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import {shafts} from './rays.js'
import {water} from './medium.js'
import vertex from '../shaders/screen.vert'
import shrink from '../shaders/shrink.frag'
import spread from '../shaders/spread.frag'
import develop from '../shaders/develop.frag'

// The frame of light, the shafts in the water, the glare of bright things and the film that makes the picture.
export function developing(renderer,settings){
  const type=T.HalfFloatType,plain={type,depthBuffer:false}
  const frame=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
  const down=Array.from({length:6},()=>new T.WebGLRenderTarget(1,1,{...plain})),up=down.slice(1).map(()=>new T.WebGLRenderTarget(1,1,{...plain}))
  const rays=shafts(renderer,settings,frame.depthTexture)
  const uniforms={frame:{value:frame.texture},halo:{value:up[1].texture},soft:{value:down[1].texture},depthMap:{value:frame.depthTexture},rayMap:{value:rays.map},rayAmount:{value:0},
    unproject:{value:new T.Matrix4()},eyeAt:{value:new T.Vector3()},seaLevel:water.seaLevel,waterLoss:water.waterLoss,exposure:{value:1},phase:{value:new T.Vector4()}}
  const make=(fragmentShader,own)=>new T.ShaderMaterial({uniforms:own,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false})
  const smaller=make(shrink,{from:{value:null},pixel:{value:new T.Vector2()},first:{value:0}})
  const larger=make(spread,{from:{value:null},own:{value:null},pixel:{value:new T.Vector2()}})
  const last=make(develop,uniforms)
  function resize(width,height,level){
    const samples=Math.min(level.samples,renderer.capabilities.maxSamples)
    if(samples!==frame.samples){frame.dispose();frame.samples=samples}
    frame.setSize(width,height)
    for(const chain of [down,up])chain.forEach((target,i)=>target.setSize(Math.max(1,width>>i+1),Math.max(1,height>>i+1)))
    rays.resize(width,height,level)
  }
  function draw(scene,camera,now){
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    uniforms.rayAmount.value=rays.draw(camera,now)
    let from=frame
    down.forEach((target,i)=>{
      smaller.uniforms.from.value=from.texture
      smaller.uniforms.pixel.value.set(1/from.width,1/from.height)
      smaller.uniforms.first.value=i?0:1
      pass(renderer,smaller,target)
      from=target
    })
    // Glare is soft: a quarter of the size is enough for it.
    for(let i=up.length-1;i>0;i--){
      larger.uniforms.from.value=from.texture
      larger.uniforms.own.value=down[i].texture
      larger.uniforms.pixel.value.set(1/from.width,1/from.height)
      pass(renderer,larger,up[i])
      from=up[i]
    }
    uniforms.unproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    uniforms.eyeAt.value.setFromMatrixPosition(camera.matrixWorld)
    uniforms.exposure.value=settings.light/100
    uniforms.phase.value.set(now.day,now.gold,now.twilight,now.night)
    pass(renderer,last,null)
  }
  return {frame,resize,draw,dispose(){rays.dispose();for(const target of [frame,...down,...up])target.dispose()}}
}
