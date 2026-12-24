// The cave in metres, measured from the reference picture (2720 x 1530 px).
// x to the right, y up from the trodden floor, z towards the viewer. The eye is at x=0, z=0 and
// looks along -z, which is SOUTH: east is on the left (-x), west on the right (+x).
// A floor point (x,0,z) is seen at u=1360+1848*x/-z, v=728+1848*1.57/-z.
export const view={width:2720,height:1530,focal:1848,horizon:728,eye:[0,1.57,0],focus:.5}

// Furniture frames: at = floor point of the origin, yaw = turn about y in radians (three.js
// rotation.y). Inside a frame every object has its own axes, described beside it.
const place=(x,z,ax,az)=>({at:[x,0,z],yaw:Math.atan2(-az,ax)})   // local +x points to (ax,az)

// Bed: origin at the near foot-end post, local +x to the head end, local -z... see size:
// the bed fills x 0..length and z -width..0 where local -z looks at the bookcase side.
// Its foot posts stand at world (-.469,-4.59) and (-.182,-6.007), the near head post at (-2.72,-5.05).
export const bed={foot:[[-.469,-4.59],[-.182,-6.007]],head:[[-2.72,-5.05],[-2.44,-6.46]],
  width:1.446,length:2.30,footHeight:.79,headPost:1.27,headArch:1.40,rail:[.26,.42],mattressTop:.60}
// Corners on the floor, in order: near front corner, front far, back far, back near.
export const nightstand={corners:[[-2.57,-4.41],[-2.40,-4.83],[-2.90,-5.05],[-3.07,-4.64]],height:.712}
export const bookcase={corners:[[-2.22,-7.28],[-1.83,-8.44],[-2.14,-8.55],[-2.53,-7.39]],height:2.15}
// Near left, near right, far right, far left.
export const rug=[[-2.294,-4.11],[-.892,-3.82],[-.683,-4.66],[-2.243,-4.985]]
// Legs: near, left, back, right. The top overhangs them by about 6 cm.
export const table={legs:[[1.422,-4.478],[1.25,-5.125],[2.20,-5.52],[2.40,-4.92]],height:.80}
// Feet of every chair: two under the back rest first, then the two at the front of the seat.
export const chairs=[
  {name:'left',back:[[.825,-5.01],[.911,-4.63]],front:[[1.358,-4.727],[1.263,-5.125]]},
  {name:'near',back:[[1.80,-4.11],[2.198,-4.204]],front:[[1.682,-4.53],[2.08,-4.63]]},
  {name:'far',back:[[1.543,-5.80],[1.943,-5.90]],front:[[1.577,-5.37],[2.035,-5.50]]},
  {name:'right',back:[[2.83,-5.08],[2.70,-5.52]],front:[[2.37,-4.98],[2.27,-5.40]]}]
export const chairHeight=.98,seatHeight=.46

// The collapse in the vault: sun, moon and sky come through it. The hole is an irregular oval,
// longer from east to west, with about .7 m of rock around it. Its south lip is the bright rock
// at the top edge of the picture; the hole itself is just above the frame.
export const skylight={center:[.15,4.7,-7.4],radius:[1.45,.85],throat:.7}
// Where the light may be blocked or bounce: the closed hollow lies within this box.
export const hollow={min:[-6,-.3,-12.5],max:[6,6.2,3]}
