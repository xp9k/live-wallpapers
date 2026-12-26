import {gust,period} from '../wind.js'
import {hourOfDay} from '../settings.js'
import {fly,norm,steer,vector} from './puppets.js'
import {between,chance,during,ease,often} from './chance.js'
import {aside,course,down,nearest,rising,round,split,turns} from './axes.js'

// Butterflies go from flower to flower and rest with slowly opening wings; dragonflies stand in the
// air over the rails and dart. Both go along the 16 axes (axes.js), the body ahead. Functions of the
// time: every trip is drawn by lot from its number.
const {sin,cos,floor,abs,sign,min,max,hypot}=Math,turn=Math.PI*2
const kinds=['white','blue','yellow','white','blue','yellow','white'].map((name,n)=>({arm:name,trunk:'moth',root:[.12,.1],reach:1,least:.6,dull:.62,size:name==='blue'?1.6:1.85,rate:name==='blue'?7.1:5.6,rest:n*.37}))
const flies=['red','pale','red','red','pale'].map(trunk=>({arm:'glass',trunk,root:[.1,.1],reach:1,least:.35,dull:.9,both:true}))
// The painted flowers: x, y, pixels per metre there.
const flowers=[
  [[181,634,128],[195,635,129],[122,660,139],[102,679,148],[208,640,131],[168,656,137],[245,553,86],[238,545,83],[284,556,88],[242,633,126],[260,641,130]],
  [[1156,439,106],[1166,443,107],[1160,449,107],[1136,461,108],[1149,473,109],[1133,502,114],[1141,497,113],[990,449,96],[998,458,97],[985,440,96],[1034,440,98],[1083,484,108],[978,463,96]],
  [[716,593,150],[722,600,150],[706,601,150],[735,604,152]]
]
const trip=[23,29,26,33,31,24,28],heading=vector(),lift=vector(0,1,0),lamp=vector()
const pose={arm:0,hand:0,sweep:0,back:0,now:1,far:0,cover:1,lamp,trunk:undefined,wingless:false}
const a=[0,0,0],b=[0,0,0],from=[0,0,0],to=[0,0,0]
const here=vector(),before=vector(),after=vector()
// Heading from one direction to another while they turn.
const veer=(o,p,q,x)=>{o.x=p.x+(q.x-p.x)*x;o.y=p.y+(q.y-p.y)*x;o.z=p.z+(q.z-p.z)*x+.6*sin(x*Math.PI)*(p.x*q.x<0?1:0)}

export function meadow(world,troupe){
  const there={moths:0,dragons:0},pace={moths:0,dragons:0}
  let last=0,hour=0
  // How far they have gone, also a moment before or after.
  const gone=(key,by)=>(1-max(0,min(1,there[key]+pace[key]*by)))**2
  const wanted=()=>({moths:during(hour,7.6,17.3,.4),dragons:during(hour,12.6,18,.4)})
  function step(t,dt){
    last=t
    hour=hourOfDay(world.settings,t)
    const now=wanted()
    for(const key in there){const by=max(-dt/7,min(dt/7,now[key]-there[key]));there[key]+=by;pace[key]=by/dt||0}
  }
  function seek(t){last=t;hour=hourOfDay(world.settings,t);Object.assign(there,wanted());pace.moths=pace.dragons=0}

  // The flower of trip n. They stay at one bed for some trips; no two of them on one flower.
  function flower(i,n,o){
    const bed=chance(i,floor((n+i)/3),21),list=flowers[bed<.47?0:bed<.88?1:2],spread=Math.max(1,floor(list.length/kinds.length))
    const one=list[(i*spread+floor(chance(i,n,22)*spread)+n+list.length)%list.length]
    o[0]=one[0];o[1]=one[1];o[2]=one[2]
  }
  const stay=(i,n)=>between(6,12,chance(i,n,23))
  // Lays the way of trip n: up from the flower, some turns to and fro, and down onto the next flower.
  function lay(i,n,way,bird){
    let k=0,x,y,left
    const roll=()=>chance(i,n,100+ ++k),time=trip[i]-stay(i,n),all=[]
    flower(i,n,from);flower(i,n+1,to)
    const [x0,y0,s0]=from,[x1,y1,s1]=to,far=hypot(x1-x0,y1-y0),pace=max((s0+s1)*.31,far*1.15/time)
    let axis=rising(x1===x0?roll()<.5:(x1>x0)!==(roll()<.25),1+floor(roll()*2.6))
    x=x0;y=y0;left=pace*time
    const go=l=>{all.push([axis,l]);x+=aside[axis]*l;y+=down[axis]*l;left-=l}
    go(pace*between(.7,1.2,roll()))
    // It keeps near the two flowers and above them.
    const inside=(axis,l)=>{
      const a=x+aside[axis]*l,b=y+down[axis]*l
      return a>max(20,min(x0,x1)-75)&&a<max(x0,x1)+75&&b>min(y0,y1)-105&&b<max(y0,y1)-8
    }
    while(all.length<17){
      const home=turns(axis,nearest(x1-x,y1-y)),rest=hypot(x1-x,y1-y),straight=left<rest*1.6
      let l=pace*between(1.1,2.4,roll()),want=home
      if(left-l<rest*1.12+pace*.6)break
      for(let n=0;n<6&&!(straight&&!n);n++){
        want=(roll()<.5?-1:1)*(n>3?3:1+floor(roll()*2))
        if(inside(round(axis+want),l))break
        if(n===5){want=home;l*=.6}
      }
      axis=round(axis+sign(want)*min(2,abs(want)))
      go(abs(want)>2?l*.45:l)
    }
    let pair
    for(let n=0;;n++){
      pair=split(x1-x,y1-y)
      // From above onto the flower.
      if(down[pair[0]]>down[pair[2]])pair=[pair[2],pair[3],pair[0],pair[1]]
      const off=turns(axis,pair[0])
      if(abs(off)<3||n>4)break
      axis=round(axis+sign(off)*2);go(pace*.4)
    }
    for(let i=0;i<4;i+=2)if(pair[i+1]>1)all.push([pair[i],pair[i+1]])
    // The last piece more slowly.
    const slow=all.map(([,l],i)=>i<all.length-1?l:l*1.4),sum=slow.reduce((a,b)=>a+b),mid=(s0+s1)/2*between(1.15,1.7,roll())
    way.begin(x0,y0,s0)
    all.forEach(([axis,l],i)=>{
      const done=(i+1)/all.length,s=i===all.length-1?s1:between(s0,s1,done)+(mid-(s0+s1)/2)*sin(done*Math.PI)
      way.go(aside[axis]*l,down[axis]*l,s-way.z,slow[i]/sum*time)
    })
    bird.first=all[0][0];bird.last=all[all.length-1][0]
  }
  const moths=kinds.map(()=>({n:NaN,way:course(26,.62),first:0,last:0,came:0}))
  // The place without the strokes: the way and the slow push of the air.
  function drifts(i,o,v,t,time,wind){
    const {way}=moths[i],calm=ease(0,.05,v/way.end)*(1-ease(.95,1,v/way.end))
    way.spot(o,v)
    const g=wind*(gust(o.x,o.y,time%period)-.4),go=gone('moths',time-last)
    o.x+=calm*(g*3.5+o.z*.006*sin(t*2.9+i*3))+go*260
    o.y+=calm*(o.z*.007*sin(t*3.7+i)-g)-go*760
  }
  const dir=vector(),rest=vector()
  const point=(o,axis,near)=>steer(o,aside[axis],down[axis],near,-.38)
  function butterfly(i,t){
    const kind=kinds[i],bird=moths[i],long=trip[i],n=floor(t/long+kind.rest),u=(t/long+kind.rest-n)*long,wind=world.settings.wind,sits=stay(i,n)
    if(n!==bird.n){lay(i,n-1,bird.way,bird);bird.came=bird.last;lay(i,n,bird.way,bird);bird.n=n}
    flower(i,n,from)
    const depth=t=>1.1*sin(t*.7+i*1.9)+.5
    if(u<sits){
      // At rest on the flower, which the wind rocks. Closed wings open slowly, now and then. It looks to where
      // it came from the air, and turns to where it will go.
      const g=wind*gust(from[0],from[1],last%period),off=1-ease(sits-.3,sits,u)
      const x=from[0]+(g*1.6+wind*.4*sin(t*1.7+i))*off*ease(0,.3,u),y=from[1]+(g*.4-.8)*off*ease(0,.3,u),open=ease(1.2,2.2,u)*(.5-.5*cos((u-1.2)*turn/between(2.6,4,chance(i,n,25))))*(1-ease(sits-1,sits-.4,u))
      const came=aside[bird.came]<0?-1:1,goes=aside[bird.first]<0?-1:1
      rest.x=came*.8;rest.y=.45;rest.z=between(.1,.7,chance(i,n,26))
      point(dir,bird.came,depth(t-u))
      veer(heading,dir,rest,ease(0,.5,u))
      if(u>sits-1.5){
        dir.x=goes*.8;dir.y=.45;dir.z=rest.z
        veer(heading,rest,dir,ease(sits-1.5,sits-.7,u))
        if(u>sits-.6){rest.x=dir.x;point(dir,bird.first,depth(t-u+sits));veer(heading,rest,dir,ease(sits-.6,sits,u))}
      }
      pose.arm=between(between(.9,1.42,ease(0,.35,u)),.3,open)
      const go=gone('moths',0)
      fly(troupe,kind,x+go*260,y-go*760,from[2]*kind.size,heading,lift,-.38,pose)
      return
    }
    const v=u-sits,h=.04,time=last
    drifts(i,here,v,t,time,wind);drifts(i,before,v-h,t-h,time-h,wind);drifts(i,after,v+h,t+h,time+h,wind)
    const s=here.z,calm=ease(0,.05,v/bird.way.end)*(1-ease(.95,1,v/bird.way.end)),dx=after.x-before.x,dy=after.y-before.y
    // Every stroke lifts it, between strokes it sinks: the skipping flight. The body keeps to the way.
    const phase=t*turn*kind.rate*.5+i,glide=ease(.5,.95,sin(t*1.9+i*2.3)+.3*sin(t*4.7+i)),beat=cos(phase)
    steer(heading,dx,dy,hypot(dx,dy)*depth(t),-.38)
    pose.arm=between(.42+beat*.98,.3,glide)
    fly(troupe,kind,here.x,here.y+calm*s*.04*(1-glide)*sin(phase-.6),s*kind.size,heading,lift,-.38,pose)
  }
  // Where a dragonfly stands for the moment n: over the bed of the rails, near or far, some stands not far
  // from each other, then elsewhere.
  function stand(i,n,o){
    const part=floor(n/5),deep=between(535,770,chance(i,part,61)),s=(deep-397)/2.15*between(1,1.35,chance(i,part,65)),edge=310+(deep-397)*.95
    const x=max(40,between(edge-430,edge+60,chance(i,part,63))),y=deep-between(.85,1.35,chance(i,part,62))*(deep-397)/2.15
    o[0]=x;o[1]=y;o[2]=s
    for(let k=part*5+1;k<=n;k++){
      const right=abs(o[0]-x)>.5*s?o[0]<x:chance(i,k,64)<.5,up=abs(o[1]-y)>.2*s?(o[1]>y?1:-1):chance(i,k,66)<.5?1:-1
      const axis=rising(right,up*floor(chance(i,k,67)*2.7)),l=s*between(.4,1.1,chance(i,k,68))
      o[0]+=aside[axis]*l;o[1]+=down[axis]*l
    }
  }
  const dragons=flies.map(()=>({n:NaN,way:course(3,.16),came:0,goes:0,far:0}))
  function dart(i,n,bird){
    stand(i,n,a);stand(i,n+1,b)
    bird.goes=split(b[0]-a[0],b[1]-a[1])
    bird.goes=bird.goes[1]>1?bird.goes[0]:bird.goes[2]
    stand(i,n-1,a);stand(i,n,b)
    const [p,lp,q,lq]=split(b[0]-a[0],b[1]-a[1]),l=lp+lq,time=max(.42,min(1.3,l/b[2]/4.6))
    bird.way.begin(a[0],a[1],a[2])
    if(lp>1){bird.way.go(aside[p]*lp,down[p]*lp,(b[2]-a[2])*lp/l,time*lp/l);bird.came=p}
    if(lq>1){bird.way.go(aside[q]*lq,down[q]*lq,(b[2]-a[2])*lq/l,time*lq/l);bird.came=q}
    bird.n=n
  }
  function dragonfly(i,t){
    const long=2.3+i*.41,n=floor(t/long),u=t-n*long,bird=dragons[i]
    if(n!==bird.n)dart(i,n,bird)
    const {way}=bird,time=way.end,w=world.settings.wind*gust(way.x,way.y,t%period),go=gone('dragons',0),near=between(-.7,.9,chance(i,n,69))
    const moving=u<time,q=ease(0,time,u)*time
    way.spot(here,q)
    if(moving){
      way.spot(before,q-.02);way.spot(after,q+.02)
      steer(heading,after.x-before.x,after.y-before.y,hypot(after.x-before.x,after.y-before.y)*between(chance(i,n-1,69)*1.6-.7,near,q/time),-.4)
    }else{
      // It stands level and turns to where it will dart.
      const came=aside[bird.came]<0?-1:1,goes=aside[bird.goes]<0?-1:1
      rest.x=came;rest.y=.12;rest.z=near
      point(dir,bird.came,near);norm(dir)
      veer(heading,dir,rest,ease(time,time+.35,u))
      if(u>long-.75){dir.x=goes;dir.y=.12;dir.z=near;veer(heading,rest,dir,ease(long-.75,long-.3,u))}
      if(u>long-.3){rest.x=goes;point(dir,bird.goes,near);norm(dir);veer(heading,rest,dir,ease(long-.3,long,u))}
    }
    const still=.8*ease(time,time+1,u)*(1-ease(long-.8,long,u))
    // Wings too fast for the eye: two drawings in turn.
    pose.arm=floor(t*30)%2?.34:-.16
    fly(troupe,flies[i],here.x+still*(w*1.4*sin(t*1.3+i)+.9*sin(t*2.1+i*2))+go*420,here.y+still*(sin(t*2.7+i)+w*.45*sin(t*3.9))-go*600,here.z*1.4,heading,lift,-.4,pose)
  }
  return {step,seek,draw(values){
    [lamp.x,lamp.y,lamp.z]=values.toLamp
    pose.now=1
    if(there.moths>.01)for(let i=0;i<often(world.settings,2,4,7);i++)butterfly(i,last+i*7.7)
    if(there.dragons>.01)for(let i=0;i<often(world.settings,1,3,5);i++)dragonfly(i,last)
  }}
}
