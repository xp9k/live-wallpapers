import {defaults,choices,shares,assign,hourOfDay} from './settings.js'

let canvas=document.getElementById('scene')
const still=document.getElementById('still'),page=document.documentElement
const query=new URLSearchParams(location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const settings={...defaults}
let shore=null,mode=null,attempt=0,moment=Number.isFinite(Number(query.get('time')))?Math.max(0,Number(query.get('time'))):0
let userPaused=query.get('paused')==='1',hostPaused=false
let handle=0,previous=0,due=0,frames=0
let probe=0,samples=[],mark=null,slow=false,scaled=0,risen=false,patience=30000
// Lively sends its settings after the start: the page remembers which version it asked for last.
const memory={
  get mode(){try{return localStorage.getItem('beach.mode')}catch{return null}},
  set mode(value){try{localStorage.setItem('beach.mode',value)}catch{}}
}
assign(settings,{mode:memory.mode})
assign(settings,Object.fromEntries(query))
if(query.has('hour')&&!query.has('timeMode'))settings.timeMode='manual'

const time=()=>shore?.time??moment
const hour=()=>hourOfDay(settings,time())
// The 2.5D picture is light by itself: the load is limited in the 3D version only.
const share=()=>settings.mode==='3d'?shares[settings.load]:undefined
const rate=()=>settings.quality==='eco'||share()<.5?Math.min(30,settings.fps):settings.fps
const running=()=>!!shore&&!userPaused&&!hostPaused&&!document.hidden&&!reduced.matches

// The still picture was taken before the sunset: it gets the brightness of the hour.
function dim(){
  const day=Math.max(0,Math.min(1,(6.6-Math.abs(hour()-12))/1.5))
  still.style.setProperty('--light',(.24+.76*day)*settings.light)
}
// Shows how much of the scene is ready, 0..1, and lets the page breathe.
const loader=document.getElementById('loader')
function progress(done){
  loader.style.setProperty('--done',done)
  return new Promise(next=>setTimeout(next))
}
// The three-dimensional shore and the 2.5D picture are files of their own: only the chosen one is loaded.
const versions={'3d':'scene.js','2.5d':'picture.js'},loaded={}
function load(name){
  return loaded[name]??=new Promise((done,failed)=>{
    const script=document.createElement('script')
    script.src=versions[name]
    script.onload=()=>done(globalThis.beachVersions[name])
    script.onerror=()=>{delete loaded[name];script.remove();failed(new Error(versions[name]+' is missing'))}
    document.head.append(script)
  })
}
// The scene is built out of sight behind a blur of the still picture. Where WebGL 2 is missing
// or something fails, the picture stays and becomes sharp. Two builds must not share a canvas:
// a new one begins when the one before has given up.
let building=Promise.resolve()
async function start(){
  const own=++attempt,before=building
  let over
  building=new Promise(done=>{over=done})
  mode=settings.mode
  dim()
  page.classList.add('loading')
  try{
    const build=await load(mode)
    await before
    if(own!==attempt)return
    const {weather}=settings,works=build(canvas,settings,{hour,moment,progress:done=>own===attempt&&progress(done)})
    let piece
    while(!(piece=await works.next()).done){
      // The context can be lost, or the page closed, while the scene is being built.
      if(own!==attempt){await works.return();return}
    }
    const scene=piece.value
    if(own!==attempt){scene?.dispose();return}
    if(!scene)return page.classList.remove('loading')
    // The window may have changed meanwhile.
    scene.scale=1
    scene.resize(innerWidth,innerHeight)
    // Lively sends the saved weather a little late: it is no change that one should see.
    if(settings.weather!==weather)scene.settle()
    scene.draw(hourOfDay(settings,scene.time))
    shore=scene
    page.classList.replace('loading','ready')
    schedule()
  }catch(error){if(own===attempt)fail(error)}
  finally{over()}
}
function close(){
  attempt++
  dim()
  cancelAnimationFrame(handle)
  page.classList.remove('ready','loading')
  shore?.dispose()
  shore=null
}
// Everything on the video card is given back at once, also from a half-built scene.
function release(){
  close()
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
}
// The other version starts at the same moment on a canvas of its own.
function change(){
  moment=time()
  release()
  const next=canvas.cloneNode(false)
  canvas.replaceWith(next)
  canvas=next
  building=Promise.resolve()
  for(const off of watched)off()
  watched=watch()
  start()
}
function fail(error){
  console.error('Wallpaper:',error)
  release()
}
function guard(work){
  if(shore)try{work()}catch(error){fail(error)}
}
function paint(){
  shore.draw(hour())
  frames++
}
function fit(){
  shore.resize(innerWidth,innerHeight)
  paint()
}
// The time between two pictures of the display: no higher rate can reach the eye. Single pictures
// come some milliseconds early or late, so it is the lower quarter of thirty in a row that counts.
let beat=1000,heard=0,gaps=[]
function hear(now){
  if(heard&&now>heard)gaps.push(now-heard)
  heard=now
  if(gaps.length<30)return
  beat=Math.min(beat,gaps.sort((a,b)=>a-b)[7])
  gaps=[]
}
const visible=()=>Math.min(rate(),1000/beat)
function tick(now){
  handle=requestAnimationFrame(tick)
  hear(now)
  // A quarter of a 60 Hz interval absorbs the jitter of the display clock.
  if(now<due-4)return
  due+=1000/rate()
  if(due<now)due=now+1000/rate()
  guard(()=>{
    const measured=now>=probe&&(samples.length>0||doubtful(now))
    if(measured)finish()
    const started=performance.now()
    if(previous)shore.step(Math.min(.1,(now-previous)/1000))
    previous=now
    const moved=performance.now()
    paint()
    // A limit is about the video card alone, without the motion that the processor works out.
    if(measured){finish();judge(performance.now()-(share()?moved:started),now)}
  })
}
// Waits until the video card has drawn everything.
const pixel=new Uint8Array(4)
function finish(){
  const {gl}=shore
  // A buffer left by a part of the scene would take the pixel without waiting.
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
}
// The resolution follows the frames that really reach the screen. Every two seconds they are
// counted; only when some are missing, or a lowered resolution could return, a few are timed.
function doubtful(now){
  if(share())return true
  const real=mark?(frames-mark.frames)*1000/(now-mark.now):visible()
  slow=real<visible()*.93
  mark={now,frames}
  probe=now+2000
  return slow||shore.scale<1&&now>scaled+patience
}
// It drops when the computer is too slow for the chosen rate, not when something else holds the
// frames back. If a return was too early, the next one waits twice as long.
function judge(cost,now){
  probe=now+60
  if(samples.push(cost)<7)return
  const load=samples.sort((a,b)=>a-b)[3]*visible()/1000
  if(share())return limit(load,now)
  let scale=shore.scale
  if(slow&&load>.85){
    scale=Math.max(.5,scale*.85)
    if(now<scaled+60000&&risen)patience=Math.min(patience*2,1800000)
  }else if(!slow&&load<.88&&scale<1)scale=Math.min(1,scale/.85)
  samples=[]
  mark=null
  probe=now+2000
  if(scale===shore.scale)return
  risen=scale>shore.scale
  shore.scale=scale
  scaled=now
  fit()
}
// Keeps to the load that the user has chosen. The time of a picture grows with its pixels, so a step
// or two are enough. Then a look once a minute will do, and small changes are left alone. Below
// 720 lines the picture would fall apart: there the load may stay higher.
function limit(load,now){
  const part=share(),lines=Math.min(canvas.width,canvas.height)/shore.scale
  const scale=Math.min(1,Math.max(720/lines,shore.scale*Math.sqrt(part/load)))
  const fits=load<part*1.15&&(load>part*.7||shore.scale===1)
  samples=[]
  mark=null
  probe=now+60000
  if(fits||Math.abs(scale/shore.scale-1)<.04)return
  shore.scale=scale
  scaled=now
  probe=now+2500
  fit()
}
function schedule(){
  cancelAnimationFrame(handle)
  previous=due=0
  samples=[]
  mark=null
  probe=performance.now()+2000
  if(running())handle=requestAnimationFrame(tick)
  else if(shore)guard(paint)
  else dim()
}
function pause(value){userPaused=!!value;schedule()}
// What decides how a picture is drawn, not what it shows.
const drawing=()=>['quality','load','resolution','edges','water'].map(name=>settings[name]).join()
function configure(values){
  if(!mode)return
  const before=drawing()
  const {weather}=settings
  assign(settings,values??{})
  if(settings.mode!==mode)return change()
  if(shore&&drawing()!==before){shore.scale=1;guard(fit)}
  // A standing picture cannot pass from one weather into another.
  if(shore&&settings.weather!==weather&&!running())guard(()=>shore.settle())
  schedule()
}
function fullscreen(){
  // The host of the wallpaper may forbid it.
  (document.fullscreenElement?document.exitFullscreen():page.requestFullscreen()).catch(()=>{})
}
const undo=new Set()
function on(target,type,run){
  const off=()=>{target.removeEventListener(type,run);undo.delete(off)}
  target.addEventListener(type,run)
  undo.add(off)
  return off
}
function destroy(){
  mode=null
  clearInterval(clock)
  for(const off of undo)off()
  release()
}
// Used by the Plasma package and the checks.
window.beachWallpaper=Object.freeze({pause,configure,fullscreen,destroy,
  seek(seconds){if(Number.isFinite(seconds))guard(()=>{shore.seek(Math.max(0,seconds));paint()})},
  getStats:()=>({ready:!!shore,paused:!running(),time:time(),frames,
    resolution:[canvas.width,canvas.height],scale:shore?.scale??1,hour:hour(),settings:{...settings}})})
// Lively sliders use whole percentages, hours and minutes; its lists send the index of an item.
// Menus before 2.2 had one "hour" in minutes.
window.livelyPropertyListener=(name,value)=>{
  if(name==='paused')return pause(value===true)
  if(name==='hours'||name==='minutes'){
    const now=Math.round(settings.hour*60),minute=now%60
    if(Number.isInteger(value))configure({hour:(name==='hours'?value*60+minute:now-minute+value)/60})
    return
  }
  if(Object.prototype.hasOwnProperty.call(choices,name)){
    if(!Number.isInteger(value)||choices[name][value]===undefined)return
    if(name==='mode')memory.mode=choices.mode[value]
    configure({[name]:choices[name][value]})
  }else if(typeof value==='number'&&Number.isFinite(value))
    configure({[name]:value/(name==='hour'?60:['wind','waves','light'].includes(name)?100:1)})
}
function setPaused(value){hostPaused=!!value;schedule()}
window.livelyWallpaperPlaybackChanged=data=>setPaused(JSON.parse(data).IsPaused)
window.wallpaperPropertyListener={setPaused}
on(document,'visibilitychange',schedule)
on(window,'resize',()=>guard(fit))
on(reduced,'change',schedule)
on(window,'keydown',event=>{
  if(event.repeat||event.ctrlKey||event.metaKey||event.altKey)return
  if(event.code==='Space'){event.preventDefault();pause(!userPaused)}
  if(event.code==='KeyF'){event.preventDefault();fullscreen()}
})
function watch(){
  return [
    on(canvas,'dblclick',fullscreen),
    // A new driver, sleep or a crash of the video card takes everything on the card away.
    // The scene is built again at the same moment.
    on(canvas,'webglcontextlost',event=>{
      event.preventDefault()
      moment=time()
      close()
    }),
    on(canvas,'webglcontextrestored',start)
  ]
}
let watched=watch()
// A paused picture still follows the clock once a minute.
const clock=setInterval(()=>{if(settings.timeMode==='auto'&&!running()&&!document.hidden)shore?guard(paint):dim()},60000)
// The display is heard before the scene keeps the video card busy.
let early=31
requestAnimationFrame(function listen(now){
  hear(now)
  if(--early)requestAnimationFrame(listen)
})
start()
