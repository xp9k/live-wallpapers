import {skylight} from './layout.js'
// An equinox day at 30 degrees north: sunrise 6:00, noon 12:00 (60 degrees high), sunset 18:00.
// The moon is full, so it stands opposite the sun and is highest at midnight.
const slope=30*Math.PI/180
// Direction to a body on the celestial equator at the given hour angle (0 = due south).
function towards(angle,out){
  const c=Math.cos(angle)
  return out.set(Math.sin(angle),c*Math.cos(slope),-c*Math.sin(slope))
}
export const sunAt=(hour,out)=>towards((hour-12)*Math.PI/12,out)
export const moonAt=(hour,out)=>towards(hour*Math.PI/12,out)

// The level at which the sky is cut out by the rim of the hole.
export const hole={at:[skylight.center[0],skylight.center[1]+skylight.throat/2,skylight.center[2]],radius:skylight.radius}

const {exp,max,min,pow,asin,PI}=Math
const smooth=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Light left after the way through the air, by the height of the body over the horizon.
function passed(sine,depths){
  const degrees=asin(sine)*180/PI
  if(degrees<-.8)return [0,0,0]
  const mass=1/(max(sine,0)+.15*pow(max(degrees,0)+3.885,-1.253))
  return depths.map(depth=>exp(-depth*mass)*smooth(degrees,-.8,2.5))
}
// Irradiance across the beam and radiance of the sky above the hole, before exposure.
// True full moonlight is 400000 times weaker than the sun; here 400 times, the eye does the rest.
const air=[.10,.165,.29]
export function sunlight(sine){return passed(sine,air).map((t,i)=>t*[1.4,1.37,1.35][i])}
export function moonlight(sine){return passed(sine,air).map((t,i)=>t*[.0014,.0020,.0037][i])}
export function skylightAt(sine){
  const degrees=asin(sine)*180/PI
  // Day, then twilight that falls ten times every 5.5 degrees, then the moonlit night with stars.
  const day=sine>0?.3+.7*pow(sine/.866,.6):.3*pow(10,degrees/5.5)
  const gold=smooth(degrees,-5,1)*(1-smooth(degrees,7,23)),blue=1-smooth(degrees,-6,1)
  const colour=[1.03+.27*gold-.63*blue,.89-.08*gold-.27*blue,.76-.22*gold+.44*blue]
  const night=.0042*pow(max(0,-sine),.7)+.0010
  return colour.map((c,i)=>1.4*day*c+night*[.42,.62,1.0][i])
}
