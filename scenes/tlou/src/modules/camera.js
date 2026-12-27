import * as T from '../../../../build/libs/three/three.module.min.js'
import {view} from './layout.js'

// The lens of the original picture. Other screen shapes show a part of it, like "cover".
export function observer(){
  const camera=new T.PerspectiveCamera(50,16/9,.2,60)
  camera.position.set(...view.eye)
  camera.rotation.y=-view.yaw
  function resize(width,height){
    const aspect=width/height,full=view.width/view.height
    const w=Math.min(1,aspect/full),h=Math.min(1,full/aspect)
    const left=(1-w)*view.focus,top=(1-h)*.5
    const near=camera.near/view.focal
    const x=(left*view.width-view.width/2)*near, y=(view.horizon-top*view.height)*near
    camera.projectionMatrix.makePerspective(x,x+w*view.width*near,y,y-h*view.height*near,camera.near,camera.far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  return {camera,resize}
}
