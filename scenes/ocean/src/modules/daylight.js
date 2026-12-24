import {smoothstep} from './vector.js'

// Sun and moon of a fixed tropical equinox at an hour, for both versions of the scene.
export function daylight(hour){
  const phase=(hour-12)*Math.PI/12
  const altitude=Math.cos(phase)
  const smooth=(a,b)=>smoothstep(altitude,a,b)
  const day=smooth(-.073,.63)
  const gold=smooth(-.09,.075)*(1-smooth(.09,.55))
  const twilight=smooth(-.25,-.053)*(1-smooth(-.035,.13))
  const moon=Math.sqrt(Math.max(0,-altitude))*(1-smooth(-.45,-.29))
  const dusk=Math.sin(phase)
  return {
    altitude,
    cycle:[day,gold,twilight,moon],
    direct:smooth(-.015,.15)*(.53+.47*smooth(.02,.85)),
    // Keep twilight on the sunset side until the sky has darkened.
    sourceAngle:[.62*dusk*(2*smooth(-.29,-.25)-1),.325+.206*Math.abs(altitude)],
    sunTint:[1+.62*gold+.29*twilight,.985-(.27+.076*dusk)*gold-.15*twilight,.93-.61*gold-.19*twilight]
  }
}
