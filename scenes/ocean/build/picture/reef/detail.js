// Scene detail for the quality levels Low, Medium, High and Ultra. Meshes finer than
// the picture itself only cost time: the GPU shades every sliver of a pixel separately.
export const detail=[
  {pixels:.8e6,samples:0,map:256,rays:112,steps:6,motes:300,fish:1,floor:[150,100],sea:[180,132],crown:36,farCrown:10,tentacle:[6,9],rings:[0,3,6,8],twigSides:[0,3,6]},
  {pixels:1.65e6,samples:0,map:384,rays:160,steps:10,motes:510,fish:1,floor:[240,160],sea:[270,198],crown:52,farCrown:14,tentacle:[8,13],rings:[0,2,4,6,7,8],twigSides:[0,2,4,6]},
  {pixels:3.8e6,samples:4,map:512,rays:222,steps:14,motes:710,fish:0,floor:[400,266],sea:[416,304],crown:72,farCrown:18,tentacle:[10,19]},
  {pixels:9e6,samples:4,map:768,rays:222,steps:18,motes:880,fish:0,floor:[400,266],sea:[416,304],crown:72,farCrown:18,tentacle:[10,19]}
]
// The settings of the user that make a level cheaper: simple water and its light on the ground are
// those of the lowest level.
const {map,rays,floor,sea}=detail[0]
export const lighter=(level,{edges,water})=>({...level,...edges==='plain'&&{samples:0},
  ...water==='simple'&&{map,rays,floor,sea}})
// Opaque objects are drawn from the camera to the back, so that hidden pixels of the
// sea and the floor are rejected by depth before their expensive shaders run.
export const order={corals:0,ledges:1,sea:2,floor:3}
