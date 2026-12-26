import {defaults,choices,assign,hourOfDay} from './settings.js'
import {brightness} from './light.js'

const canvas=document.getElementById('scene'),still=document.getElementById('still'),page=document.documentElement
const query=new URLSearchParams(location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const settings={...defaults}
let station=null,closed=false,attempt=0,moment=Number.isFinite(Number(query.get('time')))?Math.max(0,Number(query.get('time'))):0
let userPaused=query.get('paused')==='1',hostPaused=false
let handle=0,previous=0,due=0,frames=0
let probe=0,samples=[],mark=null,slow=false,scaled=0,risen=false,patience=30000
assign(settings,Object.fromEntries(query))
if(query.has('hour')&&!query.has('timeMode'))settings.timeMode='manual'

const time=()=>station?.time??moment
const hour=()=>hourOfDay(settings,time())
const rate=()=>settings.quality==='eco'?Math.min(25,settings.fps):settings.fps
const running=()=>!!station&&!userPaused&&!hostPaused&&!document.hidden&&!reduced.matches

// The still picture was taken by day: it gets the brightness of the hour.
function dim(){
  still.style.setProperty('--light',brightness(hour())*settings.light)
}
// Shows how much of the scene is ready, 0..1, and lets the page breathe.
const loader=document.getElementById('loader')
function progress(done){
  loader.style.setProperty('--done',done)
  return new Promise(next=>setTimeout(next))
}
// The painting is in a file of its own: the page shows the still picture before it is read.
let loaded=null
function load(){
  return loaded??=new Promise((done,failed)=>{
    const script=document.createElement('script')
    script.src='picture.js'
    script.onload=()=>done(globalThis.stationScene)
    script.onerror=()=>{loaded=null;script.remove();failed(new Error('picture.js is missing'))}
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
  dim()
  page.classList.add('loading')
  try{
    const build=await load()
    await before
    if(own!==attempt)return
    const works=build(canvas,settings,{moment,progress:done=>own===attempt&&progress(done)})
    let piece
    while(!(piece=await works.next()).done){
      // The context can be lost, or the page closed, while the scene is being built.
      if(own!==attempt){await works.return();return}
    }
    const scene=piece.value
    if(own!==attempt){scene?.dispose();return}
    if(!scene)return page.classList.remove('loading')
    if(!await suit(scene,own)){scene.dispose();return}
    station=scene
    page.classList.replace('loading','ready')
    schedule()
  }catch(error){if(own===attempt)fail(error)}
  finally{over()}
}
// Gives the scene a resolution that the video card can keep up with before anything is shown: the
// time of a small picture tells how large the next one may be, and both tell the rest. The size of
// the window is read anew, it may have changed meanwhile. False when the scene was closed.
async function suit(scene,own){
  const size=scale=>{
    scene.scale=scale
    scene.resize(innerWidth,innerHeight)
    scene.draw(hourOfDay(settings,scene.time))
    return own===attempt
  }
  if(userPaused||hostPaused||document.hidden||reduced.matches)return size(1)
  // Mean of ten pictures, ms. The desktop is drawn between them.
  const time=async scale=>{
    size(scale)
    finish(scene)
    let sum=0
    for(let i=0;i<10;i++){
      const begun=performance.now()
      scene.draw(hourOfDay(settings,scene.time))
      finish(scene)
      sum+=performance.now()-begun
      await new Promise(next=>setTimeout(next))
      if(own!==attempt)return NaN
    }
    return sum/10
  }
  // The same limits as in judge().
  const least=.5,goal=800/visible(),part=value=>Math.max(least,Math.min(1,value))
  const small=await time(least)
  // As if all the time went into pixels: the true scale is never smaller.
  const first=part(least*Math.sqrt(goal/small))
  if(first===least||own!==attempt)return own===attempt
  const large=await time(first),pixels=(large-small)/(first*first-least*least),fixed=small-pixels*least*least
  if(own!==attempt)return false
  const scale=pixels>0?part(Math.sqrt(Math.max(0,goal-fixed)/pixels)):1
  return Math.abs(scale-first)<.04||size(scale)
}
function close(){
  attempt++
  dim()
  cancelAnimationFrame(handle)
  page.classList.remove('ready','loading')
  station?.dispose()
  station=null
}
// Everything on the video card is given back at once, also from a half-built scene.
function release(){
  close()
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
}
function fail(error){
  console.error('Wallpaper:',error)
  release()
}
function guard(work){
  if(station)try{work()}catch(error){fail(error)}
}
let shown=0
function paint(){
  station.draw(shown=hour())
  frames++
}
// Whoever was out when the scene stopped is not there at another hour or with other settings.
function renew(){
  if(station)guard(()=>station.seek(time()))
}
function fit(){
  station.resize(innerWidth,innerHeight)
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
    if(previous)station.step(Math.min(Math.max(.1,1.5/rate()),(now-previous)/1000))
    previous=now
    paint()
    if(measured){finish();judge(performance.now()-started,now)}
  })
}
// Waits until the video card has drawn everything.
const pixel=new Uint8Array(4)
function finish({gl}=station){
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
}
// The resolution follows the frames that really reach the screen. Every two seconds they are
// counted; only when some are missing, or a lowered resolution could return, a few are timed.
function doubtful(now){
  const real=mark?(frames-mark.frames)*1000/(now-mark.now):visible()
  slow=real<visible()*.93
  mark={now,frames}
  probe=now+2000
  return slow||station.scale<1&&now>scaled+patience
}
// It drops when the computer is too slow for the chosen rate, not when something else holds the
// frames back. If a return was too early, the next one waits twice as long.
function judge(cost,now){
  probe=now+60
  if(samples.push(cost)<7)return
  const load=samples.sort((a,b)=>a-b)[3]*visible()/1000
  let scale=station.scale
  if(slow&&load>.85){
    scale=Math.max(.5,scale*Math.min(.94,Math.sqrt(.8/load)))
    if(now<scaled+60000&&risen)patience=Math.min(patience*2,1800000)
  }else if(!slow&&load<.68&&scale<1)scale=Math.min(1,scale/.85)
  samples=[]
  mark=null
  probe=now+2000
  if(scale===station.scale)return
  risen=scale>station.scale
  station.scale=scale
  scaled=now
  fit()
}
function schedule(){
  cancelAnimationFrame(handle)
  previous=due=0
  samples=[]
  mark=null
  probe=performance.now()+2000
  if(station&&Math.abs(hour()-shown)>.05)renew()
  if(running())handle=requestAnimationFrame(tick)
  else if(station)guard(paint)
  else dim()
}
function pause(value){userPaused=!!value;schedule()}
function configure(values){
  if(closed)return
  const {quality}=settings
  assign(settings,values??{})
  if(station&&settings.quality!==quality){station.scale=1;guard(fit)}
  if(!running())renew()
  schedule()
}
function fullscreen(){
  // The host of the wallpaper may forbid it.
  (document.fullscreenElement?document.exitFullscreen():page.requestFullscreen()).catch(()=>{})
}
const undo=[]
function on(target,type,run){
  target.addEventListener(type,run)
  undo.push(()=>target.removeEventListener(type,run))
}
function destroy(){
  closed=true
  clearInterval(clock)
  for(const off of undo)off()
  release()
}
// Used by the Plasma package and the checks.
window.stationWallpaper=Object.freeze({pause,configure,fullscreen,destroy,
  seek(seconds){if(Number.isFinite(seconds))guard(()=>{station.seek(Math.max(0,seconds));paint()})},
  getStats:()=>({ready:!!station,paused:!running(),time:time(),frames,
    resolution:[canvas.width,canvas.height],scale:station?.scale??1,hour:hour(),settings:{...settings}})})
// Lively sliders use whole percentages, hours and minutes; its lists send the index of an item.
window.livelyPropertyListener=(name,value)=>{
  if(name==='paused')return pause(value===true)
  if(name==='hours'||name==='minutes'){
    const now=Math.round(settings.hour*60),minute=now%60
    if(Number.isInteger(value))configure({hour:(name==='hours'?value*60+minute:now-minute+value)/60})
    return
  }
  if(Object.prototype.hasOwnProperty.call(choices,name)){
    if(!Number.isInteger(value)||choices[name][value]===undefined)return
    configure({[name]:choices[name][value]})
  }else if(typeof value==='number'&&Number.isFinite(value))
    configure({[name]:value/(['wind','light'].includes(name)?100:1)})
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
on(canvas,'dblclick',fullscreen)
// A new driver, sleep or a crash of the video card takes everything on the card away.
// The scene is built again at the same moment.
on(canvas,'webglcontextlost',event=>{
  event.preventDefault()
  moment=time()
  close()
})
on(canvas,'webglcontextrestored',start)
// A paused picture still follows the clock once a minute.
const clock=setInterval(()=>{if(settings.timeMode==='auto'&&!running()&&!document.hidden){renew();station?guard(paint):dim()}},60000)
// The display is heard before the scene keeps the video card busy.
let early=31
requestAnimationFrame(function listen(now){
  hear(now)
  if(--early)requestAnimationFrame(listen)
})
start()
