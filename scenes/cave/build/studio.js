// Entry for screenshots and measurements only: the same scene with a free camera.
import * as T from '../../../build/libs/three/three.module.min.js'
import {createScene,parts} from '../src/modules/scene.js'
import {vault} from './bake/vault.js'
import {settings,assign} from '../src/modules/settings.js'
window.studio={T,settings,async open(options,names){
  if(names?.includes('vault'))parts.vault=vault
  settings.timeMode='manual'
  assign(options)
  const canvas=document.getElementById('scene')
  const room=await createScene(canvas,settings,names?.length?names:undefined)
  if(!room)throw new Error('WebGL 2 is missing')
  room.renderer.debug.onShaderError=(gl,program,...shaders)=>{throw new Error([gl.getProgramInfoLog(program),...shaders.map(s=>gl.getShaderInfoLog(s))].join('\n'))}
  room.resize(innerWidth,innerHeight)
  studio.room=room
},
look(eye,at,fov=40){
  const {camera}=studio.room.world
  camera.position.set(...eye);camera.lookAt(...at)
  camera.fov=fov;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
},
paint(hour,time){settings.hour=hour;studio.room.seek(time);const {light}=studio.room.world;studio.room.draw(hour);if(light.settle){light.settle();studio.room.draw(hour)}},
// For build/bake: triangles of the solid things in the world, and plain colours seen from a point.
solids(){
  const {scene}=studio.room.world
  scene.updateMatrixWorld(true)
  studio.list=[]
  for(const part of scene.children)if(part.name&&!['plants','dust','fireflies'].includes(part.name))part.traverse(m=>{if(m.isMesh&&m.visible&&m.castShadow)studio.list.push([part.name,m])})
  return studio.list.length
},
solid(k){
  const [part,m]=studio.list[k],{position}=m.geometry.attributes,index=m.geometry.index,n=index?index.count:position.count,times=m.isInstancedMesh?m.count:1
  const out=new Float32Array(n*3*times),p=new T.Vector3(),one=new T.Matrix4()
  for(let t=0,o=0;t<times;t++)for(let i=0;i<n;i++){
    p.fromBufferAttribute(position,index?index.getX(i):i)
    if(m.isInstancedMesh){m.getMatrixAt(t,one);p.applyMatrix4(one)}
    p.applyMatrix4(m.matrixWorld).toArray(out,o);o+=3
  }
  return {part,data:studio.pack(out)}
},
pack(array){
  const bytes=new Uint8Array(array.buffer);let s=''
  for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768))
  return btoa(s)
},
colours(eye,side,size=160){
  const {renderer,world:{scene,light}}=studio.room
  const camera=new T.PerspectiveCamera(90,1,.05,40)
  camera.position.set(...eye)
  camera.up.set(0,side===2||side===3?0:1,side===2||side===3?1:0)
  camera.lookAt(...[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][side].map((v,i)=>v+eye[i]))
  camera.updateMatrixWorld()
  const target=studio.plain??=new T.WebGLRenderTarget(size,size,{type:T.FloatType})
  for(const part of scene.children)if(['plants','dust','fireflies'].includes(part.name))part.visible=false
  light.lit.bare.value=1
  renderer.setRenderTarget(target)
  renderer.render(scene,camera)
  light.lit.bare.value=0
  const colours=new Float32Array(size*size*4),rays=new Float32Array(size*size*3),d=new T.Vector3()
  renderer.readRenderTargetPixels(target,0,0,size,size,colours)
  for(let i=0;i<size*size;i++){
    d.set(((i%size)+.5)/size*2-1,(Math.floor(i/size)+.5)/size*2-1,-1).transformDirection(camera.matrixWorld).toArray(rays,i*3)
  }
  return {rays:studio.pack(rays),colours:studio.pack(colours)}
},
// Median time of a frame in ms, waiting for the video card.
cost(n=20){
  const gl=studio.room.renderer.getContext(),p=new Uint8Array(4),t=[]
  for(let i=0;i<n;i++){const a=performance.now();studio.room.step(1/60);studio.room.draw(settings.hour);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);t.push(performance.now()-a)}
  return t.sort((a,b)=>a-b)[n>>1]
}}
