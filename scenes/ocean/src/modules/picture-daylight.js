import {smoothstep} from './picture-vector.js'

// Sun and moon of a fixed tropical equinox at an hour. behind: hours that the moon follows the sun, 12 for the
// full moon, which shines all night opposite the sun.
export function daylight(hour,behind=12){
  const phase=(hour-12)*Math.PI/12,late=phase-behind*Math.PI/12
  const altitude=Math.cos(phase),height=Math.cos(late)
  const smooth=(a,b)=>smoothstep(altitude,a,b)
  const day=smooth(-.073,.63)
  const gold=smooth(-.09,.075)*(1-smooth(.09,.55))
  const twilight=smooth(-.25,-.053)*(1-smooth(-.035,.13))
  const moon=Math.sqrt(Math.max(0,height))*(1-smooth(-.45,-.29))*(.5-.5*Math.cos(behind*Math.PI/12))**.6
  const dusk=Math.sin(phase),sun=smooth(-.29,-.25)
  return {
    altitude,
    cycle:[day,gold,twilight,moon],
    direct:smooth(-.015,.15)*(.53+.47*smooth(.02,.85)),
    // Keep twilight on the sunset side until the sky has darkened.
    sourceAngle:[.62*(dusk*sun+Math.sin(late)*(1-sun)),.325+.206*(Math.abs(altitude)*sun+Math.abs(height)*(1-sun))],
    sunTint:[1+.62*gold+.29*twilight,.985-(.27+.076*dusk)*gold-.15*twilight,.93-.61*gold-.19*twilight]
  }
}
