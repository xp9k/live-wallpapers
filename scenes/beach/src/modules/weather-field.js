import * as T from '../../../../build/libs/three/three.module.min.js'
import {cloudWind} from './cloud-motion.js'
import {lightning} from './weather.js'
import glsl from '../shaders/weather.glsl'

// What the weather tells the shaders, see weather.glsl. cloudMap: the patterns that the deck is made of.
export const signs=()=>({weather:{value:new T.Vector4()},weatherWay:{value:new T.Vector4()},
  deckFlow:{value:Array.from({length:5},()=>new T.Vector4())},
  weatherFlash:{value:new T.Vector4(0,1,0,0)},weatherSpot:{value:new T.Vector3(0,0,1)}})
// Each octave has its own period. Reduce the shifts here in double precision,
// once per frame, so wrapping a long-running wallpaper cannot jump the deck.
function currents(flow,x,z,age){
  const sx=.30*x+1.6*age,sz=.35*z-1.2*age
  const u=.829*x-.559*z,v=.559*x+.829*z // deckTurn in weather.glsl
  flow[0].set((x-.8*sx)/23000%1,(z-.8*sz)/23000%1,(x+sx)/19000%1,(z+sz)/19000%1)
  flow[1].set(u/19000%1,v/19000%1,(v-.65*sz)/7600%1,(u-.65*sx)/7600%1)
  flow[2].set((u+.42*sx)/3300%1,(v+.42*sz)/3300%1,(v+sz)/2100%1,(u+sx)/2100%1)
  flow[3].set(x/6400%1,z/6400%1,(z+sz)/2200%1,(x+sx)/2200%1)
  flow[4].set(x/47000%1,z/47000%1,x/17000%1,z/17000%1)
}
// now: of climate() in weather.js, flash: how bright this version shows lightning.
export function tell({weather,weatherWay,deckFlow,weatherFlash,weatherSpot},now,motion,time,flash=1){
  weather.value.set(now.cover,now.thick,now.rain,now.wet)
  const x=cloudWind[0]*motion.deck,z=cloudWind[1]*motion.deck
  if(now.cover>0)currents(deckFlow.value,x,z,motion.age)
  weatherWay.value.set(x/60000%1,x/26000%10,0,time%3600)
  const {power,side,far,reach}=lightning(time)
  weatherFlash.value.set(side,.12,-1,0).normalize()
  weatherFlash.value.w=power*now.storm*flash
  weatherSpot.value.set(side*far,-far,reach)
}
export const weatherField={uniforms:{...signs(),cloudMap:{value:null}},
  glsl:'#ifndef DECK\n#define DECK 8\n#endif\nuniform sampler2D cloudMap;\n'+glsl}
