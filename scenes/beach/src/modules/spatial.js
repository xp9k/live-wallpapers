import {createScene} from './scene.js'

// Prepares the three-dimensional shore in pieces with a breath after each, so that the page keeps
// answering. Returns the scene, or null where the video card cannot draw it.
async function* build(canvas,settings,{hour,moment,progress}){
  const shore=await createScene(canvas,settings,undefined,done=>progress(done*.55))
  if(!shore)return null
  let whole=false,lose
  const lost=new Promise(done=>canvas.addEventListener('webglcontextlost',lose=done,{once:true}))
  try{
    const {renderer,world:{scene,camera,film}}=shore
    shore.resize(innerWidth,innerHeight)
    yield progress(.6)
    // The driver compiles the shaders beside the page where it can.
    renderer.setRenderTarget(film.frame)
    // A lost video card would never finish.
    yield Promise.race([renderer.compileAsync(scene,camera),lost])
    yield progress(.75)
    shore.seek(moment)
    yield progress(.9)
    shore.draw(hour())
    yield progress(1)
    whole=true
    return shore
  }finally{
    canvas.removeEventListener('webglcontextlost',lose)
    if(!whole)shore.dispose()
  }
}
globalThis.beachVersions={...globalThis.beachVersions,'3d':build}
