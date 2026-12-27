// Entry for screenshots and measurements only: either version of the scene, with a free camera in 3D.
import * as T from '../../../build/libs/three/three.module.min.js'
import {createScene} from '../src/modules/scene.js'
import '../src/modules/picture.js'
import {defaults,assign} from '../src/modules/settings.js'
const settings={...defaults,timeMode:'manual',weather:'sunny'}
window.studio={T,settings,async open(options,names){
  assign(settings,options)
  settings.timeMode='manual'
  const canvas=document.getElementById('scene')
  if(settings.mode==='2.5d'){
    const works=beachVersions['2.5d'](canvas,settings,{hour:()=>settings.hour,moment:0,progress:()=>{}})
    let piece
    while(!(piece=await works.next()).done);
    studio.room=piece.value
  }else studio.room=await createScene(canvas,settings,names?.length?names:undefined)
  if(!studio.room)throw new Error('WebGL 2 is missing')
  studio.room.resize(innerWidth,innerHeight)
},
look(eye,at,fov=40){
  const {camera}=studio.room.world
  camera.position.set(...eye);camera.lookAt(...at)
  camera.fov=fov;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
},
paint(hour,time){settings.hour=hour;studio.room.seek(time);studio.room.draw(hour)},
// Median time of a frame in ms, waiting for the video card.
cost(n=24){
  const {gl}=studio.room,p=new Uint8Array(4),t=[]
  for(let i=0;i<n;i++){const a=performance.now();studio.room.step(1/30);studio.room.draw(settings.hour);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);t.push(performance.now()-a)}
  return t.sort((a,b)=>a-b)[n>>1]
}}
