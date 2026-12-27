// The model of Winter Castle, our own design. It is seen from one point only (src/modules/layout.js)
// and drawn once into the plates of the picture. castle/plan.js says where everything stands.
// For the renderer: joints of the masonry, panes, seams of the copper and all snow are geometry, the skins
// need not draw them. Attribute "tint" (one number per corner, about -1..1) says how much a stone, a
// sheet of copper or a pane differs from its neighbours; it may be ignored.
import {greatHall} from './castle/hall.js'
import {arcades} from './castle/gallery.js'
import {towers} from './castle/towers.js'
import {courtyard} from './castle/court.js'
import {background} from './castle/land.js'
import {frame} from './castle/front.js'

// only: names of parts, for a quick look at them.
export function castle(THREE,{only}={}){
  const lamps=[],far=new THREE.Group(),middle=new THREE.Group(),front=new THREE.Group(),strings=[],clock={at:[0,0,0],radius:1,normal:[0,0,1]}
  const add=(plate,name,make)=>{if(!only||only.includes(name))plate.add(make(lamps,{strings,clock}).group(THREE,name))}
  add(far,'land',background)
  add(far,'towers',towers)
  add(middle,'gallery',arcades)
  add(middle,'hall',greatHall)
  add(middle,'court',courtyard)
  add(front,'front',frame)
  return {far,middle,front,lamps,strings,clock}
}
