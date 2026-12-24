// The room in metres, measured from the original picture. x runs along the wall to the
// right, y up from the top of the sill, z from the wall into the room (outdoors: z<0).
export const view={width:3840,height:2160,focal:5365.28,horizon:1109.1,yaw:40.9143*Math.PI/180,
  eye:[0,.4534,2.3327],focus:.66}
// The hole in the wall. Its right reveal is visible, the left one is hidden by the wall.
export const opening={left:1.975,right:3.398,bottom:0,top:1.42,back:-.342}
// The casement hangs on its left stile inside the opening and stands ajar outwards.
// Sash coordinates: s along the sash from the hinge, y up, d towards the room.
export const sash={hinge:[1.993,0,-.098],angle:11.13*Math.PI/180,width:1.397,bottom:.004,top:1.40}
export const sill={left:1.70,right:3.62,front:.06,back:-.345,top:0,bottom:-.056}
export const apron={left:1.74,right:3.58,front:.035,top:-.056,bottom:-.194}
export const casing={width:.1,depth:.02}
// Curtains hang from a rod above the picture, in front of the sill. The outline is the
// cloth at rest: x range at the rod and at the hem.
export const rod={y:1.46,z:.115}
export const curtains={
  left:{top:[1.545,2.05],hem:[1.545,2.03]},
  right:{top:[3.04,3.50],hem:[3.09,3.56]}}
