// Where everything stands. Metres of the picture, see src/modules/layout.js.
// The hall: its corner nearest to us, the turn of the long wall away from us, sizes.
export const hall={corner:[14.4,-29.4],turn:Math.atan2(.33,.944),length:20.6,width:10.4,eaves:8.4,ridge:14.6}
// Along the long wall (s, from the near corner) and out of it into the courtyard (o): a point of the plan.
export const hallAt=(s,o=0)=>{const a=Math.sin(hall.turn),b=Math.cos(hall.turn);return [hall.corner[0]-a*s-b*o,hall.corner[1]-b*s+a*o]}
// The gallery: lines of its arcade. The back wing runs along x, the left one from the corner towards us.
export const gallery={right:[8.6,-46.4],corner:[-24.2,-46.4],near:[-17.4,-19],depth:4.2,eaves:5.3,ridge:7.7,floor:.32}
export const fir={at:[-6.5,-24],clear:5}
export const fountain={at:[2.9,-26.4],radius:2.3}
export const lantern={at:[12.9,-111],foot:12,radius:5.3}
export const clockTower={at:[-7.6,-101],foot:11,half:4.3,turn:.2}
export const statues=[[-6.42,-11.4],[6.42,-11.4]]
export const piers=[[-8.16,-11],[8.32,-11]]
