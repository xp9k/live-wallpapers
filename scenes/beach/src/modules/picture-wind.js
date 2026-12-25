import {breeze,gust} from './wind.js'
import {palm} from './layout.js'

// The palm in the wind. Trunk and fronds are damped springs. The gusts of wind.js are slow for
// them, so that they simply follow; the eddies behind the leaves shake every frond at rates of its
// own. The steady answer of a spring to a sine is known, so any moment can be drawn at once.
const answer=(rate,own,damping)=>{
  const r=rate/own,a=1-r*r,b=2*damping*r
  return [1/Math.hypot(a,b),Math.atan2(b,a)]
}
const crown=[2318,505]
// Of each frond: its tip in the photo, the rate of its own swing, softness.
const fronds=[
  [1939,406,2.9,1],[2088,202,3.4,.8],[2425,37,3.9,.62],[2590,177,3.5,.78],[2720,328,2.8,.95],
  [2670,555,2.6,1.1],[2720,679,2.3,1.15],[2343,912,1.9,1.25],[1991,846,2.1,1.25],[1985,580,2.5,1.12]
].map(([x,y,own,soft],i)=>{
  const dx=x-crown[0],dy=y-crown[1],long=Math.hypot(dx,dy),phase=i*2.399963
  // The air moves to the right and to the viewer: it turns upright fronds clockwise and hanging ones
  // the other way.
  return {own,soft,side:-dy/long,out:dx/long,phase,
    eddies:[.83,1.31,2.17,3.11,4.27].map((rate,k)=>{
      const near=rate+((i*7+k*3)%5-2)*.05,[gain,lag]=answer(near,own,.17)
      return {rate:near,gain:gain*[.5,.55,.5,.32,.16][k],phase:phase*(k+1.7)-lag}
    })}
})
const swing=[[.71,.5,.4],[1.63,.62,1.9],[2.27,.24,3.3]].map(([rate,size,phase])=>{
  const [gain,lag]=answer(rate,1.71,.24)
  return {rate,size:size*gain,phase:phase-lag}
})
// turns: four numbers for each frond: angle, change of length, flutter, phase; sway: how far the crown
// has moved, photo pixels.
export function blow(turns,sway){
  const {x:wind,y:time}=breeze.value,push=wind*gust(palm.x,palm.z)
  // The force grows with the square of the speed; leaves that stream along the wind catch less of it.
  const force=push*push/(1+.35*push*push)
  let rock=0
  for(const {rate,size,phase} of swing)rock+=size*Math.sin(rate*time+phase)
  sway[0]=7*force+5.5*wind/(1+.3*wind)*push*rock
  sway[1]=Math.abs(sway[0])*.16
  fronds.forEach(({soft,side,out,phase,eddies},i)=>{
    let shake=0,deep=0
    for(const one of eddies){
      const a=one.rate*time+one.phase
      shake+=one.gain*Math.sin(a)
      deep+=one.gain*Math.sin(a+1.9)
    }
    const loud=push/(1+.35*wind)
    turns[i*4]=soft*(.075*force*(side+.35*out)+.036*loud*shake)
    turns[i*4+1]=soft*(-.016*force+.017*loud*deep)
    turns[i*4+2]=loud*(.55+.45*Math.abs(shake))+.35*force
    turns[i*4+3]=phase
  })
}
