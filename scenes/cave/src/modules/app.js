import {settings,assign,fromQuery,hourOfDay,choices,shares} from './settings.js'

let canvas=document.getElementById('scene')
const still=document.getElementById('still'),page=document.documentElement
const query=new URLSearchParams(location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let room=null,mode=null,attempt=0,moment=query.has('time')&&Number.isFinite(Number(query.get('time')))?Math.max(0,Number(query.get('time'))):19
let userPaused=query.get('paused')==='1',hostPaused=false
let handle=0,previous=0,due=0,frames=0
let probe=0,samples=[],mark=null,slow=false,scaled=0,risen=false,patience=30000
fromQuery(query)
// Lively sends its settings after the start: the page remembers which version it asked for last.
const memory={
  get mode(){try{return localStorage.getItem('mode')}catch{return null}},
  set mode(value){try{localStorage.setItem('mode',value)}catch{}}
}
if(!query.has('mode'))assign({mode:memory.mode})

// The 2.5D picture is light by itself: the load is limited in the 3D version only.
const share=()=>settings.mode==='3d'?shares[settings.load]:undefined
const rate=()=>settings.quality==='eco'||share()<.5?Math.min(30,settings.fps):settings.fps
const running=()=>!!room&&!userPaused&&!hostPaused&&!document.hidden&&!reduced.matches

// The still picture was taken at noon: it gets the brightness of the hour.
function dim(){
  const hour=hourOfDay(),part=Math.max(0,Math.min(1,(hour-4.5)/3.2,(20.6-hour)/3.2)),day=part*part*(3-2*part)
  still.style.setProperty('--light',.25+.75*day)
  still.style.setProperty('--colour',.4+.6*day)
}
// Shows how much of the room is ready, 0..1, and lets the page breathe.
const loader=document.getElementById('loader')
function progress(done){
  loader.style.setProperty('--done',done)
  return new Promise(next=>setTimeout(next))
}
// The three-dimensional cave and the 2.5D picture are files of their own: only the chosen one is loaded.
const versions={'3d':'room.js','2.5d':'picture.js'},loaded={}
function load(name){
  return loaded[name]??=new Promise((done,failed)=>{
    const script=document.createElement('script')
    script.src=versions[name]
    script.onload=()=>done(globalThis.caveVersions[name])
    script.onerror=()=>{delete loaded[name];script.remove();failed(new Error(versions[name]+' is missing'))}
    document.head.append(script)
  })
}
// The scene is built out of sight behind a blur of the still picture. Where WebGL 2 is missing
// or something fails, the picture stays and becomes sharp.
async function start(){
  const own=++attempt
  mode=settings.mode
  dim()
  page.classList.add('loading')
  try{
    const build=await load(mode)
    if(own!==attempt)return
    const works=build(canvas,settings,{hour:hourOfDay,moment,progress:done=>own===attempt&&progress(done)})
    let piece
    while(!(piece=await works.next()).done){
      // The context can be lost, or the page closed, while the scene is being built.
      if(own!==attempt){await works.return();return}
    }
    const scene=piece.value
    if(own!==attempt){scene?.dispose();return}
    if(!scene)return page.classList.remove('loading')
    // The window may have changed meanwhile.
    if(!await suit(scene,own)){scene.dispose();return}
    room=scene
    page.classList.replace('loading','ready')
    schedule()
  }catch(error){if(own===attempt)fail(error)}
}
// Gives the scene a resolution that the video card can keep up with before anything is shown: the
// time of a small picture tells how large the next one may be, and both tell the rest.
// False when the scene was closed meanwhile.
async function suit(scene,own){
  const breath=()=>new Promise(next=>setTimeout(next))
  const size=async scale=>{
    scene.scale=scale
    scene.resize(innerWidth,innerHeight)
    while(own===attempt&&scene.advance?.(hourOfDay())){finish(scene);await breath()}
    if(own===attempt)scene.draw(hourOfDay())
    return own===attempt
  }
  if(userPaused||hostPaused||document.hidden||reduced.matches)return size(1)
  // Mean of ten pictures, ms: the 3D cave draws another strip in each.
  const time=async scale=>{
    if(!await size(scale))return NaN
    finish(scene)
    let sum=0
    for(let i=0;i<10;i++){
      const begun=performance.now()
      scene.draw(hourOfDay())
      finish(scene)
      sum+=performance.now()-begun
      await breath()
      if(own!==attempt)return NaN
    }
    return sum/10
  }
  // The same limits as in judge() and limit().
  const least=share()?Math.min(1,720*scene.scale/Math.min(canvas.width,canvas.height)):.5
  const goal=(share()??.8)*1000/visible(),part=value=>Math.max(least,Math.min(1,value))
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
  room?.dispose()
  room=null
}
// Everything on the video card is given back at once, also from a half-built room.
function release(){
  close()
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
}
// The other version starts at the same moment on a canvas of its own.
function change(){
  moment=room?.time??moment
  release()
  const next=canvas.cloneNode(false)
  canvas.replaceWith(next)
  canvas=next
  for(const off of watched)off()
  watched=watch()
  start()
}
function fail(error){
  console.error('Wallpaper:',error)
  release()
}
function guard(work){
  if(room)try{work()}catch(error){fail(error)}
}
function paint(){
  room.draw(hourOfDay())
  frames++
}
function fit(){
  room.resize(innerWidth,innerHeight)
  paint()
  if(room.rough&&!running())ripen()
}
// A paused picture in a new size still gets all of its soft light.
let ripening=0
function ripen(){
  cancelAnimationFrame(ripening)
  ripening=requestAnimationFrame(()=>{
    if(!room?.rough||running())return
    guard(()=>room.draw(hourOfDay()))
    ripen()
  })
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
    // While the soft light is made anew, the times tell nothing.
    if(room.rough){probe=now+1000;samples=[];mark=null}
    const measured=now>=probe&&(samples.length>0||doubtful(now))
    if(measured)finish()
    const started=performance.now()
    if(previous)room.step(Math.min(.1,(now-previous)/1000))
    previous=now
    const moved=performance.now()
    paint()
    // A limit is about the video card alone, without the motion that the processor works out.
    if(measured){finish();judge(performance.now()-(share()?moved:started),now)}
  })
}
// Waits until the video card has drawn everything.
const pixel=new Uint8Array(4)
function finish({gl}=room){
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
  return slow||room.scale<1&&now>scaled+patience
}
// It drops when the computer is too slow for the chosen rate, not when something else holds the
// frames back. If a return was too early, the next one waits twice as long.
function judge(cost,now){
  probe=now+60
  if(samples.push(cost)<7)return
  const load=samples.sort((a,b)=>a-b)[3]*visible()/1000
  if(share())return limit(load,now)
  let scale=room.scale
  if(slow&&load>.85){
    scale=Math.max(.5,scale*Math.min(.94,Math.sqrt(.8/load)))
    if(now<scaled+60000&&risen)patience=Math.min(patience*2,1800000)
  }else if(!slow&&load<.68&&scale<1)scale=Math.min(1,scale/.85)
  samples=[]
  mark=null
  probe=now+2000
  if(scale===room.scale)return
  risen=scale>room.scale
  room.scale=scale
  scaled=now
  fit()
}
// Keeps to the load that the user has chosen. The time of a picture grows with its pixels, so a step
// or two are enough. Then a look once a minute will do, and small changes are left alone. Below
// 720 lines the picture would fall apart: there the load may stay higher.
function limit(load,now){
  const part=share(),lines=Math.min(canvas.width,canvas.height)/room.scale
  const scale=Math.min(1,Math.max(720/lines,room.scale*Math.sqrt(part/load)))
  const fits=load<part*1.15&&(load>part*.7||room.scale===1)
  samples=[]
  mark=null
  probe=now+60000
  if(fits||Math.abs(scale/room.scale-1)<.04)return
  room.scale=scale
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
  if(running())handle=requestAnimationFrame(tick);else guard(paint)
}
function pause(value){userPaused=!!value;schedule()}
// What decides how a picture is drawn, not what it shows.
const drawing=()=>['quality','load','resolution','edges','haze','shadows','refresh'].map(name=>settings[name]).join()
function configure(values){
  const before=drawing()
  assign(values??{})
  if(settings.mode!==mode)return change()
  if(room&&drawing()!==before){room.scale=1;guard(fit)}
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
window.caveWallpaper=Object.freeze({pause,configure,fullscreen,destroy,
  seek(seconds){if(Number.isFinite(seconds))guard(()=>{room.seek(Math.max(0,seconds));paint()})},
  getStats:()=>({ready:!!room,paused:!running(),time:room?.time??0,frames,
    resolution:[canvas.width,canvas.height],scale:room?.scale??1,hour:hourOfDay(),settings:{...settings}})})
// Lively sliders use whole percentages, hours and minutes; its lists send the index of an item.
// Menus before 2.2 had one "hour" in minutes.
window.livelyPropertyListener=(name,value)=>{
  if(name==='paused')return pause(value===true)
  if(name==='hours'||name==='minutes'){
    const now=Math.round(settings.hour*60),minute=now%60
    if(Number.isInteger(value))configure({hour:(name==='hours'?value*60+minute:now-minute+value)/60})
    return
  }
  if(choices[name]){
    if(name==='mode'&&choices.mode[value])memory.mode=choices.mode[value]
    if(Number.isInteger(value)&&choices[name][value]!==undefined)configure({[name]:choices[name][value]})
  }else if(typeof value==='number'&&Number.isFinite(value))
    configure({[name]:value/(name==='hour'?60:['light','dust'].includes(name)?100:1)})
}
window.wallpaperPropertyListener={
  setPaused(value){hostPaused=!!value;schedule()},
  applyUserProperties(properties){configure(Object.fromEntries(Object.entries(properties??{}).map(([key,item])=>[key,item?.value])))}
}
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
      moment=room?.time??moment
      close()
    }),
    on(canvas,'webglcontextrestored',start)
  ]
}
let watched=watch()
// A paused picture still follows the clock once a minute.
const clock=setInterval(()=>{if(settings.timeMode==='auto'&&!running()&&!document.hidden)guard(paint)},60000)
// The display is heard before the scene keeps the video card busy.
let early=31
requestAnimationFrame(function listen(now){
  hear(now)
  if(--early)requestAnimationFrame(listen)
})
start()
