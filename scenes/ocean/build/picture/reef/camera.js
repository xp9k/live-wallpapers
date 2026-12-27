import * as T from '../../../../../build/libs/three/three.module.min.js'
import {lens,drift,turn} from '../../../src/modules/picture-lens.js'
export function observer(settings){
  const camera=new T.PerspectiveCamera(52,1,.1,40),{eye,update,dispose}=drift(settings)
  function resize(){
    const {width,height,shift}=lens()
    camera.fov=360/Math.PI*Math.atan(height/2)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9]=shift
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  return {camera,resize,dispose,update(t,dt){
    update(t,dt)
    camera.position.set(eye.x,eye.y,0)
    camera.rotation.y=eye.x*turn
    camera.rotation.x=-eye.y*turn
  }}
}
