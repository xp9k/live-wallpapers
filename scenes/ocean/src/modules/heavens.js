// Days between the new moon and a phase, as hours that the moon goes behind the sun.
export const moons=Object.freeze({new:0,young:3,half:6,large:9,full:12,waning:15,last:18,old:21})
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const mix=(a,p,b,q)=>a.map((v,i)=>v*p+b[i]*q)
// The sun comes up on the right, 70 degrees from the middle of the picture, and stands high before the eye at noon.
const noon=50,rad=Math.PI/180,sunrise=70*rad
const toward=(azimuth,height)=>[Math.sin(azimuth)*Math.cos(height),Math.sin(height),-Math.cos(azimuth)*Math.cos(height)]
// Everything in the sky goes round on circles about one axis, as at an equinox: up at the point of
// sunrise, highest a quarter of a turn to the left of it, down on the opposite side. Gives a unit vector
// and the height in degrees.
function along(hour){
  const c=Math.cos((hour-12)*Math.PI/12),height=c*(.6+(noon-.6)*Math.abs(c)),e=height*rad
  const way=Math.asin(Math.max(-1,Math.min(1,Math.tan(e)/Math.tan(noon*rad))))
  return {to:toward(sunrise-((hour%24+24)%24<12?way:Math.PI-way),e),height}
}
// The sky above the reef. Sunrise 6:00, sunset 18:00. The moon follows the sun some hours later, by its
// phase, and shines when the glow of the sun has gone. Heights are in degrees, powers and phases 0..1.
// lamp is the body that lights the reef; it changes while both are down.
export function heavens(hour,{moon:phase}){
  const sun=along(hour),{height}=sun,behind=moons[phase],turn=behind*Math.PI/12,moon=along(hour-behind)
  const axis=cross(along(12).to,along(18).to)
  sun.power=smooth(-.9,1.4,height)
  moon.lit=mix(moon.to,Math.cos(turn),cross(axis,moon.to),Math.sin(turn))
  const risen=behind?smooth(-.4,2.4,moon.height):0,dusk=smooth(-7,-2,height)
  moon.power=risen*(1-dusk)*(.5-.5*Math.cos(turn))**.6
  return {sun,moon,lamp:height>-1.2?sun:moon,solar:height>-1.2,
    day:smooth(-1,14,height),gold:smooth(-5,1.5,height)*(1-smooth(7,24,height)),
    twilight:smooth(-14,-4,height)*(1-smooth(-2,3,height)),night:1-smooth(-14,-5,height)}
}
