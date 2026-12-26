import vertex from '../../shaders/air.mist.vert'
import fragment from '../../shaders/air.mist.frag'
import {period} from '../wind.js'
import {during} from '../birds/chance.js'

// Wisps of morning mist, each a stroke of a dry brush: at the foot of the forest, and low over the
// rails where the valley begins. A wisp drifts a little way, thins out and forms anew.
// x, y of the middle, half length, half height; seed, lives in a period, density, share of far haze.
const forest=[
  [352,364,88,10, .33,4,1,.7],[376,386,104,12, .74,3,1,.55],
  [452,371,140,10, .21,3,.9,.7],[424,391,150,12, .48,4,1,.5],[556,385,150,12, .08,3,.85,.5],[512,352,110,7, .66,4,.6,.75],[672,392,140,11, .39,3,.75,.5],[776,384,100,8, .85,4,.6,.5]
]
const rails=[
  [326,404,44,3.4, .27,4,.95,.5],[338,416,52,4.4, .69,3,.85,.45],[322,432,60,5.4, .11,4,.7,.4],
  [190,467,130,7, .52,3,.7,.35],[84,481,120,8, .95,4,.6,.35],[304,454,74,5.5, .44,3,.55,.35],[150,508,130,7, .18,4,.4,.3]
]
export function mist({stage}){
  const program=stage.program(vertex,fragment),sheets=[forest,rails].map(list=>stage.buffer(new Float32Array(list.flat()),[4,4])),own={air:[0,0,0,0]}
  // Thick at dawn, thin through the night.
  const amount=hour=>Math.max(during(hour,4.75,7.6,1.05),.45*during(hour,20.5,5.6,1.6))
  const draw=sheet=>values=>{
    own.air[0]=amount(values.hour)
    own.air[1]=values.breeze[1]/period%1
    if(own.air[0]<.02)return
    stage.use(program,values,own)
    stage.quads(sheet)
  }
  return [{order:28,draw:draw(sheets[0])},{order:35,draw:draw(sheets[1])}]
}
