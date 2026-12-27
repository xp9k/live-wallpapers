import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial,pass} from './shared.js'
import {surface} from './terrain.js'
import {life} from './ground-life.js'
import {random} from './noise.js'
import {simple} from './detail.js'
import ripplesPicture from '../assets/textures/ground-ripples.webp'
import rockPicture from '../assets/textures/ground-rock.webp'
import vertex from '../shaders/ground.vert'
import fragment from '../shaders/ground.frag'
import castVertex from '../shaders/ground.cast.vert'
import screen from '../shaders/screen.vert'
import grainShader from '../shaders/ground.grain.frag'
import slopeShader from '../shaders/ground.slope.frag'

// The sand of the channel and the old rock of the banks.
export async function ground(world){
  const {renderer,shadow,settings}=world,{position,shade,stone,index,cast}=surface(),count=stone.length
  const geometry=new T.BufferGeometry(),looks=new Uint8Array(count*4)
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setIndex(new T.BufferAttribute(index,1))
  geometry.computeVertexNormals()
  // Half the size is enough for them.
  geometry.setAttribute('normal',new T.BufferAttribute(Int16Array.from({length:count*4},(_,k)=>k%4===3?0:geometry.attributes.normal.array[(k>>2)*3+k%4]*32767),4,true))
  for(let k=0;k<count;k++){looks[k*4]=shade[k]*255;looks[k*4+1]=stone[k]*255}
  geometry.setAttribute('looks',new T.BufferAttribute(looks,4,true))

  // Slopes come from the heights here: compressed pictures keep one number per point best.
  const once=(fragmentShader,width,height,uniforms={},defines={},plain)=>{
    const target=new T.WebGLRenderTarget(width,height,plain?{depthBuffer:false,type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter}
      :{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:Math.min(4,renderer.capabilities.getMaxAnisotropy())})
    const own=new T.ShaderMaterial({vertexShader:screen,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false})
    pass(renderer,own,target)
    own.dispose()
    return target
  }
  const slopes=(map,width,height,parts,steep,defines)=>once(slopeShader,width,height,{from:{value:map},parts:{value:parts},steep:{value:steep}},defines)
  const pictures=await Promise.all([ripplesPicture,rockPicture].map(url=>world.texture(url,{color:false,repeat:false}))),sand=once(grainShader,1024,1024,{nine:{value:9}},{},true)
  for(const map of pictures)Object.assign(map,{flipY:false,generateMipmaps:false,minFilter:T.LinearFilter,anisotropy:1})
  const maps=[slopes(pictures[0],768,1024,1,3),slopes(pictures[1],1024,1024,2,3),slopes(sand.texture,1024,1024,1,.256,{GRAIN:1})]
  for(const one of [...pictures,sand])one.dispose()

  // Slow noise in space: which crust grows where.
  const rand=random(33),noiseMap=new T.Data3DTexture(Uint8Array.from({length:32**3*4},()=>rand()*256),32,32,32)
  noiseMap.wrapS=noiseMap.wrapT=noiseMap.wrapR=T.RepeatWrapping
  noiseMap.minFilter=noiseMap.magFilter=T.LinearFilter
  noiseMap.needsUpdate=true
  const uniforms={noiseMap:{value:noiseMap},rippleMap:{value:maps[0].texture},stoneMap:{value:maps[1].texture},grainMap:{value:maps[2].texture}}
  const both=[{},{EASY:1}].map(defines=>material({vertex,fragment,uniforms,defines})),bottom=new T.Mesh(geometry,both[0]),object=new T.Group()
  bottom.frustumCulled=false
  // Its shadow is drawn from a coarser net, which only the lamp sees.
  const low=new T.BufferGeometry()
  low.setAttribute('position',new T.BufferAttribute(cast.position,3))
  low.setIndex(new T.BufferAttribute(cast.index,1))
  const caster=new T.Mesh(low)
  caster.frustumCulled=false
  caster.layers.set(1)
  shadow.cast(caster,castMaterial({vertex:castVertex}))
  const animals=life(world,uniforms.stoneMap)
  // After the corals: what they hide costs nothing.
  bottom.renderOrder=3
  object.add(bottom,caster,animals.object)
  return {object,
    refine({name}){
      const easy=name==='low'||simple(settings,'corals')
      bottom.material=both[easy?1:0]
      animals.refine(easy)
    },
    dispose(){animals.dispose();for(const one of [...maps,noiseMap,geometry,low,...both])one.dispose()}}
}
