import * as T from '../../../../build/libs/three/three.module.min.js'
import {observer} from './camera.js'
import {lighting} from './light.js'
import {developing} from './develop.js'
import {breeze,period} from './wind.js'
import {shore,palmX,bed,palm as place} from './layout.js'
import {detail} from './detail.js'
import {sharpness} from './settings.js'
import {release} from './shared.js'
import {warming} from './warm.js'
import {sky} from './sky.js'
import {surf} from './surf.js'
import {water} from './water.js'
import {sand} from './sand.js'
import {palm} from './palm.js'
import {rain} from './rain-part.js'
import {climate} from './weather.js'
import {cloudMotion} from './cloud-motion.js'
import {weatherField,tell} from './weather-field.js'
import clouds from '../assets/picture/clouds.webp'

// Every part of the shore is built, moved and drawn by its own module. The order matters: the
// surf is simulated before the water and the sand that show it.
export const parts={sky,surf,palm,sand,water,rain}

// progress(share) is told after every part, 0..1, and may return a promise to wait for.
export async function createScene(canvas,settings,names=Object.keys(parts),progress){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  // Light, waves and surf are kept in pictures of floats.
  if(!context||!context.getExtension('EXT_color_buffer_float'))return null
  const renderer=new T.WebGLRenderer({canvas,context})
  renderer.autoClear=true
  renderer.setClearColor(0x000000)
  renderer.debug.onShaderError=(gl,program,...shaders)=>{
    throw new Error([gl.getProgramInfoLog(program),...shaders.map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
  }
  const scene=new T.Scene(),{camera,frame,resize:lens}=observer()
  scene.matrixWorldAutoUpdate=true
  const light=lighting()
  const film=developing(renderer,settings)
  const {now:weather,leap,step:change}=climate(settings)
  leap(0)
  // deckLight: radiance below a thin deck of grey clouds, worked out by the sky.
  const motion=cloudMotion(settings,weather)
  const world={renderer,scene,camera,frame,settings,light,film,weather,motion,deckLight:new T.Vector3(),flash:weatherField.uniforms.weatherFlash.value,trunkX:()=>shore.uniforms.palmFoot.value.x,hour:12,time:0,
    texture:async(url,{color=true,repeat=true}={})=>{
      const map=await new T.TextureLoader().loadAsync(url)
      if(color)map.colorSpace=T.SRGBColorSpace
      if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
      return map
    }}
  light.daytime(12,settings,weather)
  const patterns=await world.texture(clouds,{color:false})
  patterns.flipY=false
  weatherField.uniforms.cloudMap.value=patterns
  // A module gets the world and returns {object, refine(level), resize(w,h), step(t,dt), seek(t), draw(), dispose()}; all
  // optional. step moves simulated things on, seek brings them to a moment from nothing, draw makes
  // the pictures that the frame needs. Everything that is a plain function of the time belongs in draw.
  const live=[]
  for(const name of names){
    const part=await parts[name](world)
    if(part?.object){part.object.name=name;scene.add(part.object)}
    live.push(part??{})
    await progress?.(live.length/names.length)
  }
  let level,begun=false
  const heaven=live[names.indexOf('sky')],warm=warming(renderer,camera,()=>live.flatMap(part=>part.spare?.()??[]))
  function clock(t){
    world.time=t
    breeze.value.set(weather.wind,t%period,weather.waves,0)
  }
  function step(dt){
    change(world.time+dt,dt,heaven?.ready)
    motion.step(dt)
    clock(world.time+dt)
    for(const part of live)part.step?.(world.time,dt)
    warm.step()
  }
  function resize(width,height){
    const next=detail[settings.quality]
    if(next!==level){level=next;for(const part of live)part.refine?.(level);warm.begin()}
    const ratio=Math.min(devicePixelRatio||1,2)
    const full=ratio*Math.min(1,Math.sqrt(level.pixels/(width*height*ratio*ratio)))
    const scale=full*sharpness(settings,full*Math.min(width,height))*api.scale
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    lens(width,height)
    const x=palmX(frame)
    shore.uniforms.palmFoot.value.set(x,bed(x,place.z,x),place.z)
    film.resize(w,h,settings.edges==='plain'?{...level,samples:0}:level)
    for(const part of live)part.resize?.(w,h)
  }
  function draw(hour){
    world.hour=hour
    clock(world.time)
    light.daytime(hour,settings,weather)
    tell(weatherField.uniforms,weather,motion,world.time,.55)
    camera.updateMatrixWorld()
    for(const part of live)part.draw?.()
    film.draw(scene,camera,light.now)
  }
  const api={world,renderer,resize,step,draw,scale:1,gl:context,parts:live,
    get time(){return world.time},
    // Moves to a moment. A short way ahead is played, otherwise, and at first, the parts begin anew.
    seek(t){
      if(!begun||t<world.time||t-world.time>1.5){
        begun=true
        leap(t)
        motion.seek(t)
        clock(t)
        for(const part of live)part.seek?.(t)
      }else while(world.time<t-1e-6)step(Math.min(1/60,t-world.time))
    },
    // The weather that was chosen is there at once, for a picture that stands still.
    settle(){
      if(!leap(world.time))return
      begun=false
      api.seek(world.time)
    },
    dispose(){
      for(const part of live)part.dispose?.()
      patterns.dispose()
      film.dispose()
      release()
      renderer.dispose()
    }}
  return api
}
