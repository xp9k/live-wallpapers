import {between,clamp,ease,chance} from './body.js'

// The day of an animal: steps one after the other, each a way into a pose and a stay in it. Time is cut
// into spans; the steps of a span come from a plan with seeded dice and depend on nothing but the span,
// the hour and the settings, so the same moment always gives the same picture, after a seek too.
//   plan(add, dice, hour, memory, settings) adds the next steps: add(pose, seconds of the way, seconds of
//   the stay, act, data). memory: time they begin, end of the span, clock (time -> hour).
// Who is always in the picture gives "close": time, the seconds before the end of a span in which
//   plan(add, dice, last step, memory, settings) brings it to where the next span begins, and whole, the acts that are never cut.
// Others stay away when a visit would not end in the span. memory.now: time at which the next step begins. "part" names the part of the day: a long stay ends with it.
// shift: seconds by which its spans begin earlier than those of others.
export function life(seed,plan,{span=600,shift=0,close,part}={}){
  const out={step:null,before:null,time:0}
  let steps=[],i=0
  // Plans of some spans are kept: others ask where somebody is going to be.
  const known=new Map()
  function plans(n,clock,settings){
    const hour=clock(n*span-shift),old=known.get(n)
    if(old&&Math.abs(hour-old.hour)<.02&&settings.animals===old.amount)return old.list
    known.delete(n)
    if(known.size>5)known.delete(known.keys().next().value)
    const list=make(n,clock,settings)
    known.set(n,{hour,amount:settings.animals,list})
    return list
  }
  function make(n,clock,settings){
    const list=[],memory={n,time:0,now:n*span-shift,end:(n+1)*span-shift,clock},last=memory.end-(close?close.time:0)
    let end=memory.now,count=0
    const dice=()=>chance(seed,n,count++)
    const add=(pose,move,stay,act='',data)=>{
      if(part&&stay>6&&!close.whole.includes(act)&&part(clock(end+move+stay))!==part(clock(end))){
        let a=0,b=move+stay
        for(let k=0;k<10;k++){const c=(a+b)/2;if(part(clock(end+c))===part(clock(end)))a=c;else b=c}
        stay=Math.max(2,b-move)
      }
      list.push({pose,move,stay,act,data,start:end,length:move+stay});end+=move+stay;memory.now=end
    }
    for(let guard=0;end<last-.001&&guard<500;guard++){
      const from=list.length
      memory.time=end
      plan(add,dice,clock(end),memory,settings)
      if(end<=last+.001)continue
      if(!close){list.length=from;end=memory.time;add('',0,memory.end-end,'away');break}
      while(list.length>1&&list[list.length-1].start>=last)list.pop()
      let one=list[list.length-1]
      if(!close.whole.includes(one.act))one.length=Math.max(one.move+.6,Math.min(one.length,last-one.start))
      memory.time=memory.now=end=one.start+one.length
      close.plan(add,dice,one,memory,settings)
      one=list[list.length-1];one.length=memory.end-one.start
    }
    return list
  }
  return (time,clock,settings)=>{
    const n=Math.floor((time+shift)/span),list=plans(n,clock,settings)
    if(list!==steps){steps=list;i=0}
    if(steps[i].start>time)i=0
    while(i<steps.length-1&&steps[i].start+steps[i].length<=time)i++
    out.step=steps[i];out.before=i?steps[i-1]:close&&n>0?plans(n-1,clock,settings).slice(-1)[0]:steps[0];out.time=time-steps[i].start
    return out
  }
}
// The pose on the way from one to the other: the head goes first, the body follows, the tail comes
// last, and feet are lifted, not pushed. "late" gives the delay of a key, 0 .. .3.
export function travel(out,a,b,t,late,feet){
  between(out,a,b,key=>ease((t-(late[key]??.1))/.7))
  if(t>0&&t<1)for(const key of feet)if(a[key]){
    const s=clamp((t-(late[key]??.1))/.7),way=Math.hypot(a[key][0]-b[key][0],a[key][2]-b[key][2])
    if(way>1)out[key][1]+=Math.min(3.2,way*.32)*Math.sin(Math.PI*s)
  }
  return out
}
// A look that moves on every few seconds: gives a number -1..1, "n" keeps several looks apart.
export function glance(time,every,seed,n=0,speed=.45){
  const i=Math.floor(time/every),t=time-i*every-chance(i,seed,9)*every*.35,a=chance(i-1,seed,n)*2-1,b=chance(i,seed,n)*2-1
  return a+(b-a)*ease(t/speed)
}

// With few animals one more comes by beside the cat, now and then; else everybody may come at any time.
const callers=['rabbit','hedgehog','squirrel','fox','shiba','shiba']
export const welcome=(settings,who,time)=>settings.animals!=='few'||callers[Math.floor(chance(Math.floor(time/170),77)*6)]===who
// When the fox stands on the track in the twilight: rabbits must know it too. Gives [from, to] of the visit in this span, or nothing.
export const round=170
export function visit(time,clock,settings){
  const n=Math.floor(time/round),from=n*round+4+chance(n,308)*46,hour=clock(from),dusk=hour>17.6&&hour<19.2||hour>4.7&&hour<5.8
  return dusk&&(settings.animals==='few'?welcome(settings,'fox',n*round):chance(n,307)<.75)?[from,from+78]:null
}
