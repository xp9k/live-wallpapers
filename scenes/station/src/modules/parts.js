import {sky} from './sky.js'
import {plates} from './plates.js'
import {leaves} from './leaves.js'
import {birds} from './birds.js'
import {animals} from './animals.js'
import {air} from './air.js'

// Layers from the back to the front, by their order:
//   0 sky, 10 far birds, 19 distant conifers, 20 back plate (hills, forest, trees), 20.5 table of colours for the leaves,
//   25 leaves of the back plate, 26 squirrel on the trunk, 27 far fireflies, 28 mist of the forest,
//   29 evening beams, 30 middle plate (ground, rails, platform, shelter, sign), 31 its lamp, 35 mist over
//   the rails, 50 front plate (ivy, grass, ferns), 55 its leaves, 55.5 blades, 56 morning beams, 57 animals,
//   60 near birds, bats, butterflies, 70 near fireflies, seeds and falling leaves, 71 sparks
export const parts={sky,plates,leaves,birds,animals,air}
