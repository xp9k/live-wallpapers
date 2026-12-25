import {simple} from './settings.js'

// Scene detail for the quality levels. air: pixels of the pass for beams and corners with its
// steps along the beam and probes in corners; taps: samples that look for the caster of a
// shadow and samples that blur it.
export const detail={
  eco:{pixels:1.44e6,samples:0,shadow:1024,taps:[5,8],air:.09e6,steps:10,probes:5,motes:400,mesh:0},
  high:{pixels:4.2e6,samples:2,shadow:2048,taps:[7,14],air:.24e6,steps:14,probes:7,motes:900,mesh:1},
  ultra:{pixels:8.3e6,samples:2,shadow:2048,taps:[8,18],air:.32e6,steps:16,probes:8,motes:1200,mesh:2}
}
// Simple haze and simple shadows are those of the lowest level. The objects stay as they are.
const {taps,air,steps,probes}=detail.eco
export const lighter=(level,settings)=>({...level,...simple(settings,'haze')&&{air,steps,probes},...simple(settings,'shadows')&&{taps}})
