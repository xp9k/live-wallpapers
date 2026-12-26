import {hourLength,hourOfDay,hours} from '../settings.js'
import {catAt} from '../animals/cat.js'
import {fly,steer,vector} from './puppets.js'
import {chance,during,ease} from './chance.js'
import {course,flight,legs} from './axes.js'

// A wood owl that comes every night to the corner of the roof, to the board with the name or to the top of
// the pole, turns its head without a sound and glides on: it drops, sweeps along the axes (axes.js) and rises to its goal.
const body={arm:'owlArm',hand:'owlHand',tail:'owlFan',trunk:'owlTrunk',root:[4,3],reach:23,least:.55}
const places={roof:[657,104.5,102],board:[1040,293.4,106],pole:[569.3,149,28],wood:[985,40,96],valley:[70,170,34]}
const heading=vector(),lift=vector(0,1,0),lamp=vector(),pose={arm:0,hand:0,sweep:.12,back:0,now:1,far:0,cover:1,lamp,trunk:undefined,wingless:false}
const heads=['owl0','owl1','owl2','owl3','owl4'],stay=140,lasts=3.2,rest=2.9
export function owl(world,troupe){
  const way=course(8,.9),here=vector(),before=vector(),after=vector()
  let place='wood',from='wood',since=-9,last=0,laid=false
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
  function step(t){present(t);play(t)}
  function play(t){
    last=t
    if(t<=since+lasts+1)return
    const want=aim(t)
    if(want!==place){from=place;place=want;laid=false;since=hidden(from)&&hidden(place)?-9:t}
  }
  // The last seconds again, on fixed moments: a flight may be on its way.
  function seek(t){
    present(t)
    const first=Math.floor(t*4)-40
    laid=false;since=-9
    from=place=aim(first/4)
    for(let i=first+1;i/4<t;i++)play(i/4)
    last=t
  }
  // The head turns in steps of a drawing, holds, and comes back: a position -4..4 for every while.
  const look=n=>{const x=chance(n,73);return x<.42?0:x<.62?(chance(n,74)<.5?-1:1):x<.84?(chance(n,74)<.5?-2:2):chance(n,74)<.5?-3:3}
  return {step,seek,draw(values){
    [lamp.x,lamp.y,lamp.z]=values.toLamp
    const u=(last-since)/lasts,p=places[place]
    if(since>=0&&u>=0&&u<1&&from!==place){
      if(!laid)lay()
      const w=u*u*(3-2*u)*lasts
      way.spot(here,w);way.spot(before,w-.03);way.spot(after,w+.03)
      const s=1000/here.z
      steer(heading,(after.x-before.x)/s,(after.y-before.y)/s,before.z-after.z,.12)
      // Three quiet strokes to start, a long glide, two to stop.
      const work=1-ease(.3,.42,u)*(1-ease(.8,.88,u)),beat=Math.sin(last*11)
      pose.arm=.12+work*beat*.6;pose.hand=.08+work*(beat*.4-Math.cos(last*11)*.35)
      pose.cover=(hidden(place)?1-ease(.92,1,u):1)*(hidden(from)?ease(0,.08,u):1)
      fly(troupe,body,here.x,here.y-20*s/100,s,heading,lift,.12,pose)
      return
    }
    if(hidden(place))return
    const n=Math.floor(last/rest),v=(last/rest-n)*rest*12,a=look(n-1),b=look(n)
    const at=Math.max(Math.min(a,b),Math.min(Math.max(a,b),a+Math.sign(b-a)*Math.floor(v/1.6)))
    const k=p[2]/100,shut=at===0&&(chance(n,75)<.5?(v>18&&v<20):(v>14&&v<15.5)||(v>17&&v<18.5))
    troupe.put(shut?'owlBlink':heads[Math.abs(at)],p[0],p[1],k*(at<0?-1:1),0,0,-k*(1+.006*Math.sin(last*1.6)),1,place==='pole'?.12:0)
  }}
}
