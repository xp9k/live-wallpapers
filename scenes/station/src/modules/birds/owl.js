import {hourLength,hourOfDay,hours} from '../settings.js'
import {catAt} from '../animals/cat.js'
import {fly,norm,steer,vector} from './puppets.js'
import {chance,during,ease} from './chance.js'
import {course,flight,legs} from './axes.js'
import {choose} from '../animals/body.js'

// A wood owl that comes every night to the corner of the roof, to the board with the name or to the top of
// the pole, turns its head without a sound, cleans the breast, stretches a wing and glides on: it drops, sweeps along the axes (axes.js) and rises to its goal.
// Sitting it never moves from its place and its body is never mirrored: only the head turns. It opens its wings before
// it leaves; before it lands it rights itself, face to us, over the very place where it will sit, and then folds them.
const body={arm:'owlArm',hand:'owlHand',tail:'owlFan',trunk:'owlTrunk',root:[4,3],reach:23,least:.55}
const wings={...body,tail:null}
const places={roof:[657,104.5,102],board:[1040,293.4,106],pole:[569.3,149,28],wood:[985,40,96],valley:[70,170,34]}
const heading=vector(),lift=vector(0,1,0),lamp=vector(),pose={arm:0,hand:0,sweep:.12,back:0,now:1,far:0,cover:1,solid:1,lamp,trunk:undefined,wingless:false}
const heads=['owl0','owl1','owl2','owl3'],stay=140,lasts=3.2,rest=2.9
// Seconds: the face comes to the front, the wings open; after the flight they fold, and it looks ahead for a while.
const step=1.6/12,front=.42,open=.46,ready=front+open,fold=.5,all=ready+lasts+fold+.7
// What it does besides looking around: rows of [drawing, twelfths of a second, mirrored]. All begin and end with the
// face to the front. n(a, b): a whole number by lot, "side" -1 or 1.
const rows=(count,make)=>Array.from({length:count},(_,i)=>make(i)).flat()
const acts={
  preen:(n,side)=>[['owlLow',2],...rows(n(2,3),i=>[...rows(n(2,4),()=>[['owlPreen',n(3,6),side],['owlNibble',n(2,3),side]]),...i?[]:[['owlLow',n(2,4)],['owl0',n(4,10)],['owlLow',2]]]).slice(0,17),['owlLow',2],['owlBlink',2]],
  // Up, down, to one side and the other, never the same twice.
  nod:n=>{
    let last=''
    const ways=[[1,'owlHigh'],[1,'owlLow'],[1,'owlSide'],[1,'owlOther']]
    return rows(n(5,9),()=>{
      last=choose(()=>n(0,999)/1000,ways,[last])
      // Always over the middle, now and then with a rest there.
      return [[last,n(3,6)],['owl0',n(0,3)?1:n(3,6)]]
    })
  },
  shake:n=>[['owlPuff',n(3,7)],...rows(n(4,7),i=>[[i%2?'owlShook':'owlShake',1]]),['owlPuff',n(6,16)],['owlBlink',2]],
  stretch:(n,side)=>[['owlLow',2],...rows(n(1,2),i=>[['owlWing',2,i?-side:side],['owlSpan',n(12,26),i?-side:side],['owlWing',2,i?-side:side],['owl0',n(4,9)]])]
}
const some=['preen','nod','shake','stretch','','',''],block=6*rest
export function owl(world,troupe){
  const way=course(8,.9),here=vector(),before=vector(),after=vector()
  // turned: where the head was when it decided to leave. still: until then it looks ahead.
  let place='wood',from='wood',since=-99,still=-99,turned=0,last=0,laid=false
  function lay(){
    const [x,y,s]=places[from],[a,b,c]=places[place]
    flight(way,x,y,1000/s,a,b,1000/c,lasts,legs(a-x,b-y,-1,1,-2,.17))
    laid=true
  }
  const hidden=name=>name==='wood'||name==='valley'
  const hourAt=hours(world.settings),dusk=18.9,dawn=4.9
  // By the clock it changes its place about every two minutes and is never away for long. A short day has three
  // parts of the night: in the first and in the last one it is always there.
  function plan(t){
    const hour=hourAt(t),night=(hour-dusk+24)%24,length=hourLength(world.settings)
    if(during(hour,dusk,dawn,.1)<=.5||world.settings.animals==='none')return 'wood'
    const short=length<300,n=short?Math.round((t/length-night)/24):Math.floor(t/stay),part=short?Math.min(2,Math.floor(night/3.3)):n%3,x=chance(n,71)
    if(part===1)return x<.45?'pole':x<.7?'board':chance(n,72)<.5?'wood':'valley'
    return (short?n%2:chance(n,part+75)<.4)?(part?'roof':'board'):part?'board':'roof'
  }
  // The cat likes to sit on the corner of the roof: then the owl leaves it to her in time.
  function aim(t){
    const want=plan(t),near=s=>{const cat=catAt(t+s,hourAt,world.settings,true);return cat&&cat[0]<790}
    return want==='roof'&&(near(0)||near(3)||near(6))?'board':want
  }
  const present=t=>hourAt.set(hourOfDay(world.settings,t),t)
  function moment(t){present(t);play(t)}
  function play(t){
    last=t
    if(t<=since+all)return
    const want=aim(t)
    if(want!==place){
      turned=face(t)
      from=place;place=want;laid=false;since=hidden(from)&&hidden(place)?-99:t
      still=since+all
    }
  }
  // The last seconds again, on fixed moments: a flight may be on its way.
  function seek(t){
    present(t)
    const first=Math.floor(t*4)-52
    laid=false;since=still=-99
    from=place=aim(first/4)
    for(let i=first+1;i/4<t;i++)play(i/4)
    last=t
  }
  // In every group of seven whiles each of them comes once, in an order by lot; no act follows itself.
  function order(group){
    const list=some.slice()
    for(let i=6;i>0;i--){const j=Math.floor(chance(group*7+i,77)*(i+1));[list[i],list[j]]=[list[j],list[i]]}
    return list
  }
  const known=new Map()
  // The act of a while: when it begins and what it shows. None when the owl may fly away meanwhile.
  function planned(index){
    const from=index*block+rest*Math.floor(chance(index,78)*3)+1.6+chance(index,79)*1.1,hour=hourAt(from),{animals}=world.settings,ready=known.get(index)
    if(ready&&ready.animals===animals&&Math.abs(ready.hour-hour)<.01)return ready.found
    if(known.size>8)known.clear()
    const group=Math.floor(index/7),list=order(group),before=order(group-1)[6]
    if(list[0]&&list[0]===before)[list[0],list[1]]=[list[1],list[0]]
    const name=list[index-group*7]
    let found=null,i=0
    if(name){
      const n=(a,b)=>a+Math.floor(chance(index*64+i++,80)*(b-a+1)),drawings=acts[name](n,chance(index,81)<.5?-1:1),length=drawings.reduce((sum,[,ticks])=>sum+ticks,0)/12
      const place=aim(from)
      let calm=!hidden(place)&&from+length<(index+1)*block
      for(let t=from-8.5;calm&&t<from+length+.6;t+=.5)calm=aim(t)===place
      if(calm)found={name,from,to:from+length,drawings}
    }
    known.set(index,{found,hour,animals})
    return found
  }
  // The drawing of the act at this moment, if there is one.
  function busy(t){
    const act=planned(Math.floor(t/block))
    if(!act||t<act.from||t>=act.to)return null
    let left=(t-act.from)*12
    for(const one of act.drawings)if((left-=one[1])<0)return one
    return null
  }
  // The head turns in steps of a drawing, holds, and comes back: a position -4..4 for every while.
  const look=n=>{
    const act=planned(Math.floor(n*rest/block+.01))
    if(act&&act.to>n*rest&&act.from<(n+1)*rest)return 0
    const x=chance(n,73);return x<.42?0:x<.62?(chance(n,74)<.5?-1:1):x<.84?(chance(n,74)<.5?-2:2):chance(n,74)<.5?-3:3
  }
  // Where the head is at a moment. It waits a little by lot before it turns.
  function face(t){
    const n=Math.floor(t/rest),glance=n=>n*rest<still?0:look(n),a=glance(n-1),b=glance(n)
    return Math.max(Math.min(a,b),Math.min(Math.max(a,b),a+Math.sign(b-a)*Math.floor(waited(t)/1.6)))
  }
  const waited=t=>{const n=Math.floor(t/rest);return Math.max(0,(t/rest-n)*rest*12-chance(n,76)*11)}
  // How far a direction goes up on the picture, for the eye that looks up a little.
  const up=way=>way.y*Math.cos(.12)+way.z*Math.sin(.12)
  const haze=name=>name==='pole'?.12:0
  // The wings at a moment of the flight: three quiet strokes to start, a long glide, two to stop.
  function beat(t,u){
    const work=1-ease(.3,.42,u)*(1-ease(.8,.88,u)),up=Math.sin(t*11)
    pose.arm=.12+work*up*.6;pose.hand=.08+work*(up*.4-Math.cos(t*11)*.35)
  }
  const sit=(name,x,y,k,far,cover=1)=>troupe.put(name,x,y,k,0,0,-k*(1+.006*Math.sin(last*1.6)),1,far,cover)
  // It sits, face to us, with its wings open (1) or folded behind it (0).
  function winged(name,moment,u,wide){
    const [x,y,s]=places[name],far=haze(name),away=1-wide
    beat(moment,u)
    pose.arm+=(1.5-pose.arm)*away;pose.hand+=(1.5-pose.hand)*away
    pose.far=far;pose.cover=1;pose.trunk=null
    heading.x=0;heading.y=1;heading.z=0;lift.x=0;lift.y=0;lift.z=-1
    fly(troupe,wings,x,y-21*s/100,s,heading,lift,.12,pose)
    sit('owlBare',x,y,s/100,far)
    // The folded wings at its sides.
    if(wide<.4)sit('owl0',x,y,s/100,far,1-wide/.4)
  }
  return {step:moment,seek,draw(values){
    [lamp.x,lamp.y,lamp.z]=values.toLamp
    const begun=since+ready,u=(last-begun)/lasts,p=places[place]
    if(last>=since&&u<0){
      if(hidden(from))return
      const [x,y,s]=places[from],t=last-since,at=Math.max(0,Math.abs(turned)-Math.floor(t/step))
      if(t<front)sit(heads[at]+(at&&turned<0?'Left':''),x,y,s/100,haze(from))
      else winged(from,begun,0,ease(front,ready,t))
      return
    }
    if(u>=0&&u<1&&from!==place){
      if(!laid)lay()
      const w=u*u*(3-2*u)*lasts
      way.spot(here,w);way.spot(before,w-.03);way.spot(after,w+.03)
      const s=1000/here.z
      steer(heading,(after.x-before.x)/s,(after.y-before.y)/s,before.z-after.z,.12)
      beat(last,u)
      pose.far=haze(from)+(haze(place)-haze(from))*u
      pose.cover=(hidden(place)?1-ease(.92,1,u):1)*(hidden(from)?ease(0,.08,u):1)
      // It rights itself, the breast to us, and becomes the owl that sits; the same backwards when it leaves.
      const rise=Math.max(hidden(from)?0:1-ease(.02,.22,u),hidden(place)?0:ease(.78,.95,u)),front=Math.max(0,Math.min(1,(rise-.35)/.35))
      norm(heading)
      // Seen along its way it is round, not a short bird from aside.
      const round=1-ease(.5,.72,Math.hypot(heading.x,up(heading))),view=heading.z<0?'owlAway':'owlNear'
      // Evenly through the angle between its way and straight up.
      const angle=Math.acos(Math.max(-1,Math.min(1,heading.y))),sine=Math.sin(angle)
      if(sine>.01){
        const keep=Math.sin((1-rise)*angle)/sine
        heading.x*=keep;heading.z*=keep;heading.y=heading.y*keep+Math.sin(rise*angle)/sine
      }
      lift.x=0;lift.y=1-rise;lift.z=-rise
      const a=heading.x,b=up(heading),l=Math.hypot(a,b)||1
      pose.trunk=undefined;pose.solid=pose.cover*(1-Math.max(ease(.5,1,front),ease(.5,1,round)))
      // The feet leave the place upwards and come down on it from above: they never slide along it.
      const hop=(hidden(from)?0:9*ease(0,.06,u)*(1-ease(.08,.2,u)))+(hidden(place)?0:13*ease(.74,.88,u)*(1-ease(.9,1,u)))
      const x=here.x,y=here.y-(21+hop)*s/100,k=s/100
      fly(troupe,body,x,y,s,heading,lift,.12,pose)
      // While one drawing becomes the other, their heads are in one place.
      const rising=15*k*ease(0,1,front),below=15*k*round-rising*round
      if(round>0&&front<1)troupe.put(view,x,y-rising,k,0,0,-k,1,pose.far,pose.cover*ease(0,.6,round)*(1-ease(.5,1,front)))
      if(front>0){
        // Its breast, along the way like the wings.
        const breath=1+.006*Math.sin(last*1.6)
        troupe.put('owlBare',x-a/l*21*k,y+below+b/l*21*k,k*b/l,k*a/l,k*a/l*breath,-k*b/l*breath,1,pose.far,pose.cover*ease(0,.6,front))
      }
      return
    }
    if(hidden(place))return
    if(since>=0&&last-begun-lasts<fold&&from!==place){winged(place,begun+lasts,1,1-ease(0,fold,last-begun-lasts));return}
    const n=Math.floor(last/rest),v=waited(last),at=face(last),shut=at===0&&(chance(n,75)<.5?(v>18&&v<20):(v>14&&v<15.5)||(v>17&&v<18.5))
    const [name,,side=1]=busy(last)||[shut?'owlBlink':heads[Math.abs(at)],0,at<0?-1:1]
    sit(name+(side<0?'Left':''),p[0],p[1],p[2]/100,haze(place))
  }}
}
