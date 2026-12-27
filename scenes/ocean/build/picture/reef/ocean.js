import * as T from '../../../../../build/libs/three/three.module.min.js'
import lagoon from './lagoon.png'
import zones from './zones.png'
import details from './normal-roughness-ao.png'
import waves from '../../../src/shaders/picture.waves.glsl'
import vert from './shaders/water.vert'
import frag from './shaders/water.frag'
import surfaceVert from '../../../src/shaders/picture.surface.vert'
import surfaceFrag from './shaders/surface.frag'
import light from '../../../src/shaders/picture.sea-light.glsl'
import column from '../../../src/shaders/picture.open-water.glsl'
import {order} from './detail.js'

export async function ocean(scene, uniforms) {
  const loader = new T.TextureLoader()
  await Promise.all(Object.entries({lagoon,zones,details}).map(async ([name,url])=>{
    const texture=await loader.loadAsync(url)
    if(name==='lagoon') texture.colorSpace=T.SRGBColorSpace
    uniforms[name]={value:texture}
  }))
  const material=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:column+frag})
  const mesh=new T.Mesh(undefined,material)
  mesh.frustumCulled=false
  mesh.renderOrder=order.floor
  scene.add(mesh)

  // The underside of the sea has its own moving geometry and depth.
  const surface=new T.Mesh(undefined,
    new T.ShaderMaterial({uniforms, vertexShader:waves+surfaceVert,
      fragmentShader:column+light+surfaceFrag, side:T.DoubleSide}))
  surface.frustumCulled=false
  surface.renderOrder=order.sea
  scene.add(surface)
  return level=>{
    for(const [object,size] of [[mesh,level.floor],[surface,level.sea]]){
      object.geometry.dispose()
      object.geometry=new T.PlaneGeometry(1,1,...size)
    }
  }
}
