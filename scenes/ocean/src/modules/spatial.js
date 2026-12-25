import {createScene} from './scene.js'
import {parts} from './parts.js'

// Prepares the three-dimensional reef in pieces with a breath after each, so that the page keeps
// answering. Returns the scene, or null where the video card cannot draw it.
async function* build(canvas,settings,{hour,moment,progress,level=2}){
  const reef=await createScene(canvas,settings,parts,done=>progress(done*.6))
  if(!reef)return null
  let whole=false,lose
  const lost=new Promise(done=>canvas.addEventListener('webglcontextlost',lose=done,{once:true}))
  try{
    const {renderer,world:{scene,camera,film}}=reef
    reef.level=level
    reef.resize(innerWidth,innerHeight)
    yield progress(.65)
    // The driver compiles the shaders beside the page where it can.
    renderer.setRenderTarget(film.frame)
    // A lost video card would never finish.
    yield Promise.race([renderer.compileAsync(scene,camera),lost])
    yield progress(.8)
    reef.seek(moment)
    yield progress(.9)
    reef.draw(hour())
    yield progress(1)
    whole=true
    return reef
  }finally{
    canvas.removeEventListener('webglcontextlost',lose)
    if(!whole)reef.dispose()
  }
}
globalThis.oceanVersions={...globalThis.oceanVersions,'3d':build}
