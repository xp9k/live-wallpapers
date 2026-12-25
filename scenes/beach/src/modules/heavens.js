import {defaults,moons} from './settings.js'

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const mix=(a,p,b,q)=>a.map((v,i)=>v*p+b[i]*q)
const noon=48.6,rad=Math.PI/180
const toward=(azimuth,height)=>[Math.sin(azimuth)*Math.cos(height),Math.sin(height),-Math.cos(azimuth)*Math.cos(height)]
// Everything in the sky goes round on circles about one axis, as at an equinox: up at the point of
// sunrise, highest a quarter of a turn to the left of it, down on the opposite side. Only near the
// horizon sun and moon linger. sunrise: degrees to the right of the middle of the picture, so 0 is
// straight out to sea and 180 behind the viewer. Gives a unit vector and the height in degrees.
function along(hour,sunrise){
  const c=Math.cos((hour-12)*Math.PI/12),height=c*(.6+(noon-.6)*Math.abs(c)),e=height*rad
  const way=Math.asin(Math.max(-1,Math.min(1,Math.tan(e)/Math.tan(noon*rad))))
  return {to:toward(sunrise*rad-((hour%24+24)%24<12?way:Math.PI-way),e),height}
}
// One sky for both versions of the scene. Sunrise 6:00, sunset 18:00. The moon follows the sun some
// hours later, by its phase, and shines when the glow of the sun has gone. Heights are in degrees,
// powers and phases are 0..1. lamp is the body that casts the shadows; the change from sun to moon
// happens while the sun is down and the moon does not shine yet. moon.lit: unit vector to the sun
// as the moon sees it, moon.seen: how clear its disc is, paler by day, moon.power: its light, which
// grows with the lit part. stars: rows of the matrix from the world to the turning dome of the stars.
export function heavens(hour,{sunrise,moon:phase}=defaults){
  const sun=along(hour,sunrise),{height}=sun,behind=moons[phase],turn=behind*Math.PI/12,moon=along(hour-behind,sunrise)
  const top=along(12,sunrise).to,set=along(18,sunrise).to,axis=cross(top,set),at=hour*Math.PI/12
  sun.power=smooth(-.9,1.4,height)
  moon.lit=mix(moon.to,Math.cos(turn),cross(axis,moon.to),Math.sin(turn))
  const risen=behind?smooth(-.4,2.4,moon.height):0,dusk=smooth(-7,-2,height)
  moon.seen=risen*(1-.6*dusk)
  moon.power=risen*(1-dusk)*(.5-.5*Math.cos(turn))**.6
  return {sun,moon,lamp:height>-1.2?sun:moon,solar:height>-1.2,stars:[mix(top,Math.cos(at),set,Math.sin(at)),mix(top,-Math.sin(at),set,Math.cos(at)),axis],
    day:smooth(-1,14,height),gold:smooth(-5,1.5,height)*(1-smooth(7,20,height)),
    twilight:smooth(-14,-4,height)*(1-smooth(-2,3,height)),night:1-smooth(-14,-5,height)}
}
