import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import skinPicture from '../assets/textures/coral-skin.webp'
import widePicture from '../assets/textures/coral-wide.webp'
import vertex from '../shaders/screen.vert'
import fragment from '../shaders/coral.slope.frag'

// Slopes, height and hollows of the coral skins, from heights that lie one below the other in a picture:
// compressed pictures keep one number per point best. skin: cups, cells and warts, repeated. wide: the valleys
// of the brain coral and the spokes under the table coral.
export async function reliefs({renderer,texture}){
  const targets=[]
  for(const [url,layers,repeat,steep] of [[skinPicture,3,true,3.2],[widePicture,2,false,2.6]]){
    const map=await texture(url,{color:false,repeat:false})
    Object.assign(map,{flipY:false,generateMipmaps:false,minFilter:T.LinearFilter,anisotropy:1})
    const size=map.image.width,wrap=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping
    const target=new T.WebGLArrayRenderTarget(size,size,layers,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:wrap,wrapT:wrap,
      anisotropy:Math.min(4,renderer.capabilities.getMaxAnisotropy())})
    const own=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:'precision highp float;\n'+fragment,depthTest:false,depthWrite:false,
      uniforms:{from:{value:map},layer:{value:0},repeat:{value:repeat},steep:{value:steep}}})
    for(let k=0;k<layers;k++){own.uniforms.layer.value=k;pass(renderer,own,target,k)}
    own.dispose();map.dispose()
    targets.push(target)
  }
  return {skin:targets[0].texture,wide:targets[1].texture,dispose(){for(const one of targets)one.dispose()}}
}
