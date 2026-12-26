import {simple} from './settings.js'

// Scene detail for the quality levels.
//   pixels   most pixels of the picture; samples: smoothing of edges
//   strips   the standing things are drawn anew in so many frames: a whole round costs 20 ms on a
//            laptop, a tenth of it cannot be told from it
//   shadow   size of the depth map of the beam
//   soft     most pixels of the soft light of the sky; gather: looks from the hole that make it, once
//            at the start
//   haze     its picture is so many times coarser; taps: looks that soften the edge of a shadow
//   motes    dust in the beam; mesh: how fine the objects are
//   rock     every so many points of the rock seen by the eye; 1 has the finest edges
export const detail={
  eco:{pixels:1.44e6,samples:2,strips:10,shadow:1536,soft:1.44e6,gather:64,haze:1,taps:32,motes:500,mesh:0,rock:3},
  high:{pixels:4.2e6,samples:4,strips:10,shadow:3072,soft:2.1e6,gather:96,haze:1,taps:32,motes:1100,mesh:1,rock:2},
  ultra:{pixels:8.3e6,samples:4,strips:10,shadow:4096,soft:2.1e6,gather:112,haze:1,taps:32,motes:1700,mesh:2,rock:1}
}
// The settings of the user that make the light of a level cheaper. The objects stay as they are.
export const lighter=(level,settings)=>({...level,...settings.edges==='plain'&&{samples:0},
  ...simple(settings,'refresh')&&{strips:30},...simple(settings,'haze')&&{haze:2},...simple(settings,'shadows')&&{taps:12}})
