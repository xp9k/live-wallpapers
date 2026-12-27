// Everything on the picture is measured in points of the picture, 1280 x 720, y down.
export const view={width:1280,height:720,focus:.5,horizon:492}

// The part of the picture that a screen of another shape shows, in shares of its size.
export function crop(width,height){
  const aspect=width/height/(view.width/view.height),w=Math.min(1,aspect),h=Math.min(1,1/aspect),level=view.horizon/view.height
  return [view.focus*(1-w),Math.max(0,Math.min(1-h,level-.62*h)),w,h]
}

// The lens looks straight along -z and is shifted upwards: walls stay upright. Metres: x to the
// right, y up from the snow of the courtyard, z towards the viewer, the eye at (0, eye, 0).
export const lens=820,eye=2.3
// World point -> point of the picture and distance along the axis of the lens.
export function project(x,y,z){
  return [640+lens*x/-z,view.horizon-lens*(y-eye)/-z,-z]
}
// Distance <-> value 0..1 of the depth plates: 0 at 3 m, 1 at 3000 m, even steps of the logarithm.
export const near=3,far=3000
export const depthOf=d=>Math.log(d/near)/Math.log(far/near)
