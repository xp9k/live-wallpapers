// Everything that depends on the hour, the date and the time of the animation, as uniforms of
// room.frag.
const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
// Smooth noise in time, 0..1.
function noise(x){
  const i=Math.floor(x),f=x-i,u=f*f*(3-2*f)
  return hash(i)*(1-u)+hash(i+1)*u
}
// The sun of 31 December at 55.75 N, noon at 12:30. Degrees above the horizon.
function elevation(hour){
  const rad=Math.PI/180,north=55.75*rad,tilt=-23.05*rad,angle=(hour-12.5)*15*rad
  return Math.asin(Math.sin(north)*Math.sin(tilt)+Math.cos(north)*Math.cos(tilt)*Math.cos(angle))/rad
}
// Daylight in the room and whether the residents are up (6:45 to 23:30), each 0..1.
const daylight=hour=>smooth(-5,6,elevation(hour))
const awake=hour=>smooth(6.6,6.75,hour)*(1-smooth(23.4,23.55,hour))
// The still picture was taken in the evening: only the night is darker.
export const brightness=hour=>1-.4*(1-daylight(hour%24))*(1-awake(hour%24))

export function light(hour,time,date,{light,snow,tv,twinkle}){
  hour%=24
  const sun=elevation(hour),day=daylight(hour)
  // The ceiling light is on while somebody is up and it is dark. The floor lamp, the garland, the
  // star and the candles burn whenever it is dark, the TV set always.
  const dark=1-smooth(.25,.75,day)
  // Old antenna: a calm picture, now and then torn lines and, about twice a minute, a short loss
  // of signal.
  const slot=Math.floor(time/31),lost=slot*31+4+hash(slot)*20,length=1.2+hash(slot+9)*2.2
  const burst=smooth(lost,lost+.15,time)*(1-smooth(lost+length,lost+length+.3,time))
  const tear=Math.pow(noise(time*.7),6)*2.5+burst
  const turn=Math.floor(time/47),rolls=turn*47+10+hash(turn+3)*25
  const roll=time>rolls&&time<rolls+2.4?smooth(rolls,rolls+2.4,time):0
  const year=date.getFullYear(),minutes=hour%1
  return {
    uDay:day,uView:smooth(-6.5,3,sun),uDeep:smooth(-9,-17,sun),uWarm:Math.exp(-Math.pow((sun+1.5)/3.2,2)),
    uFill:awake(hour)*dark,uLamp:dark,uTree:dark,uCandle:dark,uTV:1,
    uTVLevel:.92+.06*noise(time*3.1)+.05*burst*tv,uTVBurst:Math.min(1,burst*tv),uTVTear:Math.min(1.5,tear*tv),
    uTVRoll:roll*Math.min(1,tv),uTVNoise:tv,uFrame:Math.floor(time*25)%997,
    // Hands of the mantel clock, in turns.
    uClockH:hour%12/12,uClockM:minutes,
    // Wall calendar: the weekday of 1 January, counted from Monday, and today.
    uCalYear:year,uCalJan1:(new Date(year,0,1).getDay()+6)%7,uCalLeap:year%4===0&&(year%100!==0||year%400===0)?1:0,
    uCalMonth:date.getMonth(),uCalDay:date.getDate(),
    // A clock that runs for days would be too coarse for the falling snow: it starts anew every four hours.
    uSnow:snow,uTwinkle:twinkle,uLight:light,uTime:time%14400
  }
}
