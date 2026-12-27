// Entry for screenshots and measurements only: the reef with a free camera. shot.cjs hands over the parts.
import * as T from '../../../build/libs/three/three.module.min.js'
import {createScene} from '../src/modules/scene.js'
import {settings,assign} from '../src/modules/settings.js'
import {heavens} from '../src/modules/heavens.js'
export function studio(parts){
  let hour=12
  const api={T,settings,heavens,async open(options,level){
    assign({timeMode:'manual',parallax:false,...options})
    api.reef=await createScene(document.getElementById('scene'),settings,parts)
    if(!api.reef)throw new Error('WebGL 2 is missing')
    api.reef.level=level
    api.reef.resize(innerWidth,innerHeight)
  },
  look(eye,at,fov=40){
    const {camera}=api.reef.world
    camera.fov=fov;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    api.free=()=>{camera.position.set(...eye);camera.lookAt(...at);camera.updateMatrixWorld()}
    const {scene}=api.reef.world,before=scene.onBeforeRender
    // The scene places its own eye in every picture: the free one takes over just before the drawing.
    const draw=api.reef.world.film.draw
    api.reef.world.film.draw=(s,c,n)=>{api.free();draw(s,c,n)}
  },
  paint(at,time){hour=at;api.reef.seek(time);api.reef.draw(at)},
  // Median time of a frame in ms, waiting for the video card. Only the drawing, or with the motion.
  cost(n=30){
    const {gl}=api.reef,p=new Uint8Array(4),t=[],m=[]
    const wait=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)}
    for(let i=0;i<n;i++){wait();const a=performance.now();api.reef.step(1/30);const b=performance.now();api.reef.draw(hour);wait();t.push(performance.now()-b);m.push(b-a)}
    const middle=list=>+list.sort((a,b)=>a-b)[n>>1].toFixed(2)
    return {draw:middle(t),step:middle(m)}
  }}
  window.studio=api
}
