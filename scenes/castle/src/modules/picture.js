import {staging} from './stage.js'
import {crop,view} from './layout.js'
import {light,falls} from './light.js'
import {period} from './wind.js'
import {parts} from './parts.js'

// The castle as an animated painting: flat layers, one behind the other, as on the table of an
// animation studio. Every part draws one or more of them, "order" in parts.js says when.
// Most pixels of the picture for the quality levels. detail: share of leaves and blades.
export const levels={eco:{pixels:1.44e6,detail:.5},high:{pixels:4.2e6,detail:.8},ultra:{pixels:8.3e6,detail:1}}

// Heavy snow comes with a stronger wind: branches and lanterns feel it too. Without wind nothing sways.
const push={none:1,light:.9,some:1,heavy:1.2,blizzard:1.6,storm:2}
// What the settings ask for. The weather and the lights of the fir follow it in some seconds.
const wish=settings=>({wind:settings.wind*(push[settings.snowfall]??1),storm:falls[settings.snowfall]??0})
const toward=(a,b,most)=>a+Math.max(-most,Math.min(most,b-a))

export async function* build(canvas,settings,{moment,progress,only}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl)return null
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  const stage=staging(gl),world={stage,gl,settings,time:moment,cut:[0,0,1,1],pixels:1,level:levels[settings.quality]}
  // now: wind and storm of this moment; show: the way of the fir lights before, the new one, share of the new one.
  world.now=wish(settings)
  world.show=[settings.garland,settings.garland,1]
  const follow=dt=>{
    const {wind,storm}=wish(settings),{now,show}=world
    now.wind=toward(now.wind,wind,dt*.45);now.storm=toward(now.storm,storm,dt*.16)
    if(show[1]!==settings.garland)world.show=[show[2]<.5?show[0]:show[1],settings.garland,0]
    else if(show[2]<1)show[2]=Math.min(1,show[2]+dt/2.5)
  }
  const settle=()=>{world.now=wish(settings);world.show=[settings.garland,settings.garland,1]}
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
    step(dt){time+=dt;world.time=time;follow(dt);for(const one of layers)one.step?.(time,dt)},
    // Everything is a function of the time, or is played from the last seconds before it.
    seek(t){time=t;world.time=t;settle();for(const one of layers)one.seek?.(t)},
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
      const values={...light(hour,{...settings,storm:world.now.storm}),cut:world.cut,pixels:world.pixels,breeze:[world.now.wind,time%period,0,0],now:world.now,show:world.show}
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
globalThis.castleScene=build
