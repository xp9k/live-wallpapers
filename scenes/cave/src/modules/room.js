import {createScene} from './scene.js'
import {settings as own} from './settings.js'

// Waits until the video card has done all its work and tells how long that took, ms. The same card
// draws the desktop: it gets its turn only between two pieces of work, so they have to be short and
// may not queue up.
function rest(gl){
  const begun=performance.now(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  return new Promise(done=>{
    const look=()=>{
      const time=performance.now()-begun
      if(fence&&time<10000&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return setTimeout(look,1)
      gl.deleteSync(fence)
      done(time)
    }
    setTimeout(look)
  })
}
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
    const gl=room.gl=renderer.getContext()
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
    // The driver compiles the shaders beside the page where it can. They are handed over one object
    // at a time.
    light.daytime(hour())
    renderer.setRenderTarget(light.frame)
    const objects=scene.children.filter(object=>object.name),compiled=[]
    for(const object of objects){
      compiled.push(renderer.compileAsync(object,camera,scene))
      yield progress(.72+.08*compiled.length/objects.length)
    }
    yield Promise.all(compiled)
    // One object after another gets its pictures and buffers onto the video card.
    scene.remove(...objects)
    for(const object of objects){
      scene.add(object)
      room.draw(hour(),1)
      await rest(gl)
      yield progress(.8+.1*(objects.indexOf(object)+1)/objects.length)
    }
    // The soft light is gathered completely before anything is shown, in pieces of about 12 ms. Where
    // a single look takes longer than that again and again, fewer have to do.
    let looks=1,slow=0
    while(light.gather(looks)){
      const time=await rest(gl)
      if(looks===1&&time>25&&++slow===4)light.most=64
      looks=Math.max(1,Math.min(6,time<10?looks+1:time>16?looks>>1:looks))
      yield progress(.9+.1*light.ripe)
    }
    whole=true
    return room
  }finally{
    if(!whole)room.dispose()
  }
}
globalThis.caveVersions={...globalThis.caveVersions,'3d':build}
