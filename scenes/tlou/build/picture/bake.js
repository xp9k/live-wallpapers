// Runs in a page of bake.cjs: what the 2.5D picture takes from the three-dimensional room.
import {createScene,parts} from '../../src/modules/scene.js'
import {settings} from '../../src/modules/settings.js'
import * as T from '../../../../build/libs/three/three.module.min.js'

const width=3840,height=2160,hour=13
const still={...settings,timeMode:'manual',hour,quality:'ultra',wind:0,dust:0,fireflies:0}
const canvas=()=>document.body.appendChild(Object.assign(document.createElement('canvas'),{width,height}))
const without=(...names)=>Object.keys(parts).filter(name=>!['dust','fireflies',...names].includes(name))
async function build(names,own=still){
  const room=await createScene(canvas(),own,names)
  room.resize(width,height)
  return room
}
// The room as it is behind the curtains.
export async function plate(){
  const room=await build(without('curtains'))
  room.seek(19)
  room.draw(hour)
  return room.renderer.domElement.toDataURL('image/png')
}
// Light of the cloth alone, on black and on white: linear half floats before the development.
export async function cloth(){
  const room=await build(without()),{renderer,world:{scene,camera}}=room
  room.seek(12)
  room.draw(hour)
  for(const object of scene.children)if(object.name&&object.name!=='curtains')object.visible=false
  const target=new T.WebGLRenderTarget(width,height,{type:T.FloatType,samples:4})
  const shots=[]
  for(const back of [0x000000,0xffffff]){
    renderer.setClearColor(back,1)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    const data=new Float32Array(width*height*4)
    renderer.readRenderTargetPixels(target,0,0,width,height,data)
    shots.push(data)
  }
  // What stands in front of the garden: on black and on white without it.
  for(const object of scene.children)if(object.name)object.visible=!['curtains','outside'].includes(object.name)
  for(const back of [0x000000,0xffffff]){
    renderer.setClearColor(back,1)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    const data=new Float32Array(width*height*4)
    renderer.readRenderTargetPixels(target,0,0,width,height,data)
    shots.push(data)
  }
  globalThis.shots=shots.map(data=>new Uint8Array(data.buffer))
  return knots(room).map(net=>({columns:net.width,rows:net.height/2}))
}
// The simulated nets of both curtains: left, right.
function knots(room){
  room.world.camera.updateMatrixWorld()
  return room.world.scene.getObjectByName('curtains').children.filter(mesh=>mesh.renderOrder===2).map(mesh=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:''}
    mesh.material.onBeforeCompile(shader)
    return shader.uniforms.knots.value.image
  }).sort((a,b)=>a.data[0]-b.data[0])
}
// Places on the picture in pixels with the depth and the light of every knot: x,y,z,light.
function look(room){
  room.draw(hour)
  const {camera}=room.world,at=new T.Vector3()
  return knots(room).map(({data})=>{
    const half=data.length/2,out=new Float32Array(half)
    for(let k=0;k<half;k+=4){
      at.set(data[k],data[k+1],data[k+2]).project(camera)
      out.set([(at.x+1)/2*width,(1-at.y)/2*height,data[k+2],.5*data[half+k]+.5*data[half+k+1]+.4*data[half+k+2]+.6*data[half+k+3]],k)
    }
    return out
  })
}
// The resting cloth, then its motion in the usual wind.
export async function motion(seconds,rate){
  const own={...still,quality:'eco'},room=await createScene(canvas(),own,['curtains'])
  room.resize(192,108)
  room.seek(12)
  const nets=look(room).map(rest=>[rest])
  own.wind=1
  // The first breath is not recorded.
  for(let i=0;i<8*60;i++)room.step(1/60)
  for(let f=0;f<seconds*rate;f++){
    look(room).forEach((net,n)=>nets[n].push(net))
    for(let i=0;i<60/rate;i++)room.step(1/60)
  }
  return nets.map(frames=>{
    const all=new Float32Array(frames.length*frames[0].length)
    frames.forEach((frame,f)=>all.set(frame,f*frame.length))
    return new Uint8Array(all.buffer)
  })
}
export function piece(bytes,from,size){
  let text=''
  for(const part=bytes.subarray(from,from+size),n={i:0};n.i<part.length;n.i+=32768)text+=String.fromCharCode(...part.subarray(n.i,n.i+32768))
  return btoa(text)
}
