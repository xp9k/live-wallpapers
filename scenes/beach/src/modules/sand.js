import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,pass} from './shared.js'
import {sandField} from './sand-field.js'
import {lamp} from './light.js'
import {shells} from './shells.js'
import vertex from '../shaders/sand.vert'
import fragment from '../shaders/sand.frag'
import screen from '../shaders/screen.vert'
import grainShader from '../shaders/sand.grain.frag'
import unpack from '../shaders/sand.unpack.frag'
import reliefShader from '../shaders/sand.relief.frag'
import shadeShader from '../shaders/sand.shade.frag'
import picture from '../assets/sand/relief.webp'

// columns and rows of the ground, the mip of the relief that fits them, size of the picture of shadows.
const fine={eco:{mesh:[300,190],lod:2.6,shade:[960,376]},high:{mesh:[500,280],lod:1.8,shade:[1280,500]},ultra:{mesh:[600,330],lod:1.2,shade:[1920,750]}}

export async function sand(world){
  const {renderer}=world,plain={vertexShader:screen,depthTest:false,depthWrite:false}
  const once=(shader,uniforms,target)=>{
    const own=new T.ShaderMaterial({...plain,fragmentShader:shader,uniforms})
    pass(renderer,own,target)
    own.dispose()
    return target
  }
  const packed=await world.texture(picture,{color:false,repeat:false})
  Object.assign(packed,{flipY:false,generateMipmaps:false,minFilter:T.LinearFilter,anisotropy:1})
  const {width}=packed.image,height=packed.image.height/2,depthBuffer=false
  const smooth={generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:8,depthBuffer}
  const high=once(unpack,{packed:{value:packed}},new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer}))
  const relief=once(reliefShader,{high:{value:high.texture},cell:{value:new T.Vector2(1/width,1/height)}},
    new T.WebGLRenderTarget(width,height,{...smooth,type:T.HalfFloatType}))
  const grain=once(grainShader,{size:{value:1024}},new T.WebGLRenderTarget(1024,1024,{...smooth,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping}))
  packed.dispose()
  high.dispose()
  sandField.uniforms.sandMap.value=relief.texture
  sandField.uniforms.sandGrain.value=grain.texture

  const shade=new T.WebGLRenderTarget(1,1,{depthBuffer}),shading=material({vertex:screen,fragment:shadeShader,depthTest:false,depthWrite:false})
  const uniforms={sandShade:{value:shade.texture},sandReach:{value:new T.Vector2(4.3,15)},sandLod:{value:1}}
  const beach=new T.Mesh(new T.PlaneGeometry(2,1),material({vertex,fragment,uniforms})),object=new T.Group()
  beach.frustumCulled=false
  beach.renderOrder=2
  object.add(beach,shells(uniforms))
  const shone=new T.Vector3(),toLamp=lamp.uniforms.toLamp.value
  let trunk
  return {object,
    refine({name}){
      const {mesh,lod,shade:size}=fine[name]
      beach.geometry.dispose()
      beach.geometry=new T.PlaneGeometry(2,1,...mesh).translate(0,.5,0)
      uniforms.sandLod.value=lod
      shade.setSize(...size)
      trunk=undefined
    },
    draw(){
      // The shadows of the crests are drawn again when the lamp has moved by a tenth of its disc.
      if(trunk===world.trunkX()&&shone.distanceToSquared(toLamp)<6e-7)return
      trunk=world.trunkX()
      shone.copy(toLamp)
      pass(renderer,shading,shade)
    },
    dispose(){for(const one of [relief,grain,shade])one.dispose()}}
}
