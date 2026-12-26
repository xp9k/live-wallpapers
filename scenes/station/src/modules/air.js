import {mist} from './air/mist.js'
import {beams} from './air/beams.js'
import {fireflies} from './air/fireflies.js'
import {litter} from './air/litter.js'

// What is in the air itself: mist, shafts of light, sparks, seeds and leaves, fireflies.
export async function air(world){
  return [...mist(world),...beams(world),...fireflies(world),litter(world)]
}
