import {timeOfDay} from './time.js'
import {settings,qualities,assign,fromQuery} from './settings.js'

let canvas=document.querySelector('canvas'),context
let scene=null,mode=null,attempt=0,paused=false,frames=0,time=0,t=0
// Auto quality: chosen level, highest one worth trying, next frame to measure.
let auto=0,ceiling=0,probe=0,samples=[],previous=0,handle=0,level
const query=new URLSearchParams(location.search)
// The host sends its settings after the start: the page remembers which version it asked for last.
const memory={
  get mode(){try{return localStorage.getItem('mode')}catch{return null}},
  set mode(value){try{localStorage.setItem('mode',value)}catch{}}
}
assign({mode:memory.mode})
fromQuery(query)

// What decides how a picture is drawn, not what it shows.
const drawing=()=>['quality','fps','resolution','edges','water'].map(name=>settings[name]).join()
function configure(values){
  const before=drawing()
  assign(values)
  if(settings.mode!==mode){
    memory.mode=settings.mode
    return change()
  }
  if(drawing()!==before)resize()
}
function pause(value){paused=!!value;playback()}

window.livelyPropertyListener=(name,value)=>configure({[name]:value})
window.livelyWallpaperPlaybackChanged=data=>pause(JSON.parse(data).IsPaused)
window.wallpaperPropertyListener={
  applyUserProperties(props){configure(Object.fromEntries(Object.entries(props).map(([key,item])=>[key,item.value])))},
  setPaused:pause
}
// Used by the Plasma package and the checks.
window.oceanParadise={
  configure,pause,
  stats:()=>({ready:!!scene,paused,frames,time,level:qualities[level+1],...settings})
}

// The three-dimensional reef and the 2.5D picture are files of their own: only the chosen one is loaded.
const versions={'3d':'scene.js','2.5d':'picture.js'},loaded={}
function load(name){
  return loaded[name]??=new Promise((done,failed)=>{
    const script=document.createElement('script')
    script.src=versions[name]
    script.onload=()=>done(globalThis.oceanVersions[name])
    script.onerror=()=>{delete loaded[name];script.remove();failed(new Error(versions[name]+' is missing'))}
    document.head.append(script)
  })
}
async function start(){
  const own=++attempt
  mode=settings.mode
  // The canvas only receives the finished picture: no depth and no antialiasing of its own.
  context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:mode==='2.5d',stencil:false,powerPreference:'low-power'})
  if(!context)return fail()
  try{
    const build=await load(mode)
    if(own!==attempt)return
    const next=await build(canvas,settings,context)
    // The version may have changed or the video card may have gone while it was being built.
    if(own!==attempt)return next.dispose()
    scene=next
    document.body.classList.remove('fallback')
    resize()
    playback()
  }catch(error){
    if(own!==attempt)return
    console.error('Wallpaper:',error)
    fail()
  }
}
function fail(){
  close()
  document.body.classList.add('fallback')
}
function close(){
  attempt++
  cancelAnimationFrame(handle)
  scene?.dispose()
  scene=null
}
// The other version starts at the same moment on a canvas of its own.
function change(){
  close()
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  const next=canvas.cloneNode(false)
  canvas.replaceWith(next)
  canvas=next
  watch()
  start()
}
// Sleep or a new driver takes everything on the video card away. The scene is built again.
function watch(){
  const own=canvas
  own.addEventListener('webglcontextlost',event=>{
    if(own!==canvas)return
    event.preventDefault()
    close()
  })
  own.addEventListener('webglcontextrestored',()=>{if(own===canvas)change()})
}

function refine(){
  level=settings.quality==='auto'?auto:qualities.indexOf(settings.quality)-1
  scene.refine(level)
  samples=[]; probe=frames+20
}
function resize(){
  if(!scene)return
  ceiling=scene.levels-1
  refine()
}
// Auto quality keeps the time of one frame within a share of the frame interval, so that
// the GPU stays mostly idle. The frame rate alone would only tell when it is overloaded.
// The finest level has to fit without the lighter settings too: what they save stays saved.
const pixel=new Uint8Array(4)
const finish=()=>context.readPixels(0,0,1,1,context.RGBA,context.UNSIGNED_BYTE,pixel)
function judge(cost){
  probe=frames+3
  if(samples.push(cost)<7)return
  const typical=samples.sort((a,b)=>a-b)[3],budget=.3*1000/settings.fps
  const room=auto+2<scene.levels?typical:typical/(scene.share??1)
  samples=[]
  probe=frames+settings.fps*60
  if(typical>budget*1.2&&auto>0){ceiling=--auto;refine()}
  // The next level takes up to 2.3 times longer.
  else if(room*2.3<budget&&auto<ceiling){auto++;refine()}
}
function tick(now){
  handle=requestAnimationFrame(tick)
  // A quarter of a 60 Hz interval absorbs the jitter of the display clock.
  if(previous&&now-previous<1000/settings.fps-4)return
  const dt=previous?Math.min(.1,(now-previous)*.001):0
  previous=now
  t+=dt
  time=timeOfDay(settings)
  scene.step(t,dt)
  const measured=settings.quality==='auto'&&frames>=probe
  if(measured)finish()
  const start=performance.now()
  scene.draw(time)
  if(measured){finish();judge(performance.now()-start)}
  frames++
}
function playback(){
  cancelAnimationFrame(handle)
  previous=0
  if(scene&&!paused&&!document.hidden)handle=requestAnimationFrame(tick)
}
addEventListener('resize',resize)
document.addEventListener('visibilitychange',playback)
watch()
start()
