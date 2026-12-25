import {settings,qualities,shares,idle,saved,assign,fromQuery,hourOfDay} from './settings.js'

let canvas=document.getElementById('scene')
const still=document.getElementById('still'),page=document.documentElement
const query=new URLSearchParams(location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let reef=null,mode=null,attempt=0,moment=Math.max(0,Number(query.get('moment'))||0),hostPaused=false
let handle=0,previous=0,due=0,frames=0
// auto: the level that quality 'auto' has chosen, ceiling: the highest one worth trying, stale: the
// next picture is drawn in another way.
let auto=1,ceiling=0,stale=false
let probe=0,samples=[],mark=null,slow=false,scaled=0,risen=false,patience=30000
// The host sends its settings after the start: the page remembers which version it asked for last, and
// which level was right for this computer.
const memory={
  get(name){try{return localStorage.getItem(name)}catch{return null}},
  set(name,value){try{localStorage.setItem(name,value)}catch{}}
}
assign({mode:memory.get('mode')})
fromQuery(query)

const time=()=>reef?.time??moment
const hour=()=>hourOfDay(settings,time())
// The 2.5D picture is light by itself: the load is limited in the 3D version only.
const share=()=>settings.mode==='3d'?shares[settings.load]:undefined
const rate=()=>share()<.5?Math.min(30,settings.fps):settings.fps
const running=()=>!!reef&&!settings.paused&&!hostPaused&&!document.hidden&&!reduced.matches
const free=()=>settings.quality==='auto'
const level=()=>free()?auto:qualities.indexOf(settings.quality)-1

// The still picture was taken at noon: it gets the brightness of the hour.
function dim(){
  const day=Math.max(0,Math.min(1,(6.6-Math.abs(hour()-12))/1.5))
  still.style.setProperty('--light',(.2+.8*day)*settings.light/100)
}
// Shows how much of the scene is ready, 0..1, and lets the page breathe.
const loader=document.getElementById('loader')
function progress(done){
  loader.style.setProperty('--done',done)
  return new Promise(next=>setTimeout(next))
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
// The scene is built out of sight behind a blur of the still picture. Where WebGL 2 is missing
// or something fails, the picture stays and becomes sharp. Two builds must not share a canvas:
// a new one begins when the one before has given up.
let building=Promise.resolve()
async function start(){
  const own=++attempt,before=building
  let over
  building=new Promise(done=>{over=done})
  mode=settings.mode
  const last=memory.get('level.'+mode)
  auto=/^[0-3]$/.test(last)?Number(last):1
  dim()
  page.classList.add('loading')
  try{
    const build=await load(mode)
    await before
    if(own!==attempt)return
    const works=build(canvas,settings,{hour,moment,level:level(),progress:done=>own===attempt&&progress(done)})
    let piece
    while(!(piece=await works.next()).done){
      // The context can be lost, or the page closed, while the scene is being built.
      if(own!==attempt){await works.return();return}
    }
    const scene=piece.value
    if(own!==attempt){scene?.dispose();return}
    if(!scene)return page.classList.remove('loading')
    // The window and the settings may have changed meanwhile.
    scene.scale=1
    fit(scene)
    scene.draw(hourOfDay(settings,scene.time))
    ceiling=scene.levels-1
    reef=scene
    page.classList.replace('loading','ready')
    schedule()
  }catch(error){
    // A lost video card is not a failure: the page hears of it and builds the scene again.
    if(own===attempt&&!canvas.getContext('webgl2')?.isContextLost())fail(error)
  }
  finally{over()}
}
function close(){
  attempt++
  dim()
  cancelAnimationFrame(handle)
  page.classList.remove('ready','loading')
  reef?.dispose()
  reef=null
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
  if(reef)try{work()}catch(error){fail(error)}
}
function fit(scene){
  stale=false
  scene.level=level()
  scene.resize(innerWidth,innerHeight)
}
function paint(){
  if(stale)fit(reef)
  reef.draw(hour())
  frames++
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
    // A picture that is drawn in a new way for the first time takes longer than it should.
    const measured=!stale&&now>=probe&&(samples.length>0||doubtful(now))
    if(measured)finish()
    const started=performance.now()
    if(previous)reef.step(Math.min(.1,(now-previous)/1000))
    previous=now
    const moved=performance.now()
    paint()
    // A limit is about the video card alone, without the motion that the processor works out.
    if(measured){finish();judge(performance.now()-(share()||free()?moved:started),now)}
  })
}
// Waits until the video card has drawn everything.
const pixel=new Uint8Array(4)
function finish(){
  const {gl}=reef
  // A buffer left by a part of the scene would take the pixel without waiting.
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
}
// Quality 'auto' and a limited load look at the time of a picture. Otherwise the resolution follows the
// frames that really reach the screen. Every two seconds they are counted; only when some are missing,
// or a lowered resolution could return, a few are timed.
function doubtful(now){
  if(share()||free())return true
  const real=mark?(frames-mark.frames)*1000/(now-mark.now):visible()
  slow=real<visible()*.93
  mark={now,frames}
  probe=now+2000
  return slow||reef.scale<1&&now>scaled+patience
}
function judge(cost,now){
  probe=now+60
  if(samples.push(cost)<7)return
  const load=samples.sort((a,b)=>a-b)[3]*visible()/1000
  samples=[]
  mark=null
  if(free())choose(load,now)
  else if(share())limit(load,share(),now)
  else fall(load,now)
}
// The resolution drops when the computer is too slow for the chosen rate, not when something else holds
// the frames back. If a return was too early, the next one waits twice as long.
function fall(load,now){
  let scale=reef.scale
  if(slow&&load>.85){
    scale=Math.max(.5,scale*.85)
    if(now<scaled+60000&&risen)patience=Math.min(patience*2,1800000)
  }else if(!slow&&load<.88&&scale<1)scale=Math.min(1,scale/.85)
  probe=now+2000
  if(scale!==reef.scale){risen=scale>reef.scale;sharpen(scale,now)}
}
function sharpen(scale,now){
  reef.scale=scale
  scaled=now
  stale=true
}
// Keeps to a share of the time. The time of a picture grows with its pixels, so a step or two are
// enough. Then a look once a minute will do, and small changes are left alone. Below 720 lines the
// picture would fall apart: there the load may stay higher.
function limit(load,part,now){
  const lines=Math.min(canvas.width,canvas.height)/reef.scale
  const scale=Math.min(1,Math.max(720/lines,reef.scale*Math.sqrt(part/load)))
  const fits=load<part*1.15&&(load>part*.7||reef.scale===1)
  probe=now+60000
  if(fits||Math.abs(scale/reef.scale-1)<.04)return
  sharpen(scale,now)
  probe=now+2500
}
// Quality 'auto': the finest level that leaves the video card idle for most of the time. A level that was
// too much is not tried again until something changes. What the lighter settings save stays saved:
// a finer level has to fit without them too. The lowest level also becomes less sharp when it has to.
function choose(load,now){
  const solid=mode==='3d',part=solid?idle[settings.load]:.3,room=load/(solid?saved(settings):1)
  if(load>part*1.2&&auto>0)ceiling=--auto
  // The next level takes up to 2.3 times longer.
  else if(room*2.3<part&&auto<ceiling&&reef.scale===1)auto++
  else return auto?probe=now+60000:limit(load,part,now)
  memory.set('level.'+mode,auto)
  sharpen(1,now)
  probe=now+2500
}
function schedule(){
  cancelAnimationFrame(handle)
  previous=due=0
  samples=[]
  mark=null
  probe=performance.now()+2000
  if(running())handle=requestAnimationFrame(tick)
  else if(reef)guard(paint)
  else dim()
}
// What decides how a picture is drawn, not what it shows.
const drawing=()=>['quality','load','resolution','edges','water','haze','shadows','corals','fps'].map(name=>settings[name]).join()
function renew(){
  if(!reef)return
  reef.scale=1
  ceiling=reef.levels-1
  stale=true
  samples=[]
  mark=null
  probe=performance.now()+2000
}
function configure(values){
  if(!mode)return
  const before=drawing(),moving=running()
  assign(values)
  if(settings.mode!==mode){
    memory.set('mode',settings.mode)
    return change()
  }
  if(drawing()!==before)renew()
  // A living scene shows the change in its next picture and does not stop for it.
  if(!moving||!running())schedule()
}
function pause(value){hostPaused=!!value;schedule()}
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
// Used by the Plasma package, the pictures of the scene and the checks. getStats is the same in all
// scenes: time in seconds of the scene, hour as it is drawn. stats has the settings beside each other, its
// time is the hour.
window.oceanParadise=Object.freeze({configure,pause,destroy,
  seek(seconds){
    if(!Number.isFinite(seconds))return
    moment=Math.max(0,seconds)
    guard(()=>{if(stale)fit(reef);reef.seek(moment);paint()})
  },
  getStats:()=>({ready:!!reef,paused:!running(),time:time(),frames,resolution:[canvas.width,canvas.height],scale:reef?.scale??1,
    level:qualities[level()+1],hour:hour(),settings:{...settings}}),
  stats:()=>({...settings,ready:!!reef,paused:!running(),frames,time:hour(),level:qualities[level()+1]})
})
window.livelyPropertyListener=(name,value)=>configure({[name]:value})
window.livelyWallpaperPlaybackChanged=data=>pause(JSON.parse(data).IsPaused)
window.wallpaperPropertyListener={
  applyUserProperties(props){configure(Object.fromEntries(Object.entries(props).map(([key,item])=>[key,item.value])))},
  setPaused:pause
}
on(document,'visibilitychange',schedule)
on(window,'resize',()=>{
  if(!reef)return
  // Another screen may have room for a finer level.
  ceiling=reef.levels-1
  stale=true
  guard(paint)
})
on(reduced,'change',schedule)
function watch(){
  return [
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
const clock=setInterval(()=>{if(settings.timeMode==='auto'&&!running()&&!document.hidden)reef?guard(paint):dim()},60000)
// The display is heard before the scene keeps the video card busy.
let early=31
requestAnimationFrame(function listen(now){
  hear(now)
  if(--early)requestAnimationFrame(listen)
})
start()
