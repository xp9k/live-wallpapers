import {view} from './layout.js'

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// Where the sun crosses the reference picture: hour and x in shares of the width. It rises over
// the sea on the left, is high above the frame from nine to three, passes behind the crown of
// the palm at four and stands at five where the photo has it. Midday light comes from the
// right, so that the shadow of the palm falls on the sand in the picture.
const course=[[5,.1],[6,.19],[8,.36],[10,.74],[12,1.1],[14,1.05],[15,.9],[16,.7],[17,.5],[18,.44],[19,.4],[20,.37]]
function across(hour){
  const i=Math.max(1,Math.min(course.length-3,course.findIndex(([h])=>h>hour)-1))
  const [[a,p],[b,q],[c,r],[d,s]]=course.slice(i-1,i+3),t=Math.max(0,Math.min(1,(hour-b)/(c-b)))
  const m=(r-p)/(c-a)*(c-b),n=(s-q)/(d-b)*(c-b)
  return (2*t**3-3*t*t+1)*q+(t**3-2*t*t+t)*m+(3*t*t-2*t**3)*r+(t**3-t*t)*n
}
// Unit vector to a body: x in shares of the picture, height in degrees.
function towards(x,height,{left,width}){
  // A narrow screen keeps the body between its edges.
  const seen=left+x*width*(.72+.28*smooth(.36,.8,width))
  const azimuth=Math.atan((seen-.5)*view.width/view.focal),e=height*Math.PI/180
  return [Math.sin(azimuth)*Math.cos(e),Math.sin(e),-Math.cos(azimuth)*Math.cos(e)]
}
// One sky for both versions of the scene. Sunrise 6:00, sunset 18:00, the moon is up from
// 19:10 to 4:50, when the glow of the sun has gone. Heights are in degrees, powers and phases are 0..1. lamp is the body that
// casts the shadows; the change from sun to moon happens while both are down.
export function heavens(hour,frame={left:0,width:1}){
  const solar=Math.cos((hour-12)*Math.PI/12),height=solar*(.6+48*Math.abs(solar))
  const angle=(hour>12?hour-24:hour)*Math.PI/(9+2/3),rise=11.1*Math.cos(Math.max(-Math.PI,Math.min(Math.PI,angle)))
  const sun={to:towards(across(Math.max(5,Math.min(19,hour))),height,frame),height,power:smooth(-.9,1.4,height)}
  const moon={to:towards(.445+.255*Math.sin(angle),rise,frame),height:rise,power:smooth(-.4,2.4,rise)*(1-smooth(-7,-2,height))}
  return {sun,moon,lamp:height>-1.2?sun:moon,solar:height>-1.2,
    day:smooth(-1,14,height),gold:smooth(-5,1.5,height)*(1-smooth(7,20,height)),
    twilight:smooth(-14,-4,height)*(1-smooth(-2,3,height)),night:1-smooth(-14,-5,height)}
}
