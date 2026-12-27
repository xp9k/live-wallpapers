import * as T from '../../../../build/libs/three/three.module.min.js'
import {observer} from './camera.js'
import {lighting} from './light.js'
import {breeze,wind,period} from './wind.js'
import {detail,lighter} from './detail.js'
import {hourOfDay,sharpness} from './settings.js'
import {outside} from './outside.js'
import {window_} from './window.js'
import {sill} from './sill.js'
import {wall} from './wall.js'
import {vine} from './vine.js'
import {curtains} from './curtains.js'
import {dust} from './dust.js'
import {fireflies} from './fireflies.js'

// Every object of the room is built, lit and moved by its own module.
export const parts={outside,window:window_,sill,wall,vine,curtains,dust,fireflies}

// progress(share) is told after every part, 0..1, and may return a promise to wait for.
export async function createScene(canvas,settings,names=Object.keys(parts),progress){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  // The light is mixed in pictures of half floats.
  if(!context||!context.getExtension('EXT_color_buffer_float')&&!context.getExtension('EXT_color_buffer_half_float'))return null
  const renderer=new T.WebGLRenderer({canvas,context})
  renderer.setClearColor(0x000000)
  const scene=new T.Scene(),{camera,resize:frame}=observer()
  const light=lighting(renderer,scene,camera,settings)
  // The parts may ask for the lamp while they are built.
  light.daytime(hourOfDay())
  let seed=20130614
  const world={scene,camera,settings,wind,light,phase:light.phase,
    texture:async(url,{color=true,repeat=false}={})=>{
      const map=await new T.TextureLoader().loadAsync(url)
      if(color)map.colorSpace=T.SRGBColorSpace
      if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
      return map
    },
    random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
  // A module gets the world and returns {object, update(t,dt), refine(level), draw()}; all optional.
  const live=[]
  for(const name of names){
    const part=await parts[name](world)
    if(part?.object){part.object.name=name;scene.add(part.object)}
    live.push(part??{})
    await progress?.(live.length/names.length)
  }
  let time=0,level
  function step(dt){
    time+=dt
    breeze.value.set(settings.wind,time%period,0,0)
    for(const part of live)part.update?.(time,dt)
  }
  function resize(width,height){
    const next=detail[settings.quality]
    if(next!==level){level=next;for(const part of live)part.refine?.(level)}
    const ratio=Math.min(devicePixelRatio||1,2)
    const full=ratio*Math.min(1,Math.sqrt(level.pixels/(width*height*ratio*ratio)))
    const scale=full*sharpness(settings,full*Math.min(width,height))*api.scale
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    light.resize(w,h,lighter(level,settings))
    frame(width,height)
  }
  // The hour comes first: sky, dust and fireflies take their colours from it.
  function draw(hour){
    light.daytime(hour)
    for(const part of live)part.draw?.()
    light.draw()
  }
  const api={world,renderer,resize,step,draw,scale:1,
    get time(){return time},
    // Moves to a moment; the last seconds are played so that cloth and leaves hang naturally.
    seek(t,lead=4){
      const from=Math.max(0,t-lead)
      if(t<time||from>time)time=from
      while(time<t-1e-6)step(Math.min(1/60,t-time))
    },
    dispose(){renderer.dispose()}}
  return api
}
