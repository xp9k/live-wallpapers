import * as T from '../../../../build/libs/three/three.module.min.js'
import {observer} from './camera.js'
import {lighting} from './light.js'
import {developing} from './develop.js'
import {pulse,period} from './current.js'
import {terrain,bedField} from './terrain.js'
import {shadows} from './shadow.js'
import {covering} from './cover.js'
import {detail,simple} from './detail.js'
import {sharpness} from './settings.js'
import {release} from './shared.js'
import {plant} from './spots.js'

// After a loss of the video card a half-built scene still gives back objects of the time before: the
// browser complains about each of them. Only what the card knows is deleted then.
function careful(gl){
  if(gl.careful)return
  gl.careful=true
  for(const kind of ['Buffer','Framebuffer','Program','Query','Renderbuffer','Sampler','Shader','Texture','VertexArray']){
    const known=gl['is'+kind].bind(gl),give=gl['delete'+kind].bind(gl)
    gl['delete'+kind]=one=>{if(one&&known(one))give(one)}
  }
}

// The three-dimensional reef. parts: functions by name; each builds, moves and draws one part of it.
// progress(share) is told after every part, 0..1, and may return a promise to wait for.
export async function createScene(canvas,settings,parts,progress){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  // Light and waves are kept in pictures of floats.
  if(!context||!context.getExtension('EXT_color_buffer_float'))return null
  canvas.addEventListener('webglcontextlost',()=>careful(context),{once:true})
  const renderer=new T.WebGLRenderer({canvas,context})
  renderer.setClearColor(0x000000)
  renderer.debug.onShaderError=(gl,program,...shaders)=>{
    throw new Error([gl.getProgramInfoLog(program),...shaders.map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
  }
  const scene=new T.Scene(),eye=observer(settings),{camera,frame}=eye
  const light=lighting(),film=developing(renderer,settings),shadow=shadows(renderer,scene),around=covering(renderer,shadow)
  terrain()
  const {spots,obstacles}=plant()
  const world={renderer,scene,camera,frame,settings,light,film,shadow,spots,obstacles,hour:12,time:0,
    // Colonies of these kinds, near ones first.
    spotsOf:(...kinds)=>spots.filter(spot=>kinds.includes(spot.kind)),
    texture:async(url,{color=true,repeat=true}={})=>{
      const map=await new T.TextureLoader().loadAsync(url)
      if(color)map.colorSpace=T.SRGBColorSpace
      if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
      return map
    }}
  light.daytime(12,settings)
  // A part gets the world and returns {object, refine(level), resize(w,h), step(t,dt), seek(t), draw(), dispose()},
  // all optional. step moves simulated things on, seek brings them to a moment from nothing, draw makes the
  // pictures that the frame needs. Everything that is a plain function of the time belongs in draw.
  const live=[],names=Object.keys(parts)
  for(const name of names){
    const part=await parts[name](world)
    if(part?.object){part.object.name=name;scene.add(part.object)}
    live.push(part??{})
    await progress?.(live.length/names.length)
  }
  let level,looks,begun=false,fresh=true,last=0,way=[0,0,0]
  function clock(t){
    world.time=t
    pulse.value.set(settings.current/100,t%period,settings.waves/100,0)
  }
  function step(dt){
    clock(world.time+dt)
    eye.step(dt)
    for(const part of live)part.step?.(world.time,dt)
  }
  function resize(width,height){
    const next=detail[api.level],own=['water','haze','shadows','corals'].map(part=>simple(settings,part)).join()
    if(next!==level||own!==looks){
      level=next;looks=own;fresh=true
      shadow.refine(level,simple(settings,'shadows'))
      for(const part of live)part.refine?.(level)
    }
    const ratio=Math.min(devicePixelRatio||1,2)
    const full=ratio*Math.min(1,Math.sqrt(level.pixels/(width*height*ratio*ratio)))
    const scale=full*sharpness(settings,full*Math.min(width,height))*api.scale
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    eye.resize(width,height)
    film.resize(w,h,settings.edges==='plain'?{...level,samples:0}:level)
    for(const part of live)part.resize?.(w,h)
  }
  function draw(hour){
    world.hour=hour
    clock(world.time)
    light.daytime(hour,settings,world.time)
    // A new hour or moon moves the shadows at once, also in a paused picture.
    const to=light.now.lamp.to
    if(Math.hypot(to[0]-way[0],to[1]-way[1],to[2]-way[2])>.005)fresh=true
    if(fresh)way=to
    eye.place(world.time)
    if(level!==last){last=level;scene.updateMatrixWorld();around.draw()}
    for(const part of live)part.draw?.()
    shadow.draw(fresh)
    fresh=false
    film.draw(scene,camera,light.now)
  }
  // level: number of the detail, scale: share of its resolution. Call resize after a change.
  const api={world,renderer,resize,step,draw,level:2,levels:detail.length,scale:1,gl:context,parts:live,
    get time(){return world.time},
    // Moves to a moment. A short way ahead is played, otherwise, and at first, the parts begin anew.
    seek(t){
      if(!begun||t<world.time||t-world.time>1.5){
        begun=fresh=true
        clock(t)
        for(const part of live)part.seek?.(t)
      }else while(world.time<t-1e-6)step(Math.min(1/60,t-world.time))
    },
    dispose(){
      for(const part of live)part.dispose?.()
      eye.dispose();film.dispose();shadow.dispose();around.dispose()
      bedField.uniforms.bedMap.value?.dispose()
      release()
      renderer.dispose()
    }}
  return api
}
