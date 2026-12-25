// Metres. Y is up, y = 0 is the sand in front of the eye, the picture looks towards -Z. s below is
// the distance into the picture, s = -z. The mean sea level is above the reef, see medium.js.
// The lens looks level and is shifted up: upright things stay upright. width and height are those of
// the view one metre away on a 16:9 screen, horizon: share of the height above the level of the eye.
export const view={eye:[0,1.25,0],width:1.86,height:1.86*9/16,horizon:.615,focus:.5,near:.12,far:90}

// The part of the view that a screen of another shape shows, in shares of its size.
export function crop(width,height){
  const aspect=width/height/(16/9),w=Math.min(1,aspect),h=Math.min(1,1/aspect)
  return {left:view.focus*(1-w),top:view.horizon*(1-h),width:w,height:h}
}
// Where a point of the 16:9 picture (u to the right, v down, 0..1) lies at the distance s.
export const at=(u,v,s)=>[(u-.5)*view.width*s,view.eye[1]+(view.horizon-v)*view.height*s,-s]
// The part of the bottom that the maps of the reef cover: x from left to right, s from near to far.
export const area={left:-15,right:15,near:-2,far:34}
