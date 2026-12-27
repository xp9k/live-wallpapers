import {lens,eye,view} from './layout.js'

// The light of the hour on a clear or snowy winter day: where sun and moon stand, the colours of the
// sky, of the lamp, of the shade and of the air. Natural colours, as a camera with fixed white balance
// sees them. A pure function of the hour and the settings, without a jump anywhere.
const rad=Math.PI/180,{sin,cos,PI}=Math
export const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],t)):a+(b-a)*t
const grey=c=>.2126*c[0]+.7152*c[1]+.0722*c[2]
// azimuth: 0 straight ahead, to the right positive, PI behind the viewer.
const toward=(azimuth,height)=>[sin(azimuth)*cos(height),sin(height),-cos(azimuth)*cos(height)]

// The sun goes a true way over the sky, low as at latitude 57 in late December, a little higher for the
// sake of the shadows: 17 degrees at noon. It rises on the left at 7:20, stands behind the viewer at
// noon, behind the right shoulder at 14:00, and sets on the right at 17:10. The turn is stretched, so
// that it begins and ends beside the castle.
const noon=12.25,stretch=1.36,tilt=-7.15*rad
function sunny(hour){
  const turn=(hour-noon)*15*rad,height=Math.asin(-.1136+.406*cos(turn))
  // Azimuth from the south; below the horizon it goes on through the north, which lies ahead.
  const south=Math.atan2(cos(tilt)*sin(turn),.0508+.9055*cos(turn))
  const wide=south*(stretch+(1-stretch)*smooth(1.75,PI,Math.abs(south)))
  return {azimuth:PI-wide,height}
}
// The moon crosses the sky before the viewer from the left to the right, highest soon after midnight.
function moony(hour){
  const turn=(hour-24.2)*15*rad
  return {azimuth:(-3+30*sin(turn))*rad,height:(8.1+18.9*cos(turn))*rad}
}
const at=({azimuth,height})=>toward(azimuth,height)
// Hours of the sixteen masks of shade: twelve of the sun, four of the moon. Neighbours stand 15 to 20
// degrees apart, so that a mixed shadow does not look double.
const suns=[7.5,8.5,9.5,10.25,11,11.75,12.5,13.25,14,15,16,17],moons=[19.5,22.5,25.5,28.5]
export const stations=[...suns.map(hour=>at(sunny(hour))),...moons.map(hour=>at(moony(hour)))]

// sky: at 31, 16, 6 and 0 degrees above the horizon, as on the screen. sun: light of the sun, dome: of
// the sky from above, side: glow of the sky beside the sun when it is low. haze: colour of far air and
// its thickness. high: light of the sun up at the clouds, soft: light of the sky on them.
const hours=[
  {at:0,sky:['#0a101d','#0f1828','#172234','#212d3f'],sun:[0,0,0],dome:[.049,.064,.094],side:[0,0,0],haze:['#1c2737',.15],high:[0,0,0],soft:[.0085,.0115,.0175]},
  {at:5,sky:['#0b1120','#11192b','#1a2638','#253143'],sun:[0,0,0],dome:[.050,.065,.095],side:[0,0,0],haze:['#202b3c',.18],high:[0,0,0],soft:[.0095,.013,.0195]},
  {at:6.1,sky:['#1c2940','#2a3a53','#445368','#65707c'],sun:[0,0,0],dome:[.062,.076,.105],side:[.010,.008,.007],haze:['#465467',.24],high:[.03,.018,.014],soft:[.038,.047,.065]},
  {at:6.8,sky:['#3e5170','#566b87','#7f8c9a','#aba39b'],sun:[0,0,0],dome:[.135,.158,.205],side:[.050,.034,.024],haze:['#7a8794',.26],high:[.24,.155,.115],soft:[.125,.148,.190]},
  {at:7.3,sky:['#5d7596','#7b90ab','#a8b1ba','#d2bfae'],sun:[.12,.066,.040],dome:[.225,.258,.322],side:[.100,.068,.046],haze:['#a5aeb7',.26],high:[.66,.46,.34],soft:[.225,.262,.325]},
  {at:7.9,sky:['#6f8bae','#90a6c0','#bcc5cd','#dfcfbf'],sun:[.86,.55,.36],dome:[.282,.322,.396],side:[.105,.078,.056],haze:['#b9c2ca',.24],high:[1.00,.76,.58],soft:[.300,.345,.418]},
  {at:9,sky:['#7694b8','#99b0c9','#c5d0d9','#e0dad0'],sun:[1.46,1.15,.90],dome:[.318,.361,.436],side:[.060,.050,.040],haze:['#c2ccd4',.24],high:[1.12,.98,.84],soft:[.355,.402,.475]},
  {at:11,sky:['#7495bb','#9ab3cd','#c6d2dc','#dee0df'],sun:[1.72,1.52,1.30],dome:[.345,.388,.462],side:[.020,.018,.015],haze:['#c3ced7',.21],high:[1.16,1.08,.98],soft:[.385,.435,.505]},
  {at:12.5,sky:['#7395bb','#9ab4ce','#c6d3dd','#dfe1e0'],sun:[1.76,1.59,1.38],dome:[.350,.394,.468],side:[.014,.013,.011],haze:['#c4cfd8',.20],high:[1.18,1.11,1.02],soft:[.392,.442,.512]},
  {at:14,sky:['#7293b8','#98b1ca','#c6d1da','#dfdfda'],sun:[1.72,1.51,1.27],dome:[.342,.384,.456],side:[.024,.021,.016],haze:['#c3cdd5',.21],high:[1.17,1.08,.96],soft:[.385,.432,.498]},
  {at:15.3,sky:['#6e8db0','#93a9c0','#c3cad0','#dfd6c8'],sun:[1.56,1.24,.94],dome:[.312,.350,.418],side:[.064,.051,.037],haze:['#bfc6cb',.18],high:[1.14,.98,.80],soft:[.345,.388,.450]},
  {at:16.4,sky:['#61799a','#8396ae','#b5b8bc','#dcc6ad'],sun:[.98,.64,.40],dome:[.250,.282,.345],side:[.120,.084,.054],haze:['#afb4b9',.25],high:[1.04,.76,.52],soft:[.262,.298,.355]},
  {at:17,sky:['#4e6382','#6d7e96','#9ea1a8','#d0b096'],sun:[.42,.225,.120],dome:[.182,.208,.262],side:[.122,.077,.046],haze:['#959ba4',.26],high:[.70,.46,.32],soft:[.178,.206,.256]},
  {at:17.5,sky:['#384a67','#53647c','#7f858f','#b39a86'],sun:[0,0,0],dome:[.120,.140,.186],side:[.070,.046,.031],haze:['#757e8a',.26],high:[.29,.185,.140],soft:[.108,.128,.168]},
  {at:18.2,sky:['#202d46','#33435b','#526072','#757a80'],sun:[0,0,0],dome:[.068,.083,.117],side:[.018,.014,.012],haze:['#4d5a6b',.24],high:[.05,.030,.024],soft:[.044,.055,.077]},
  {at:19.1,sky:['#101828','#18243a','#263448','#374557'],sun:[0,0,0],dome:[.053,.068,.100],side:[.002,.002,.002],haze:['#263345',.18],high:[0,0,0],soft:[.0145,.0185,.028]},
  {at:20.3,sky:['#0a101d','#0f1828','#172234','#212d3f'],sun:[0,0,0],dome:[.049,.064,.094],side:[0,0,0],haze:['#1c2737',.15],high:[0,0,0],soft:[.0085,.0115,.0175]},
]
// A colour of the screen -> the light that toScreen() of common.glsl shows as this colour.
const line=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
const back=v=>{const y=v<.45?v:.45-.55*Math.log(1-(v-.45)/.55);return (y+Math.sqrt(y*y+.01*y))/2}
const colour=text=>[1,3,5].map(i=>back(line(parseInt(text.slice(i,i+2),16)/255)))
for(const one of hours){
  one.sky=one.sky.map(colour)
  one.haze=[colour(one.haze[0]),one.haze[1]]
}
hours.push({...hours[0],at:24})
const moonlight=[.132,.174,.248]     // on the ground, for an eye that is used to the night

// How thick the snow falls, and how much of the sky the clouds hide by themselves.
export const falls={none:0,light:.08,some:.2,heavy:.46,blizzard:.74,storm:1}
const covers={none:0,few:.02,some:.06,many:.2,most:.5}

export function light(hour,settings){
  hour=(hour%24+24)%24
  const i=hours.findIndex(one=>one.at>hour),a=hours[i-1],b=hours[i],t=(hour-a.at)/(b.at-a.at)
  const now={}
  for(const key of ['sky','sun','dome','side','haze','high','soft'])now[key]=mix(a[key],b[key],t)
  const s=sunny(hour),m=moony(hour),sun=at(s),moon=at(m),late=hour<12?hour+24:hour
  // Point of the painting; far outside of it while the thing stands beside or behind the viewer.
  const seen=v=>{const deep=Math.max(-v[2],.09);return [view.width/2+lens*v[0]/deep,view.horizon-lens*v[1]/deep]}
  const sunUp=smooth(-1.5,1.5,s.height/rad),moonUp=smooth(17.9,19.3,late)*(1-smooth(29,30.3,late))
  // The lamp of the sky changes from the one to the other in the dusk, when both give nothing.
  const solar=hour>6.7&&hour<17.7
  const storm=settings.storm??falls[settings.snowfall]??0,veil=smooth(.1,.68,storm),cover=1-(1-veil)*(1-(covers[settings.clouds]??0))
  let lampTone=solar?now.sun:moonlight.map(v=>v*moonUp)
  // Under clouds the lamp fades, and its light comes from everywhere, grey.
  const whole=grey(now.dome)+.27*grey(lampTone),dark=1-smooth(.10,.34,whole)
  const flat=mix([.97,1,1.045],[.86,1,1.24],dark).map(v=>v*whole*mix(.86,1.12,dark))
  const domeTone=mix(now.dome,flat,cover),side=now.side.map(v=>v*(1-cover))
  lampTone=lampTone.map(v=>v*(1-cover))
  const snowTone=domeTone.map((v,k)=>.72*(.86*v+.55*lampTone[k]*Math.max(0,(solar?sun:moon)[1])))
  // Falling snow is as bright as the light that is in it.
  const white=domeTone.map((v,k)=>(v+.12*lampTone[k])*mix(.80,.98,dark)),thick=smooth(0,.35,storm)
  const hazeTone=mix(now.haze[0],white,thick),haze=now.haze[1]+16.6*storm**2.4
  const skies=now.sky.map((c,n)=>mix(c,white.map(v=>v*[.82,.96,1,1][n]),veil))
  // Clouds stand in the light of both lamps, the moon and the sun below the horizon.
  const lit=(1-.75*cover)*(1-veil)**1.5,high=now.high.map(v=>v*lit),moonHigh=moonlight.map(v=>v*moonUp*lit*1.25),soft=mix(now.soft,white.map(v=>v*.62),veil)
  const evening=smooth(16,17,hour),morning=1-smooth(7.5,8.5,hour)
  const warm=Math.max(evening,morning,smooth(.3,.7,storm))
  // Shade: two neighbouring masks and the share of the second one.
  const list=solar?suns:moons,first=solar?0:suns.length,when=solar?hour:late
  let n=0
  while(n<list.length-2&&when>=list[n+1])n++
  const masks=[first+n,first+n+1,smooth(.08,.92,(when-list[n])/(list[n+1]-list[n])),0]
  const day=smooth(6.9,8.2,hour)*(1-smooth(16.4,17.5,hour)),night=smooth(18,19.4,late)*(1-smooth(28.9,30.2,late))
  const gold=smooth(15,16.4,hour)*(1-smooth(17,17.7,hour))+smooth(6.9,7.4,hour)*(1-smooth(8.2,9.6,hour))
  const twilight=smooth(16.9,17.6,hour)*(1-smooth(18.3,19.5,hour))+smooth(5.1,6.2,hour)*(1-smooth(7,7.8,hour))
  return {hour,sun,sunAt:seen(sun),sunUp,moon,moonAt:seen(moon),moonUp,solar,skies,clouds:[high,soft],moonHigh,veil,cover,masks,
    // Uniforms of common.glsl.
    toLamp:solar?sun:moon,lampTone,domeTone,snowTone,sideTone:side,toSide:[sin(s.azimuth),0,-cos(s.azimuth)],hazeTone,haze,
    warm,festive:.25+.75*warm,storm,phase:[day,gold,twilight,night],bright:settings.light}
}
// Brightness of the still picture, which was taken by day.
export const brightness=hour=>{const {phase:[day,gold,twilight]}=light(hour,{light:1});return .24+.76*Math.min(1,day+.5*gold+.3*twilight)}
