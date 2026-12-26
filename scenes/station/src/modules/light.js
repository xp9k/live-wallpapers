import {project} from './layout.js'

// The light of the hour: where sun and moon stand, the colours of the sky, of the lamp and of the
// shade. The sun rises behind the viewer, goes round on the left and sets at the end of the valley,
// where the rails meet. The moon crosses the gap between the trees and the roof.
const rad=Math.PI/180,yaw=Math.atan(.33)
// hour, degrees to the right of the rails, degrees above the horizon
const way=[[5.7,-198,-4],[6,-195,0],[7.5,-168,17],[9.5,-142,38],[12,-114,55],[14,-98,48],[15.5,-66,33],[16.6,-19,18],[17.1,-7,11.8],[17.6,-2.6,6],[18,-1,2],[18.3,0,-1.2],[18.7,1,-5]]
// hour after noon of the evening before, pixel of the painting
const moonway=[[18.5,232,20],[21,276,52],[24,336,104],[27,392,166],[29.8,440,232]]

// Light of the painting itself, 14:00, is lamp .78 .72 .62 and dome .22 .28 .38: together 1.
// sky: zenith, high, low, rim at the horizon. cloud: lit, body, shade. haze: colour and thickness.
const hours=[
  {at:0,sky:['#071230','#10265a','#234a80','#4a78a4'],lamp:[.066,.108,.200],dome:[.020,.040,.094],haze:['#22416a',.55],cloud:['#9fbce0','#48648f','#1b3060']},
  {at:4.2,sky:['#081434','#142c60','#2b4f84','#5a80a8'],lamp:[.060,.098,.184],dome:[.021,.042,.096],haze:['#29476f',.62],cloud:['#93b0d6','#486290','#1d3260']},
  {at:5.1,sky:['#152a62','#30488c','#6c70a8','#b094ae'],lamp:[0,0,0],dome:[.050,.068,.138],haze:['#66699a',.72],cloud:['#c9a3bc','#7476a8','#33447c']},
  {at:5.7,sky:['#2c549e','#6680bf','#c79bbd','#f6bfa8'],lamp:[0,0,0],dome:[.150,.172,.268],haze:['#bd9ab8',.66],cloud:['#ffc4b4','#c596b8','#66699f']},
  {at:6.4,sky:['#4684cb','#86aedd','#ecc3c4','#ffdfb4'],lamp:[1.00,.52,.30],dome:[.172,.212,.312],haze:['#eac8c2',.66],cloud:['#ffe2c8','#eabcc0','#8d92c0']},
  {at:7.6,sky:['#3f93d6','#7fc0e6','#cde6e4','#fdf0d0'],lamp:[1.00,.76,.48],dome:[.200,.262,.368],haze:['#d3e6dc',.48],cloud:['#fff3dc','#e2dfe0','#93adcb']},
  {at:9.5,sky:['#3795dc','#66b8e2','#aadcec','#e8f2ea'],lamp:[.80,.71,.57],dome:[.220,.278,.378],haze:['#b9dbdf',.42],cloud:['#fffaee','#dfeaf0','#97b5cf']},
  {at:12,sky:['#2f93de','#54abde','#97d4ec','#e2f0f2'],lamp:[.82,.76,.67],dome:[.225,.285,.385],haze:['#a9d3e0',.34],cloud:['#fffef8','#dcebf2','#96b6cf']},
  {at:14,sky:['#3a98de','#54abde','#92d0e4','#e3edef'],lamp:[.78,.72,.62],dome:[.220,.280,.380],haze:['#a6cdd8',.34],cloud:['#fdfbf2','#dbe8ee','#9ab6cb']},
  {at:15.8,sky:['#3488d0','#62b0de','#b4d8dc','#f6e8c2'],lamp:[.88,.68,.44],dome:[.215,.262,.352],haze:['#c6d3c6',.38],cloud:['#fff4d8','#e6dcd2','#96a9c6']},
  {at:16.8,sky:['#3a76c0','#7da8d0','#f0cf9c','#ffd98a'],lamp:[1.10,.62,.25],dome:[.186,.226,.332],haze:['#ecc593',.46],cloud:['#ffe6ae','#eeb898','#8c8cb6']},
  {at:17.5,sky:['#3560ac','#8a88b8','#f79a62','#ffc452'],lamp:[1.12,.42,.11],dome:[.156,.172,.290],haze:['#ec9a6c',.56],cloud:['#ffbe66','#e8807a','#6f619c']},
  {at:18.1,sky:['#27478f','#7464a4','#ee7056','#ffa646'],lamp:[.46,.14,.05],dome:[.124,.128,.246],haze:['#c4707a',.62],cloud:['#ff8c62','#b9608c','#50498a']},
  {at:18.7,sky:['#1a3478','#48508f','#b66a86','#f29a72'],lamp:[0,0,0],dome:[.074,.090,.182],haze:['#7f628c',.64],cloud:['#d87888','#75558c','#353d74']},
  {at:19.5,sky:['#0f2256','#243f7c','#51659a','#a08298'],lamp:[.020,.034,.068],dome:[.036,.054,.120],haze:['#43507f',.60],cloud:['#8d90bc','#4b5a8c','#22336a']},
  {at:20.8,sky:['#081534','#122a60','#284f86','#527da6'],lamp:[.064,.104,.192],dome:[.021,.041,.096],haze:['#264670',.56],cloud:['#9dbade','#4a6692','#1d3262']},
]
const line=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
const colour=text=>[1,3,5].map(i=>line(parseInt(text.slice(i,i+2),16)/255))
for(const one of hours){
  one.sky=one.sky.map(colour)
  one.cloud=one.cloud.map(colour)
  one.haze=[colour(one.haze[0]),one.haze[1]]
}
hours.push({...hours[0],at:24})
export const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],t)):a+(b-a)*t
// A smooth curve through the points of a way (Catmull-Rom over uneven steps).
function along(list,x){
  const i=Math.max(1,Math.min(list.length-1,list.findIndex(p=>p[0]>=x)<0?list.length-1:list.findIndex(p=>p[0]>=x)))
  const [a,b]=[list[i-1],list[i]],w=b[0]-a[0],t=Math.max(0,Math.min(1,(x-a[0])/w)),u=1-t
  const slope=(n,k)=>{const p=list[Math.max(0,n-1)],q=list[Math.min(list.length-1,n+1)];return (q[k]-p[k])/(q[0]-p[0])}
  return [1,2].map(k=>(1+2*t)*u*u*a[k]+t*u*u*w*slope(i-1,k)+t*t*(3-2*t)*b[k]-t*t*u*w*slope(i,k))
}
const toward=(azimuth,height)=>[Math.sin(azimuth)*Math.cos(height),Math.sin(height),-Math.cos(azimuth)*Math.cos(height)]

export function light(hour,settings){
  hour=(hour%24+24)%24
  const i=hours.findIndex(one=>one.at>hour),a=hours[i-1],b=hours[i],t=(hour-a.at)/(b.at-a.at)
  const now=Object.fromEntries(['sky','lamp','dome','haze','cloud'].map(key=>[key,mix(a[key],b[key],t)]))
  // Sun: unit vector, pixel (far outside while it is behind the viewer), and how much of it is up.
  const [azimuth,height]=along(way,hour),sun=toward(azimuth*rad,height*rad)
  const before=sun[0]*Math.sin(yaw)-sun[2]*Math.cos(yaw)
  const sunAt=before>.15?project(sun[0]*1e6,sun[1]*1e6,sun[2]*1e6).slice(0,2):[-9000,-9000]
  const up=smooth(-1,1,height)*(hour>5.6&&hour<18.8?1:0)
  const late=hour<12?hour+24:hour,moonAt=along(moonway,late)
  const side=Math.atan((moonAt[0]-640)/1000),moon=toward(yaw+side,Math.atan((397-moonAt[1])/1000*Math.cos(side)))
  const moonUp=smooth(18.7,20.2,late)*(1-smooth(28.4,29.5,late))
  const solar=hour>5.4&&hour<18.75
  const day=smooth(5.6,7.4,hour)*(1-smooth(16.9,18.5,hour)),night=smooth(18.6,20.2,late)*(1-smooth(28.4,29.6,late))
  const gold=smooth(15.4,17.2,hour)*(1-smooth(17.9,18.7,hour))+smooth(5.8,6.4,hour)*(1-smooth(7,8.4,hour))
  const twilight=smooth(17.9,18.6,hour)*(1-smooth(19,20.4,hour))+smooth(4.4,5.3,hour)*(1-smooth(5.9,6.6,hour))
  return {hour,sun,sunAt,sunUp:up,moon,moonAt,moonUp,solar,skies:now.sky,clouds:now.cloud,
    // Uniforms of common.glsl.
    toLamp:solar?sun:moon,lampTone:now.lamp,domeTone:now.dome,hazeTone:now.haze[0],haze:now.haze[1],phase:[day,gold,twilight,night],bright:settings.light}
}
// Brightness of the still picture, which was taken by day.
export const brightness=hour=>{const {phase:[day,gold,twilight]}=light(hour,{light:1});return .22+.78*Math.min(1,day+.55*gold+.3*twilight)}
