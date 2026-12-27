import * as T from '../../../../build/libs/three/three.module.min.js'
import {heading} from './wind.js'
import {lightning} from './weather.js'
import glsl from '../shaders/weather.glsl'

// What the weather tells the shaders, see weather.glsl. cloudMap: the patterns that the deck is made of.
export const signs=()=>({weather:{value:new T.Vector4()},weatherWay:{value:new T.Vector4()},weatherFlash:{value:new T.Vector4(0,1,0,0)},weatherSpot:{value:new T.Vector3(0,0,1)}})
// now: of climate() in weather.js, driven: seconds of its wind so far, flash: how bright this version shows lightning.
export function tell({weather,weatherWay,weatherFlash,weatherSpot},now,driven,time,flash=1){
  weather.value.set(now.cover,now.thick,now.rain,now.wet)
  // The deck comes from the sea and returns after the longest of its patterns.
  weatherWay.value.set(9*driven*heading[0]%651000,9*driven*heading[1]%651000,13*driven*heading[0]%651000,time%3600)
  const {power,side,far,reach}=lightning(time)
  weatherFlash.value.set(side,.12,-1,0).normalize()
  weatherFlash.value.w=power*now.storm*flash
  weatherSpot.value.set(side*far,-far,reach)
}
export const weatherField={uniforms:{...signs(),cloudMap:{value:null}},
  glsl:'#ifndef DECK\n#define DECK 8\n#endif\nuniform sampler2D cloudMap;\n'+glsl}
