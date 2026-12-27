import {sky} from './sky.js'
import {plates} from './plates.js'
import {lights} from './lights.js'
import {garland} from './garland.js'
import {snow} from './snow.js'

// Layers from the back to the front, by their order:
//   0 sky, 10 far plate (mountains, castle), 14 snow behind the courtyard, 20 middle plate (hall,
//   gallery, courtyard), 24 snow of the courtyard, 30 fir, 32 its lights, 34 lantern strings,
//   36 snow before the fir, 40 front plate (piers, stone gargoyles), 44 near snow, 48 drifting snow and squalls
export const parts={sky,plates,lights,garland,snow}
