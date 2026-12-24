import {createScene} from './scene.js'
import {settings as own} from './settings.js'

// Prepares the three-dimensional cave in pieces with a breath after each, so that the page keeps
// answering. Returns the scene, or null where the video card cannot draw it.
async function* build(canvas,settings,{hour,moment,progress}){
  // This file is a bundle with settings of its own: they tell the hour while the parts are built.
  Object.assign(own,settings)
  const room=await createScene(canvas,settings,undefined,done=>progress(done*.6))
  if(!room)return null
  let whole=false
  try{
    const {renderer,world:{scene,camera,light}}=room
    room.gl=renderer.getContext()
    renderer.debug.onShaderError=(gl,program,...shaders)=>{
      throw new Error([gl.getProgramInfoLog(program),...shaders.map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
    }
    yield progress(.6)
    room.scale=.1
    room.resize(innerWidth,innerHeight)
    yield progress(.62)
    // The last four seconds before the moment are played: cloth and leaves hang naturally.
    const from=Math.max(0,moment-4)
    room.seek(from,0)
    while(room.time<moment-1e-6){
      const until=performance.now()+25
      while(room.time<moment-1e-6&&performance.now()<until)room.step(Math.min(1/60,moment-room.time))
      yield progress(.62+.1*(room.time-from)/(moment-from))
    }
    // The driver compiles the shaders beside the page where it can.
    light.daytime(hour())
    renderer.setRenderTarget(light.frame)
    yield renderer.compileAsync(scene,camera)
    // One object after another gets its pictures and buffers onto the video card.
    const objects=scene.children.filter(object=>object.name)
    scene.remove(...objects)
    for(const object of objects){
      scene.add(object)
      room.draw(hour())
      yield progress(.8+.2*(objects.indexOf(object)+1)/objects.length)
    }
    // The soft light is gathered completely before anything is shown.
    room.scale=1
    room.resize(innerWidth,innerHeight)
    while(light.gather(8))yield progress(1)
    whole=true
    return room
  }finally{
    if(!whole)room.dispose()
  }
}
globalThis.caveVersions={...globalThis.caveVersions,'3d':build}
