import {view} from './layout.js'

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// Unit vector to a body: x in shares of the picture, height in degrees.
function towards(x,height,{left,width}){
  // A narrow screen keeps the body between its edges.
  const seen=left+x*width*(.72+.28*smooth(.36,.8,width))
  const azimuth=Math.atan((seen-.5)*view.width/view.focal),e=height*Math.PI/180
  return [Math.sin(azimuth)*Math.cos(e),Math.sin(e),-Math.cos(azimuth)*Math.cos(e)]
}
// The sun goes round on one circle, as in nature: it sets over the sea to the left of the middle,
// where the photo has it, rises on the opposite side, over the land behind the viewer, and at noon
// stands highest on the right, so that the shadow of the palm falls into the picture. It only
// lingers near the horizon: the height comes from the hour, the azimuth from the height.
const noon=48.6,sunset=.44
function round(hour,height,frame){
  const [x,,z]=towards(sunset,0,frame),set=Math.atan2(x,-z),e=height*Math.PI/180
  const way=Math.asin(Math.max(-1,Math.min(1,Math.tan(e)/Math.tan(noon*Math.PI/180))))
  const azimuth=hour<12?set+Math.PI-way:set+way
  return [Math.sin(azimuth)*Math.cos(e),Math.sin(e),-Math.cos(azimuth)*Math.cos(e)]
}
// One sky for both versions of the scene. Sunrise 6:00, sunset 18:00, the moon is up from
// 19:10 to 4:50, when the glow of the sun has gone. Heights are in degrees, powers and phases are 0..1. lamp is the body that
// casts the shadows; the change from sun to moon happens while both are down.
export function heavens(hour,frame={left:0,width:1}){
  const solar=Math.cos((hour-12)*Math.PI/12),height=solar*(.6+(noon-.6)*Math.abs(solar))
  const angle=(hour>12?hour-24:hour)*Math.PI/(9+2/3),rise=11.1*Math.cos(Math.max(-Math.PI,Math.min(Math.PI,angle)))
  const sun={to:round(hour,height,frame),height,power:smooth(-.9,1.4,height)}
  const moon={to:towards(.445+.255*Math.sin(angle),rise,frame),height:rise,power:smooth(-.4,2.4,rise)*(1-smooth(-7,-2,height))}
  return {sun,moon,lamp:height>-1.2?sun:moon,solar:height>-1.2,
    day:smooth(-1,14,height),gold:smooth(-5,1.5,height)*(1-smooth(7,20,height)),
    twilight:smooth(-14,-4,height)*(1-smooth(-2,3,height)),night:1-smooth(-14,-5,height)}
}
