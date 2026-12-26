import {project,onLevel,platform,scaleAt,sunny} from '../layout.js'
import {hourOfDay,hours} from '../settings.js'
import {dice} from '../stage.js'
import {fly,steer,vector} from './puppets.js'
import {during,ease,often} from './chance.js'
import {looks} from './sparrow.js'
import {aside,course,down,flight,legs,low,nearest,round,turns} from './axes.js'
import {catAt} from '../animals/cat.js'
import {shibaAt} from '../animals/shiba.js'

// A small flock of tree sparrows. They hop, peck and preen on the platform, on the rail and on the
// edge of the roof, burst up together and land elsewhere, at once when the cat or the dog comes near. A bird looks into one of 16 directions
// (axes.js) and hops only there: first it turns on the spot, step by step, then it goes. They have a
// memory: seek() plays them from the start of the present minute, so the same moment gives the same picture.
const large=1.4,most=7,minute=60,tick=1/12
// Poses of sparrow.js and how many twelfths of a second they last.
const habits={
  idle:[['stand',13],['blink',1],['stand',9]],
  look:[['look',8],['stand',3],['alert',7]],
  back:[['behind',9],['stand',5]],
  up:[['up',8],['alert',4],['look',6]],
  flick:[['flick',1],['stand',2],['flick',1],['stand',7]],
  rest:[['ball',20],['blink',2],['ball',16]],
  shake:[['ball',2],['flick',1],['ball',1],['flick',1],['ball',3],['stand',6]],
  preen:[['preen',3],['nibble',2],['preen',2],['nibble',3],['look',4],['preen',3],['nibble',2],['ball',2],['stand',5]],
  peck:[['lean',1],['peck',2],['lean',1],['peck',1],['lean',2],['alert',6]],
  land:[['crouch',1],['alert',4],['look',7],['stand',3]],
  peck2:[['lean',1],['peck',2],['lean',1],['stand',4],['lean',1],['peck',1],['lean',1],['peck',2],['lean',1],['stand',5]]
}
const onGround=['peck','peck','peck2','peck2','look','idle','back','up','flick'],onRoof=['idle','look','back','up','preen','preen','shake','rest','flick','rest']
// Spots: pixels on the platform and beside the rails, "wide" metres to all sides, and there no farther to the
// left and right of the station than "least" and "last"; places on the rail and stretches of the bare edge
// of the roof. None is right of pixel 697, where the dog waits before the shelter.
const rail=2.33
const place=(x,y,level,wide,least,last)=>({kind:'ground',level,x,y,s:scaleAt(y,level),wide,least,last})
const track=gz=>{const [x,y,depth]=project(rail,.01,gz);return {kind:'ground',level:.01,x,y,s:1000/depth,gz,narrow:true}}
const spots=[
  ...[[600,464],[628,476],[650,466],[662,487],[684,494],[676,474],[690,479]].map(([x,y])=>place(x,y,platform.top,.45,3.65,9)),
  ...[[452,552],[486,572],[468,606],[528,612],[560,644]].map(([x,y])=>place(x,y,.02,.32,1.05,2.12)),
  ...[-15.2,-13.4,-12.1,-10.8].map(track),
  ...[[520,223.7,56],[546,200.8,62],[566,183.2,68],[646,112.7,98],[655,104.7,101],[672,107.3,100],[690,112.4,99],[822,155.5,95],[848,164.3,94]].map(([x,y,s])=>({kind:'roof',x,y,s,
    // direction of the edge and how far a bird may go along it
    slope:x<657?-.881:x<710?.286:.339,from:x-(x<530?3:x<657?7:6),to:x+(x>640&&x<657?1:9)}))
]
// The rail as seen: the axes nearest to it, away from the viewer and towards him.
const along=(()=>{const a=project(rail,.01,-12),b=project(rail,.01,-12.1);return nearest(b[0]-a[0],b[1]-a[1],low)})()
// Where they vanish: into the crowns and the bushes of the valley.
const covers=[{kind:'away',x:112,y:214,s:30},{kind:'away',x:925,y:62,s:72},{kind:'away',x:478,y:352,s:24},{kind:'away',x:1196,y:372,s:90}]
const wings={arm:'sparrowArm',hand:'sparrowHand',tail:'sparrowFan',trunk:'sparrowTrunk',root:[1.1,1.4],reach:4.2,least:.62}
const heading=vector(),upright=vector(0,1,0),pose={arm:0,hand:0,sweep:0,back:0,now:1,far:0,cover:1,lamp:null,trunk:'',wingless:false}
const here=vector(),before=vector(),after=vector()
const strokes={arm:[1,.25,-.55,.1],hand:[1.25,-.2,-.75,.65],sweep:[.1,.15,.2,.7]}

export function sparrows(world,troupe){
  // axis: where a bird looks, want: where it wants to look. ax, ay, as .. dx, dy, ds: from where to where it hops.
  const birds=Array.from({length:most},(_,n)=>({n,mode:'gone',spot:null,axis:0,want:0,x:0,y:0,s:50,gx:0,gz:0,habit:null,at:0,next:0,slow:1,hops:0,start:0,span:1,ax:0,ay:0,as:0,dx:0,dy:0,ds:0,
    goal:null,to:null,go:0,wait:false,plan:null,land:0,way:course(8,.34)}))
  const order=[...birds]
  let roll=dice(1),leave=0,clock=0,where='ground',lately=NaN,guard=0
  const hourAt=hours(world.settings),present=t=>hourAt.set(hourOfDay(world.settings,t),t)
  // Is the cat or the dog within so many metres of a bird on the platform or on the roof?
  const feared=(b,{kind,level},t,metres)=>{
    const roof=kind==='roof'
    if(!roof&&level!==platform.top)return false
    const near=one=>one&&Math.hypot(one[0]-b.x,(one[1]-b.y)/(roof?1:low))<metres*b.s
    return near(catAt(t,hourAt,world.settings,roof))||(!roof&&near(shibaAt(t,hourAt,world.settings)))
  }
  const lamp=vector()
  const count=()=>often(world.settings,2,4,7)
  // Is a place too near to another bird, or to where one will land?
  const taken=(x,y,s,but)=>birds.some(b=>{
    if(b===but)return false
    const near=(px,py)=>Math.hypot(px-x,(py-y)*2)<.27*s
    return [b.goal,b.to].some(one=>one&&one.kind!=='away'&&near(one.x,one.y))||((b.mode==='sit'||b.mode==='hop')&&(near(b.x,b.y)||(b.mode==='hop'&&near(b.dx,b.dy))))
  })
  function pick(kind){
    const all=spots.filter(one=>one.kind===kind&&!birds.some(b=>b.spot===one||b.goal===one||b.to===one)&&!taken(one.x,one.y,one.s)&&!feared(one,one,clock,2.4)&&!feared(one,one,clock+3,2.4))
    return all[Math.floor(roll()*all.length)]??covers[0]
  }
  // Puts the bird somewhere on its ground.
  function settle(b,x,y,s){
    b.x=x;b.y=y;b.s=s
    if(b.spot.kind==='ground'){const p=onLevel(x,y,b.spot.level);b.gx=p[0];b.gz=p[2]}
  }
  function sit(b,spot,t){
    b.mode=spot.kind==='away'?'gone':'sit'
    b.spot=spot;b.goal=null
    settle(b,spot.x,spot.y,spot.s)
    b.want=b.axis
    b.habit=habits.land;b.at=0;b.slow=1;b.hops=0
    b.next=t+tick*habits.land[0][1]
  }
  // How it will fly: legs along the axes. It looks into the first one before it starts.
  function prepare(b,goal){
    const dx=goal.x-b.x,dy=goal.y-b.y,deep=1000/goal.s-1000/b.s,all=legs(dx,dy,1,1+Math.floor(roll()*2.5),goal.kind==='away'?0:-1,.16+roll()*.08)
    const long=all.reduce((sum,one)=>sum+one[1],0),mean=Math.sqrt(b.s*goal.s)
    // On the ground it looks to where the flight goes, seen from above.
    const look=([axis])=>nearest(aside[axis]*long/mean,-deep)
    b.plan=all
    b.span=Math.max(.75,Math.min(2.7,long/(mean*4.5)))
    b.land=look(all[all.length-1])
    return look(all[0])
  }
  function take(b,goal,t){
    b.mode='fly';b.goal=goal;b.start=t
    b.as=b.s
    flight(b.way,b.x,b.y,1000/b.s,goal.x,goal.y,1000/goal.s,b.span,b.plan)
  }
  // Where a hop goes and whether the place is free.
  function aim(b,axis,reach){
    const spot=b.spot
    let x,y,s
    if(spot.kind==='roof'){
      x=b.x+Math.sign(aside[axis])*reach*b.s;y=b.y+(x-b.x)*spot.slope;s=b.s
      if(x<spot.from||x>spot.to)return false
    }else if(spot.narrow){
      const gz=b.gz+(axis===along?-1:1)*reach*1.5,p=project(rail,spot.level,gz)
      if(Math.abs(gz-spot.gz)>.6)return false
      x=p[0];y=p[1];s=1000/p[2]
    }else{
      x=b.x+aside[axis]*reach*b.s;y=b.y+down[axis]*low*reach*b.s;s=scaleAt(y,spot.level)
      const gx=onLevel(x,y,spot.level)[0]
      if(Math.abs(x-spot.x)>spot.wide*spot.s||Math.abs(y-spot.y)>spot.wide*.25*spot.s||gx<spot.least||gx>spot.last||x>697)return false
    }
    if(taken(x,y,s,b))return false
    b.dx=x;b.dy=y;b.ds=s
    return true
  }
  const bold=()=>.09+.05*roll()
  // The next thing a sitting bird does.
  function act(b,t){
    const {spot}=b,roof=spot.kind==='roof'
    if(b.hops>0){
      // One hop along its axis: a crouch, two drawings in the air, a crouch.
      b.hops--
      if(!aim(b,b.axis,bold())){b.hops=0;b.next=t;return}
      b.ax=b.x;b.ay=b.y;b.as=b.s
      b.mode='hop';b.start=t;b.span=.2+.05*roll()
      return
    }
    if(b.habit&&b.at<b.habit.length-1){b.at++;b.next=t+b.habit[b.at][1]*tick*b.slow;return}
    b.next=t;b.habit=null
    if(roll()<(roof?.2:spot.narrow?.3:.5)){
      // A few hops: rather ahead than back, wherever there is room.
      for(let n=0;n<7;n++){
        const x=roll()*2-1,axis=roof?(roll()<.5?0:8):spot.narrow?(roll()<.5?along:round(along+8)):round(b.axis+Math.round(x*Math.abs(x)*(4+n)))
        if(aim(b,axis,.14)){b.want=axis;b.hops=1+Math.floor(roll()*(roof||spot.narrow?2:4));return}
      }
    }
    // Now and then it looks elsewhere.
    if(roll()<.22)b.want=round(b.axis+(roll()<.5?-1:1)*(1+Math.floor(roll()*4)))
    const list=roof?onRoof:onGround
    b.habit=habits[list[Math.floor(roll()*list.length)]]
    b.at=0;b.slow=.8+roll()*.6
    if(b.want===b.axis)b.next=t+b.habit[0][1]*tick*b.slow
  }
  // One step of a turn on the spot: 45 degrees while there is far to go, then 22.5.
  function turn(b,t){
    const far=turns(b.axis,b.want)
    b.axis=round(b.axis+Math.sign(far)*(Math.abs(far)>2?2:1))
    b.next=t+(b.axis===b.want?b.wait?.05:b.habit?b.habit[0][1]*tick*b.slow:tick:.055)
  }
  // Somebody comes: one bird sees it and those around go with it.
  function watch(t){
    const calm=birds.filter(b=>b.mode==='sit'&&!b.wait&&b.spot.kind!=='away')
    if(!calm.some(b=>feared(b,b.spot,t,1.6)))return
    for(const b of calm)if(feared(b,b.spot,t,2.6)){
      b.to=pick(roll()<.6?'ground':'roof')
      b.go=t+roll()*.3
      b.wait=true;b.plan=null
    }
  }
  function step(t){present(t);play(t)}
  function play(t){
    const now=hourAt(t),day=during(now,5.9,17.95,0)>0
    clock=t
    lately=now
    if(t>=leave||(!day&&where!=='night')||(day&&where==='night')){
      // The whole flock goes, one after another within a second; now and then one stays behind.
      const last=where
      where=!day?'night':last==='away'||last==='night'?(roll()<.62?'ground':'roof'):roll()<.3?'away':last==='ground'?(roll()<.6?'roof':'ground'):'ground'
      leave=t+(where==='away'?9+roll()*16:18+roll()*26)
      const cover=covers[Math.floor(roll()*covers.length)]
      for(const b of birds){
        if(b.n>=count()||(day&&roll()<.12&&b.mode==='sit'))continue
        b.to=where==='away'||where==='night'?cover:pick(roll()<.85?where:'ground')
        b.go=t+(last==='away'||last==='night'?roll()*2.4:roll()*.75)+.05
        b.wait=true;b.plan=null
      }
      if(!day)leave=t+20
    }
    if(day&&t>=guard){guard=t+.2;watch(t)}
    for(const b of birds){
      if(b.wait&&t>=b.go&&b.mode!=='fly'&&b.mode!=='hop'){
        if(b.mode==='gone'){
          b.wait=false
          if(b.to.kind!=='away'){
            const from=covers[Math.floor(roll()*covers.length)]
            b.x=from.x;b.y=from.y;b.s=from.s
            prepare(b,b.to);take(b,b.to,t)
          }
          b.to=null
        }else if(!b.plan){b.want=prepare(b,b.to);b.habit=null;b.hops=0;b.next=t}
        else if(b.axis!==b.want){if(t>=b.next)turn(b,t)}
        else if(t>=b.next){b.wait=false;take(b,b.to,t);b.to=null}
      }
      else if(b.mode==='fly'){if(t>=b.start+b.span){b.axis=b.land;sit(b,b.goal,t)}}
      else if(b.mode==='hop'){
        const u=Math.min(1,(t-b.start)/b.span)
        settle(b,b.ax+(b.dx-b.ax)*u,b.ay+(b.dy-b.ay)*u,b.as+(b.ds-b.as)*u)
        if(u>=1){b.mode='sit';b.next=t+tick*(b.hops?1:3)}
      }
      else if(b.mode==='sit'&&!b.wait&&t>=b.next){if(b.axis!==b.want)turn(b,t);else act(b,t)}
      else if(b.mode==='sit'&&!b.wait&&b.n>=count()){b.to=covers[b.n%covers.length];b.wait=true;b.go=t;b.plan=null}
    }
  }
  function seek(t){
    const start=Math.floor(t/minute-.25)*minute
    present(t)
    clock=guard=start
    roll=dice(Math.floor(start/minute)*7919+17)
    const day=during(hourAt(start),5.9,17.95,0)>0&&during(hourAt(t),5.9,17.95,0)>0
    where=day?(roll()<.62?'ground':'roof'):'night'
    leave=start+12+roll()*22
    for(const b of birds){b.spot=b.goal=b.to=b.plan=null;b.wait=false;b.mode='gone'}
    for(const b of birds){
      b.axis=Math.floor(roll()*16)
      sit(b,day&&b.n<count()?pick(where):covers[0],start)
      b.next=start+roll()*1.5
    }
    for(let now=start;now<t-.001;)play(now=Math.min(t,now+1/30))
  }
  // A place of the flight after so many seconds: quick away, slow onto the goal; between bursts of strokes
  // it leaps a little with closed wings.
  function fall(b,o,since){
    const {span}=b,a=b.spot?.kind==='away'?0:.12,e=b.goal.kind==='away'?0:Math.min(.4,span*.4),top=span/(span-a/2-e/2),t=Math.max(0,Math.min(span,since))
    b.way.spot(o,t<a?top*t*t/a/2:t>span-e?span-top*(span-t)**2/e/2:top*(t-a/2))
    o.y-=1000/o.z*(.063+.035*ease(.15,.5,since)*(1-ease(span-.55,span-.2,since))*Math.cos(((since+b.n*.13)%.62-.5)/.62*6.283))
  }
  // The shadow on the ground follows the lamp: the drawing laid over.
  function shade(b,{name,flip},high,values){
    const [lx,ly,lz]=values.toLamp,k=b.s*large/100,strength=Math.max(...values.lampTone)
    if(b.spot.kind!=='ground')return
    troupe.put('spot',b.x,b.y,k*(1-high*.05)*(.62+.38*Math.abs(aside[b.axis])),0,0,k,0,0,.5-high*.04,1)
    if(strength<.05||ly<.06||!sunny(b.gx,b.spot.level,b.gz,values.toLamp))return
    const l=Math.min(1,2.6*ly/Math.hypot(lx,lz)),p=project(b.gx-lx/ly*l*.1,b.spot.level,b.gz-lz/ly*l*.1)
    const sx=(p[0]-b.x)/10*large,sy=(p[1]-b.y)/10*large
    troupe.put(name,b.x+sx*high,b.y+sy*high,k*flip,0,sx,sy,0,0,.55*Math.min(1,strength*2),1)
  }
  function draw(values){
    // The hour was changed by hand: other birds.
    const jump=Math.abs(((values.hour-lately)%24+36)%24-12)
    if(!(jump<.5))seek(world.time)
    const t=clock
    lamp.x=values.toLamp[0];lamp.y=values.toLamp[1];lamp.z=values.toLamp[2]
    // The nearer ones last.
    for(let i=1;i<order.length;i++)for(let k=i;k&&order[k].y<order[k-1].y;k--){const b=order[k];order[k]=order[k-1];order[k-1]=b}
    for(const b of order){
      if(b.mode==='gone')continue
      if(b.mode==='fly'){
        const since=t-b.start,left=b.span-since,h=1/60
        fall(b,here,since);fall(b,before,Math.max(0,since-h));fall(b,after,Math.min(b.span,since+h))
        const s=1000/here.z,tilt=here.y<397?.12:-.18
        steer(heading,(after.x-before.x)/s,(after.y-before.y)/s,before.z-after.z,tilt)
        const cycle=(since+b.n*.13)%.62,bound=since>.35&&left>.45&&cycle>.38,beat=Math.floor(since*24+b.n)%4
        pose.arm=strokes.arm[beat];pose.hand=strokes.hand[beat];pose.sweep=strokes.sweep[beat]
        // It brakes with the wings held forward.
        pose.back=left<.25&&b.goal.kind!=='away'?-.35:0
        pose.wingless=bound;pose.trunk=bound?'sparrowBound':'sparrowTrunk';pose.lamp=lamp
        pose.cover=b.goal.kind==='away'?1-ease(b.span-.16,b.span,since):1
        if(b.spot?.kind==='away')pose.cover*=ease(0,.16,since)
        pose.now=1
        fly(troupe,wings,here.x,here.y,s*large,heading,upright,tilt,pose)
        continue
      }
      let name=b.axis!==b.want?'crouch':b.habit?b.habit[Math.min(b.at,b.habit.length-1)][0]:'stand',high=0
      if(b.mode==='hop'){
        const u=Math.min(1,(t-b.start)/b.span)
        high=3.4*4*u*(1-u)
        name=u<.12||u>.9?'crouch':'hop'
      }
      const look=looks[name][b.axis],k=b.s*large/100,now=b.spot.kind==='roof'||sunny(b.gx,b.spot.level+.05,b.gz,values.toLamp)?1:.1
      shade(b,look,high,values)
      if(b.spot.kind==='roof'){
        // The feet follow the slope of the edge, the body half of it.
        const full=Math.atan(b.spot.slope),lean=full*(.4+.6*Math.abs(aside[b.axis])),up=full*.5
        troupe.put(look.name,b.x,b.y-high*k,k*look.flip*Math.cos(lean),k*look.flip*Math.sin(lean),k*Math.sin(up),-k*Math.cos(up),now)
      }else troupe.put(look.name,b.x,b.y-high*k,k*look.flip,0,0,-k,now)
    }
  }
  return {step,seek,draw}
}
