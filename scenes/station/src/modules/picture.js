import {staging} from './stage.js'
import {crop,view} from './layout.js'
import {light} from './light.js'
import {period} from './wind.js'
import {parts} from './parts.js'

// The station as an animated painting: flat layers, one behind the other, as on the table of an
// animation studio. Every part draws one or more of them, "order" in parts.js says when.
// Most pixels of the picture for the quality levels. detail: share of leaves and blades.
export const levels={eco:{pixels:1.44e6,detail:.5},high:{pixels:4.2e6,detail:.8},ultra:{pixels:8.3e6,detail:1}}

export async function* build(canvas,settings,{moment,progress,only}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl)return null
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  const stage=staging(gl),world={stage,gl,settings,time:moment,cut:[0,0,1,1],pixels:1,level:levels[settings.quality]}
  const layers=[],names=Object.keys(parts)
  for(const [n,name] of names.entries()){
    // A part is given the world and returns its layers: {order, draw(values), step(time,dt), seek(time), resize()}.
    for(const layer of [await parts[name](world)].flat())if(layer&&(!only||only.includes(name)))layers.push({name,...layer})
    // The same card draws the desktop: it finishes a part before it is given the next.
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    yield progress((n+1)/(names.length+1))
  }
  layers.sort((a,b)=>a.order-b.order)
  let time=moment
  const api={gl,world,layers,scale:1,
    get time(){return time},
    step(dt){time+=dt;world.time=time;for(const one of layers)one.step?.(time,dt)},
    // Everything is a function of the time, or is played from the last seconds before it.
    seek(t){time=t;world.time=t;for(const one of layers)one.seek?.(t)},
    resize(width,height){
      const ratio=Math.min(devicePixelRatio||1,2)
      world.level=levels[settings.quality]
      const scale=ratio*Math.min(1,Math.sqrt(world.level.pixels/(width*height*ratio*ratio)))*api.scale
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      world.cut=crop(w,h)
      world.pixels=w/(world.cut[2]*view.width)
      for(const one of layers)one.resize?.()
    },
    draw(hour){
      const values={...light(hour,settings),cut:world.cut,pixels:world.pixels,breeze:[settings.wind,time%period,0,0]}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.enable(gl.BLEND)
      for(const one of layers){
        // Colours are multiplied by their cover.
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
        one.draw(values)
      }
      gl.disable(gl.BLEND)
    },
    // The page gives the whole context back.
    dispose(){for(const one of layers)one.dispose?.()}}
  api.seek(moment)
  yield progress(1)
  return api
}
globalThis.stationScene=build
