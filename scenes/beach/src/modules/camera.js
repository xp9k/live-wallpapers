import * as T from '../../../../build/libs/three/three.module.min.js'
import {view,crop,shore,palmX} from './layout.js'

// The lens of the reference photo. Other screen shapes show a part of it, like "cover".
export function observer(){
  const camera=new T.PerspectiveCamera(50,16/9,1,30000),frame=crop(16,9)
  camera.position.set(...view.eye)
  function resize(width,height){
    Object.assign(frame,crop(width,height))
    const near=camera.near/view.focal
    const x=(frame.left-.5)*view.width*near,y=(view.horizon-frame.top*view.height)*near
    camera.projectionMatrix.makePerspective(x,x+frame.width*view.width*near,y,y-frame.height*view.height*near,camera.near,camera.far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    shore.uniforms.trunkX.value=palmX(frame)
  }
  return {camera,frame,resize}
}
