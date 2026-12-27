import * as T from '../../../../build/libs/three/three.module.min.js'
import {sill as board,apron as skirt,opening} from './layout.js'
import {assembly,film,paintwork} from '../assets/models/joinery.js'

// The board passes through the wall inside the opening; in the room it runs past the casing.
const into=(outer,inner)=>(a,d)=>a<0?inner:outer
const planks=[
  {x:[1,0,0],a:[0,0,1],d:[0,1,0],
    outline:[[board.back,board.bottom],[-.001,board.bottom],[.001,board.bottom],[board.front,board.bottom,.0029],[board.front,0,.007],[.001,0],[-.001,0],[board.back,0,.003]],
    from:into(board.left,opening.left+.002),to:into(board.right,opening.right-.002),wear:.035,edge:.45,chips:1.2,curls:10,tone:[.62,.6],scars:[
      [2.93,.056,0,.04,.012,.28],[3.05,.06,-.02,.05,.012,.26],[2.22,.06,-.012,.035,.007,0.44],[2.12,.02,0,.05,.012,0.33],[2.62,.05,0,.04,.010,0.28]]},
  {x:[1,0,0],a:[0,1,0],d:[0,0,1],
    outline:[[skirt.bottom,-.002],[skirt.top+.002,-.002],[skirt.top+.002,skirt.front],[skirt.bottom,skirt.front,.004]],
    from:skirt.left,to:skirt.right,buried:1,wear:.035,edge:.4,chips:1.4,tone:[.5,.55],scars:[
      [2.41,-.172,.035,.065,.013,0.66],[2.57,-.135,.035,.06,.009,0.55],[2.72,-.155,.035,.05,.011,0.5],[2.47,-.10,.035,.02,.007,0.39],
      [2.78,-.09,.035,.018,.006,0.44],[2.2,-.15,.035,.03,.007,0.44],[2.98,-.185,.035,.06,.008,0.33]]}
]
export async function sill(world){
  const object=new T.Group(),maps=await film(world)
  return {object,refine:assembly(planks,await paintwork(world),object,maps.image)}
}
