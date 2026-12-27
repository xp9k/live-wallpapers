import * as T from '../../../../build/libs/three/three.module.min.js'
import {view,crop} from './layout.js'

const moods={none:0,slight:1,strong:3.2}
// The lens looks level and is shifted upwards. The eye follows the cursor a little and drifts like a diver
// who hovers over the sand.
export function observer(settings){
  const camera=new T.PerspectiveCamera(50,16/9,view.near,view.far),frame=crop(16,9)
  const target={x:0,y:0},cursor={x:0,y:0}
  const follow=e=>{target.x=e.clientX/innerWidth-.5;target.y=.5-e.clientY/innerHeight}
  const rest=()=>{target.x=target.y=0}
  addEventListener('pointermove',follow)
  document.addEventListener('pointerleave',rest)
  camera.position.set(...view.eye)
  return {camera,frame,
    resize(width,height){
      Object.assign(frame,crop(width,height))
      const {near,far}=view,x=(frame.left-.5)*view.width*near,y=(view.horizon-frame.top)*view.height*near
      camera.projectionMatrix.makePerspective(x,x+frame.width*view.width*near,y,y-frame.height*view.height*near,near,far)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    },
    step(dt){
      if(!settings.parallax)rest()
      const near=1-Math.exp(-dt*2)
      cursor.x+=(target.x-cursor.x)*near
      cursor.y+=(target.y-cursor.y)*near
    },
    place(t){
      const k=moods[settings.sway]??0,x=.12*cursor.x+k*(.013*Math.sin(.31*t)+.007*Math.sin(.73*t+1)),y=.06*cursor.y+k*(.011*Math.sin(.43*t+.5)+.005*Math.sin(.97*t))
      camera.position.set(view.eye[0]+x,view.eye[1]+y,view.eye[2])
      // It keeps looking at the reef a few metres away.
      camera.rotation.set(-y*.16,x*.17,k*.0016*Math.sin(.37*t+2))
      camera.updateMatrixWorld()
    },
    dispose(){removeEventListener('pointermove',follow);document.removeEventListener('pointerleave',rest)}
  }
}
