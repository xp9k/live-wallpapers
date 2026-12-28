import {project,onLevel,platform,scaleAt,sunny} from '../layout.js'
import {hourOfDay,hours} from '../settings.js'
import {dice} from '../stage.js'
import {fly,steer,vector} from './puppets.js'
import {during,ease,often} from './chance.js'
import {looks,only} from './sparrow.js'
import {aside,course,down,flight,legs,low,nearest,round,turns} from './axes.js'
import {catAt} from '../animals/cat.js'
import {shibaAt} from '../animals/shiba.js'
import {choose} from '../animals/body.js'

// A small flock of tree sparrows. They hop, peck and preen on the platform, on the rail and on the
// edge of the roof, burst up together and land elsewhere, at once when the cat or the dog comes near. A bird looks into one of 16 directions
// (axes.js) and hops only there: first it turns on the spot, step by step, then it goes. Every bird has a
// nature of its own; now and then two of them quarrel, or one goes after another. They have a memory:
// seek() plays them from the start of the present minute, so the same moment gives the same picture.
const large=1.4,most=7,minute=60,tick=1/12
// Habits: rows of drawings of sparrow.js and how many twelfths of a second they last. n(a, b): a whole number by lot.
const rows=(count,make)=>Array.from({length:count},(_,i)=>make(i)).flat()
const habits={
  idle:n=>[['stand',n(8,20)],['blink',1],['stand',n(3,12)],...n(0,2)?[]:[['blink',1],['stand',n(4,9)]]],
  look:n=>rows(n(1,3),()=>[[['look','look','alert','up'][n(0,3)],n(5,11)],['stand',n(2,6)]]),
  back:n=>[['behind',n(6,13)],['stand',n(3,7)]],
  up:n=>[['up',n(5,12)],['alert',n(3,6)],['look',n(4,9)]],
  flick:n=>[...rows(n(1,3),()=>[['flick',1],['stand',n(2,3)]]),['stand',n(4,9)]],
  rest:n=>[...rows(n(1,3),()=>[['ball',n(12,32)],['blink',2]]),['stand',n(3,7)]],
  shake:n=>[['ball',2],...rows(n(2,3),()=>[['flick',1],['ball',1]]),['ball',n(2,5)],['stand',n(4,8)]],
  preen:n=>[...rows(n(2,4),()=>[['preen',n(2,4)],['nibble',n(1,3)],...n(0,2)?[]:[['look',n(3,6)]]]),['ball',2],['stand',n(3,7)]],
  peck:n=>[...rows(n(1,5),()=>[['lean',1],['peck',n(1,2)],...n(0,2)?[]:[['lean',n(1,3)]],...n(0,3)?[]:[['stand',n(3,6)]]]),['lean',1],['alert',n(3,8)]],
  wipe:n=>[['lean',1],...rows(n(2,5),i=>[[i%2?'rub':'wipe',n(1,2)],['lean',1]]),['stand',n(4,8)]],
  scratch:n=>[['crouch',1],...rows(n(4,9),()=>[['scratch',1],['claw',1]]),['stand',n(2,4)],['flick',1],['stand',n(3,7)]],
  stretch:n=>[['stand',n(2,5)],['half',2],['stretch',n(9,20)],['half',1],['stand',n(3,8)],...n(0,1)?[['crouch',1],['raise',n(6,11)],['flick',1],['stand',n(4,8)]]:[]],
  bath:n=>[['crouch',n(2,4)],...rows(n(3,6),()=>[...rows(n(2,5),()=>[['bath',1],['splash',1]]),['crouch',n(2,7)]]),['ball',2],['flick',1],['ball',1],['flick',1],['ball',n(2,4)],['stand',n(4,8)]],
  land:n=>[['crouch',1],['alert',n(3,6)],['look',n(4,9)],['stand',n(2,5)]],
  // Against another bird, and what that one says.
  dare:n=>[['alert',n(2,4)],['dare',n(4,8)],['alert',n(1,3)]],
  answer:n=>[['alert',n(4,7)],['dare',n(2,6)],['crouch',1]]
}
// How often they do it on the ground, in the dust beside the rails and on the roof or a rail.
const onGround={peck:12,look:4,idle:3.5,back:1.4,up:1.4,flick:1.1,preen:.9,rest:.6,wipe:.6,scratch:.3,stretch:.3,shake:.35}
const inDust={...onGround,bath:1.1},above={idle:3.5,look:3.5,back:1.6,up:1.6,preen:3,rest:2.4,flick:1,wipe:.8,scratch:.45,stretch:.5,shake:.5}
const kinds={eat:['peck'],care:['preen','scratch','stretch','shake','wipe','bath'],watch:['look','back','up','flick'],calm:['idle','rest']}
// Their natures. hop: how gladly it hops, hot: how soon it quarrels, fond: how gladly it goes after another one.
const natures=[
  {eat:1.2,care:.8,watch:1,calm:.8,hop:.55,hot:1,fond:.6},{eat:.9,care:1.5,watch:.8,calm:1.1,hop:.42,hot:.3,fond:1},
  {eat:1.4,care:.7,watch:.7,calm:.7,hop:.62,hot:.7,fond:1.6},{eat:.8,care:.9,watch:1.7,calm:.9,hop:.45,hot:.4,fond:.5},
  {eat:1,care:1,watch:.9,calm:1.5,hop:.34,hot:.2,fond:.9},{eat:1.1,care:1,watch:1.1,calm:.7,hop:.6,hot:1.6,fond:.4},{eat:1,care:1.3,watch:1,calm:1,hop:.5,hot:.5,fond:1.4}
]
const wishes=natures.map(nature=>[onGround,inDust,above].map(list=>Object.entries(list).map(([name,share])=>[share*nature[Object.keys(kinds).find(kind=>kinds[kind].includes(name))],name])))
// Drawn from the side only: the nearest axis that is good for it.
const sided={stretch:only.stretch,scratch:only.scratch,wipe:only.wipe,bath:only.bath}
const beside=(axis,name)=>{
  for(let d=0;d<8;d++)for(const one of [round(axis+d),round(axis-d)])if(Math.min(Math.abs(turns(0,one)),Math.abs(turns(8,one)))<=(sided[name]??4))return one
  return axis
}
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
  const birds=Array.from({length:most},(_,n)=>({n,mode:'gone',spot:null,axis:0,want:0,x:0,y:0,s:50,gx:0,gz:0,habit:null,at:0,next:0,slow:1,hops:0,last:'',past:[],todo:[],calm:true,mate:null,until:0,angry:false,pace:.22,pause:1,reach:.11,start:0,span:1,ax:0,ay:0,as:0,dx:0,dy:0,ds:0,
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
  const n=(a,b)=>a+Math.floor(roll()*(b-a+1))
  // Begins a habit; it looks into the wanted direction first.
  function begin(b,name,t){
    b.habit=habits[name](n);b.last=name;b.at=0
    b.past=[name,...b.past.slice(0,2)]
    b.slow=name==='scratch'||name==='bath'||name==='dare'?.9+roll()*.25:.8+roll()*.6
    b.want=beside(b.want,name)
    b.next=b.want===b.axis?t+b.habit[0][1]*tick*b.slow:t
  }
  // It is in the middle of something and nobody frightens it: that comes to its end first.
  const busy=b=>b.calm&&b.mode==='sit'&&!!b.habit&&b.at<b.habit.length-1
  const forget=b=>{b.todo.length=0;b.mate=null;b.angry=false;b.hops=0}
  // Another bird on the same ground: how far, in metres, and on which axis.
  const far=(b,q)=>Math.hypot(q.x-b.x,(q.y-b.y)/low)/b.s,to=(b,q)=>nearest(q.x-b.x,q.y-b.y,low)
  const nigh=(b,q)=>q!==b&&(q.mode==='sit'||q.mode==='hop')&&!q.wait&&q.spot.kind==='ground'&&!q.spot.narrow&&q.spot.level===b.spot.level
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
    b.want=b.axis;b.calm=true
    forget(b);begin(b,'land',t)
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
  // A run of hops: every one has its own pace, reach and rests.
  function run(b,axis,hops,angry=false){
    b.want=axis;b.hops=hops;b.angry=angry;b.last='hop'
    // It may eat again a few hops farther.
    b.past=b.past.filter(name=>name!=='peck')
    b.reach=angry?.13:.08+.07*roll();b.pace=angry?.17:.18+.08*roll();b.pause=angry||roll()<.65?1:n(2,4)
  }
  // Two that quarrel: both look at each other and open the wings, one hops at the other, that one gives way.
  function quarrel(b,t){
    const q=birds.find(q=>nigh(b,q)&&q.mode==='sit'&&!q.todo.length&&!q.hops&&q.axis===q.want&&/^(idle|look|back|up)$/.test(q.last)&&far(b,q)>.3&&far(b,q)<.85)
    if(!q)return false
    const twice=roll()<.35
    b.mate=q.mate=null
    b.want=to(b,q);begin(b,'dare',t)
    b.todo=[{after:q,hops:n(1,2)},...twice?[{face:q,name:'dare'},{after:q,hops:1}]:[],{name:roll()<.5?'flick':'look'}]
    q.want=to(q,b);begin(q,'answer',t)
    q.todo=[...twice?[{face:b,name:'dare'}]:[],{away:b,hops:n(2,4)},{face:b,name:'look'},{name:roll()<.5?'shake':'flick'}]
    return true
  }
  // The next thing of a quarrel. False when there is no room for it.
  function go(b,{after,away,face,name,hops},t){
    if(name){if(name===b.last)return false;if(face&&nigh(b,face))b.want=to(b,face);begin(b,name,t);return true}
    const q=after||away
    if(!nigh(b,q))return false
    for(const d of after?[0]:[0,1,-1,2,-2,3,-3]){
      const axis=round(to(b,q)+(after?0:8)+d)
      if(aim(b,axis,.14)){run(b,axis,hops,!!after);return true}
    }
    return false
  }
  // The next thing a sitting bird does.
  function act(b,t){
    const {spot}=b,roof=spot.kind==='roof'
    if(b.hops>0){
      // One hop along its axis: a crouch, two drawings in the air, a crouch.
      b.hops--
      if(!aim(b,b.axis,b.reach*(.9+.2*roll()))){b.hops=0;b.angry=false;b.next=t;return}
      b.ax=b.x;b.ay=b.y;b.as=b.s
      b.mode='hop';b.start=t;b.span=b.pace*(.94+.12*roll())
      return
    }
    if(b.habit&&b.at<b.habit.length-1){b.at++;b.next=t+b.habit[b.at][1]*tick*b.slow;return}
    b.next=t;b.habit=null;b.angry=false
    const nature=natures[b.n]
    while(b.todo.length)if(go(b,b.todo.shift(),t))return
    if(!roof&&!spot.narrow){
      if(roll()<nature.hot*.09&&quarrel(b,t))return
      if(!b.mate&&roll()<nature.fond*.06){b.mate=birds[n(0,most-1)];b.until=t+5+roll()*10}
      if(b.mate&&(t>b.until||!nigh(b,b.mate)))b.mate=null
      // After the other one, but not too near.
      if(b.mate&&far(b,b.mate)>.45){const axis=to(b,b.mate);if(aim(b,axis,.14)){run(b,axis,Math.min(3,Math.ceil((far(b,b.mate)-.35)/.12)));return}}
    }
    if(roll()<(roof?.2:spot.narrow?.3:nature.hop)){
      // A few hops: rather ahead than back, wherever there is room.
      for(let i=0;i<7;i++){
        const x=roll()*2-1,axis=roof?(roll()<.5?0:8):spot.narrow?(roll()<.5?along:round(along+8)):round(b.axis+Math.round(x*Math.abs(x)*(4+i)))
        if(aim(b,axis,.14)){run(b,axis,1+Math.floor(roll()*(roof||spot.narrow?2:5)));return}
      }
    }
    // Now and then it looks elsewhere.
    if(roll()<.22)b.want=round(b.axis+(roll()<.5?-1:1)*(1+Math.floor(roll()*4)))
    const name=choose(roll,wishes[b.n][roof||spot.narrow?2:spot.level===platform.top?0:1],b.past)
    begin(b,name,t)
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
      b.wait=true;b.calm=false;b.plan=null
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
        b.wait=b.calm=true;b.plan=null
      }
      if(!day)leave=t+20
    }
    if(day&&t>=guard){guard=t+.2;watch(t)}
    for(const b of birds){
      if(b.wait&&t>=b.go&&b.mode!=='fly'&&b.mode!=='hop'&&!busy(b)){
        if(b.mode==='gone'){
          b.wait=false
          if(b.to.kind!=='away'){
            const from=covers[Math.floor(roll()*covers.length)]
            b.x=from.x;b.y=from.y;b.s=from.s
            prepare(b,b.to);take(b,b.to,t)
          }
          b.to=null
        }else if(!b.plan){
          // While it waited, somebody may have come to the place.
          if(b.to.kind!=='away'&&feared(b.to,b.to,t+2,2.4))b.to=pick('roof')
          b.want=prepare(b,b.to);b.habit=null;forget(b);b.next=t
        }
        else if(b.axis!==b.want){if(t>=b.next)turn(b,t)}
        else if(t>=b.next){b.wait=false;take(b,b.to,t);b.to=null}
      }
      else if(b.mode==='fly'){if(t>=b.start+b.span){b.axis=b.land;sit(b,b.goal,t)}}
      else if(b.mode==='hop'){
        const u=Math.min(1,(t-b.start)/b.span)
        settle(b,b.ax+(b.dx-b.ax)*u,b.ay+(b.dy-b.ay)*u,b.as+(b.ds-b.as)*u)
        if(u>=1){b.mode='sit';b.next=t+tick*(b.hops?b.pause:3)}
      }
      else if(b.mode==='sit'&&(!b.wait||busy(b))&&t>=b.next){if(b.axis!==b.want)turn(b,t);else act(b,t)}
      else if(b.mode==='sit'&&!b.wait&&b.n>=count()){b.to=covers[b.n%covers.length];b.wait=b.calm=true;b.go=t;b.plan=null}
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
    for(const b of birds){b.spot=b.goal=b.to=b.plan=null;b.wait=false;b.mode='gone';b.past=[];b.habit=null}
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
      let name=b.axis!==b.want?'crouch':b.habit?b.habit[Math.min(b.at,b.habit.length-1)][0]:b.angry?'dare':'stand',high=0
      if(b.mode==='hop'){
        const u=Math.min(1,(t-b.start)/b.span)
        high=(1.6+16*b.reach)*4*u*(1-u)
        name=b.angry?'dare':u<.12||u>.9?'crouch':'hop'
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
