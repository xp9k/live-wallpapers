// The weather is one number, from sunshine to a storm: the states below stand in a row and pass into
// each other. Nothing here knows the video card, both versions of the scene follow the same weather.
export const kinds=Object.freeze({sunny:0,overcast:1,shower:2,rain:3,storm:4})
const dice=(n,k)=>{const x=Math.sin(n*127.1+k*311.7)*43758.5453;return x-Math.floor(x)}
// cover: share of the sky under the grey deck, thick: how much light the deck swallows, wind and waves:
// factors of the settings, storm: lightning.
const states=[
  {cover:0,thick:0,rain:0,wind:1,waves:1,storm:0},
  {cover:1,thick:.12,rain:0,wind:1.1,waves:1.05,storm:0},
  {cover:1,thick:.38,rain:.35,wind:1.25,waves:1.15,storm:0},
  {cover:1,thick:.68,rain:.75,wind:1.6,waves:1.45,storm:0},
  {cover:1,thick:1,rain:1,wind:2.4,waves:2,storm:1}
]
// "changes": minutes and states of a round, the way between two of them is even and soft.
const round=[[0,0],[7,0],[9,1],[12,1],[14,0],[20,0],[22,1],[25,1],[26.5,2],[30,2],[31.5,3],[33,3],[35,4],[40,4],[42,3],[44,2],[47,1],[50,1],[52,0]]
const last=round[round.length-1][0]
// "random": every twenty minutes the clock draws a weather. Neighbours are alike, so that a storm grows out of
// rain, and the way from one state to the next takes three minutes. It hangs on the clock alone: it goes on
// after a new start, and two screens have the same weather.
const slot=1200,passing=180
const limits=[0.474,0.581,0.661,0.754]
function drawn(k){
  k%=100003
  const luck=(dice(k-1,5)+2*dice(k,5)+dice(k+1,5))/4
  return limits.filter(limit=>luck>limit).length
}
export function chance(seconds){
  const k=Math.floor(seconds/slot),from=drawn(k-1),to=drawn(k)
  const t=Math.max(0,Math.min(1,(seconds-(k+.35*dice(k%100003,8))*slot)/(passing*Math.max(1,Math.abs(to-from)))))
  return from+(to-from)*t*t*(3-2*t)
}
function wanted({weather},time,clock){
  if(weather==='random')return chance(clock())
  if(weather!=='changes')return kinds[weather]
  const minute=time/60%last,i=round.findIndex(([at])=>at>minute),[a,from]=round[i-1],[b,to]=round[i],t=(minute-a)/(b-a)
  return from+(to-from)*t*t*(3-2*t)
}
// Seconds from one state to the next: after a choice of the user, and for the random weather, which may have
// gone far while the scene stood still. Seconds until wet sand has dried.
const pace=1.2,patient=100,drying=50
// Storms do not blow or roll harder than the palm and the beach can bear.
const strongest={wind:2.6,waves:2}

// clock: seconds of the computer, for the random weather.
export function climate(settings,clock=()=>Date.now()/1000){
  // goal: where the level goes, quick: it is on its way there after a new choice.
  const now={level:0,goal:0,quick:false,wet:0}
  let chosen=settings.weather
  function show(){
    const i=Math.min(states.length-2,Math.floor(now.level)),t=now.level-i
    for(const name of Object.keys(states[0]))now[name]=states[i][name]+(states[i+1][name]-states[i][name])*t
    for(const name of ['wind','waves'])now[name]=Math.max(settings[name],Math.min(strongest[name],settings[name]*now[name]))
  }
  return {now,
    // At once, as if it had been like this for long. Tells whether anything has changed.
    leap(time){
      const level=wanted(settings,time,clock),before=[now.level,now.wet].join()
      now.level=now.goal=level
      now.quick=false
      chosen=settings.weather
      show()
      now.wet=Math.min(1,now.rain*2.5)
      return before!==[now.level,now.wet].join()
    },
    // ready: the clouds of the open sky are drawn. The deck does not break up before.
    step(time,dt,ready=true){
      now.goal=wanted(settings,time,clock)
      const level=!ready&&now.level>=1?Math.max(1,now.goal):now.goal,way=level-now.level
      // Only a choice of the user changes the weather quickly.
      if(settings.weather!==chosen){chosen=settings.weather;now.quick=true}
      if(Math.abs(now.goal-now.level)<.01)now.quick=false
      now.level+=Math.sign(way)*Math.min(Math.abs(way),dt/(now.quick||settings.weather!=='random'?pace:patient))
      show()
      const wet=Math.min(1,now.rain*2.5)
      now.wet=wet>now.wet?Math.min(wet,now.wet+dt/6):Math.max(wet,now.wet-dt/drying)
    }}
}

// Lightning. The same moment always has the same flash. Half of them stay inside the clouds, which light up
// softly. The others strike the sea, often twice in the same channel. Flashes are far apart: never more than
// two bright moments in a second.
const beat=8
export function lightning(time){
  const number=Math.floor(time/beat),own=k=>dice(number,k),age=time-(number+.1+.6*own(1))*beat
  const flash={number,age,power:0,channel:0,arms:0,side:0,far:5000,reach:900,bolt:false}
  if(own(0)>.7||age<0||age>1.6)return flash
  const again=own(2)<.6?age-.55-.15*own(3):-1
  // side: tangent of the angle to the right of the middle of the picture, far: metres.
  flash.side=-.62+1.1*own(4)
  flash.far=2100+3900*own(5)
  flash.bolt=own(6)<.55
  if(flash.bolt){
    const stroke=t=>t<0?0:.75*Math.exp(-t/.06)+.25*Math.exp(-t/.28)
    // The current runs on in the channel and flickers. The arms have no second stroke.
    const glow=t=>t<0?0:Math.exp(-t/.14)*(.82+.18*Math.cos(t*95))
    flash.power=stroke(age)+.6*stroke(again)
    flash.channel=Math.min(1,glow(age)+.75*glow(again))
    flash.arms=Math.exp(-age/.06)
  }else{
    const swell=t=>t<0?0:1.8*(1-Math.exp(-t/.045))*Math.exp(-t/.2)
    flash.power=.6*swell(age)+.45*swell(again)
    flash.reach=1900
    if(again>0)flash.side+=.24*(own(7)-.5)
  }
  return flash
}
