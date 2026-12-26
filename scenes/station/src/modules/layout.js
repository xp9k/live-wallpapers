// Everything on the picture is measured in pixels of the painting, 1280 x 720, y down.
export const view={width:1280,height:720,focus:.44,horizon:397}

// The part of the painting that a screen of another shape shows, in shares of its size.
export function crop(width,height){
  const aspect=width/height/(view.width/view.height),w=Math.min(1,aspect),h=Math.min(1,1/aspect),level=view.horizon/view.height
  return [view.focus*(1-w),Math.max(0,Math.min(1-h,level-.53*h)),w,h]
}

// The painting has a true perspective: a lens of 1000 px, turned to the right so that the rails
// meet at (310, 397), the eye 1.95 m above the rails. Metres: x to the right, y up from the top of
// the rails, z towards the viewer; the rails run along -z. Shadows and the size of things use it.
const yaw=Math.atan(.33),c=Math.cos(yaw),s=Math.sin(yaw),eye=1.95
// World point -> pixel and distance along the axis of the lens.
export function project(x,y,z){
  const depth=x*s-z*c
  return [640+1000*(x*c+z*s)/depth,view.horizon-1000*(y-eye)/depth,depth]
}
// Pixel -> the world point under it on a level y.
const ray=(px,py)=>{const side=(px-640)/1000;return [s+side*c,(view.horizon-py)/1000,side*s-c]}
export const onLevel=(px,py,y=0)=>{const [a,b,d]=ray(px,py),t=(y-eye)/b;return [a*t,y,d*t]}
// Pixels per metre for a thing that stands at a pixel of the ground or of the platform.
export const scaleAt=(py,level=0)=>(py-view.horizon)/(eye-level)

// Levels and edges in metres, measured on the painting.
export const ground=-.2,platform={top:.845}
export const shelter={front:3.45,rear:8.75,near:-9.3,far:-19}
// Does the sun reach a point beside or under the roof of the shelter?
export function sunny(x,y,z,lamp){
  if(lamp[1]<.02)return true
  const t=(4.5-y)/lamp[1],a=x+lamp[0]*t,b=z+lamp[2]*t
  return !(a>shelter.front&&a<shelter.rear&&b<shelter.near&&b>shelter.far)
}
