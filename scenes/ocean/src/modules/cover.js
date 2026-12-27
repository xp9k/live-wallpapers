import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass,material} from './shared.js'
import {coverField,low,size,cells} from './cover-field.js'
import vertex from '../shaders/screen.vert'
import fragment from '../shaders/cover.frag'

// How much of the open water above a place can see, and from which side most of it comes: a volume
// over the reef, worked out once from the heights of the bottom and of everything that grows on it.
export function covering(renderer,shadow){
  const top=new T.WebGLRenderTarget(768,800,{depthTexture:new T.DepthTexture(768,800,T.FloatType),minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const eye=new T.OrthographicCamera(low[0],low[0]+size[0],-low[2],-low[2]-size[2],0,20)
  eye.up.set(0,0,-1);eye.position.set(0,10,0);eye.lookAt(0,0,0)
  eye.updateProjectionMatrix();eye.updateMatrixWorld();eye.layers.set(1)
  const volume=new T.WebGL3DRenderTarget(...cells,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat})
  volume.texture.wrapR=T.ClampToEdgeWrapping
  const gather=material({vertex,fragment,uniforms:{topMap:{value:top.depthTexture},layer:{value:0},low:{value:new T.Vector3(...low)},size:{value:new T.Vector3(...size)}},depthTest:false,depthWrite:false})
  return {
    // After everything that stands still is in its place.
    draw(){
      coverField.uniforms.coverMap.value=null
      shadow.render(top,eye)
      for(let k=0;k<cells[2];k++){
        gather.uniforms.layer.value=(k+.5)/cells[2]
        pass(renderer,gather,volume,k)
      }
      coverField.uniforms.coverMap.value=volume.texture
    },
    dispose(){top.dispose();volume.dispose();gather.dispose()}
  }
}
