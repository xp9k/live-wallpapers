import {hourLength,hourOfDay} from '../settings.js'
import {fly,steer,vector} from './puppets.js'
import {between,chance,during,ease,often} from './chance.js'
import {course,rising,roam} from './axes.js'

// Far birds in the gap between the crowns and the roof: a kite that circles, swallows, a flock that
// crosses at dusk, crows down the valley. All but the kite fly along the 16 axes (axes.js) with short curves
// between them. They come from behind the trees or from outside and go there again. All paths are
// functions of the time.
const kite={arm:'kiteArm',hand:'kiteHand',tail:'kiteTail',trunk:'kiteTrunk',root:[4,2],reach:35,least:.4}
const swallow={arm:'swallowArm',hand:'swallowHand',tail:'swallowTail',trunk:'swallowTrunk',root:[1,1.6],reach:6.4,least:.5}
const crow={arm:'crowArm',hand:'crowHand',tail:'crowTail',trunk:'crowTrunk',root:[3,4],reach:21,least:.45,both:true}
const starling={arm:'smallArm',tail:'smallTail',trunk:'smallTrunk',root:[1.2,2],reach:1,least:.5,both:true}
const bat={arm:'batArm',hand:'batHand',trunk:'batTrunk',root:[1,.4],reach:6,least:.8,both:true,dull:.85,size:1.35}

const {sin,cos}=Math,turn=Math.PI*2
const back=vector(),here=vector(),next=vector(),heading=vector(),lift=vector(),lamp=vector()
const pose={arm:0,hand:0,sweep:0,back:0,now:1,far:0,cover:1,lamp,trunk:undefined,wingless:false}
// Flies a bird along a path of pixels: path(out,time) gives x, y and the distance in metres. The way and the
// lean into the curve come from the path itself: the body lies along its movement on the picture.
function follow(troupe,body,path,t,tilt,lean=1){
  const h=.03
  path(back,t-h);path(here,t);path(next,t+h)
  const s=1000/here.z,x=(next.x-back.x)/2/h/s,y=(next.y-back.y)/2/h/s
  steer(heading,x,y,-(next.z-back.z)/2/h,tilt)
  lift.x=(next.x-2*here.x+back.x)/h/h/s*lean
  lift.y=9.8-(next.y-2*here.y+back.y)/h/h/s*.35
  lift.z=-(next.z-2*here.z+back.z)/h/h*lean
  if(lift.y<3)lift.y=3
  // No bird lies on its side.
  const aside=Math.hypot(lift.x,lift.z),most=lift.y*1.3
  if(aside>most){lift.x*=most/aside;lift.z*=most/aside}
  fly(troupe,body,here.x,here.y,s*(body.size||1),heading,lift,tilt,pose)
}
// Birds of a kind that come again and again, every one on a way of its own. each: seconds from one visit to the
// next, plan(way,roll,one): lays the way. They come only at hours when their kind is there from the start.
function visitors(most,{each,shift,seed,legs=90,bend,open},plan){
  const all=Array.from({length:most},(_,one)=>({one,n:NaN,since:0,here:false,way:course(legs,bend)}))
  const find=(one,t)=>{
    const bird=all[one],n=Math.floor((t+one*shift)/each)
    bird.since=t+one*shift-n*each
    if(n!==bird.n){
      let k=0
      bird.n=n;bird.here=false
      plan(bird.way,()=>chance(one*1000+seed,n,++k),one)
    }
    // Who is here stays until its way ends, also when the hour is changed by hand.
    bird.here=bird.since<bird.way.end&&(bird.here||open(-bird.since)>.99)
    return bird
  }
  return Object.assign(find,{forget(){for(const bird of all)bird.here=false}})
}

export function sky(world,troupe){
  // How much of every kind is there, 0..1, slowly followed: the rest of the way they fly off.
  const there={kite:0,swallows:0,crows:0,bats:0},pace={kite:0,swallows:0,crows:0,bats:0}
  let last=0,hour=0
  // How far a kind has gone, also a moment before or after.
  const gone=(key,t)=>(1-Math.max(0,Math.min(1,there[key]+pace[key]*(t-last))))**2
  const hours={kite:h=>during(h,8.6,16.4),swallows:h=>during(h,6.3,18.35),crows:h=>during(h,6.2,18.3),bats:h=>Math.max(during(h,18.25,20.6),during(h,4.2,5.3))}
  const wanted=()=>({kite:hours.kite(hour),swallows:hours.swallows(hour),crows:hours.crows(hour),bats:hours.bats(hour)})
  // Was a kind there some seconds from now?
  const open=key=>by=>hours[key](hour+by/hourLength(world.settings))
  function step(t,dt){
    last=t
    hour=hourOfDay(world.settings,t)
    const now=wanted()
    for(const key in there){const by=Math.max(-dt/9,Math.min(dt/9,now[key]-there[key]));there[key]+=by;pace[key]=by/dt||0}
  }
  function seek(t){last=t;hour=hourOfDay(world.settings,t);Object.assign(there,wanted());for(const key in pace)pace[key]=0;swallows.forget();crows.forget();bats.forget()}

  // The kite comes from behind the trees, rises in circles through the gap and drifts off.
  let visit=0
  function circling(o,t){
    const u=t-visit*250,way=visit%2?1:-1,spin=chance(visit,3)<.5?1:-1,a=spin*(u*turn/14+chance(visit,1)*turn)
    const across=(u-80)/80,r=between(38,54,chance(visit,2))*(1+.12*sin(u*.09))
    o.x=390+way*across*265+cos(a)*r+sin(u*.21)*7
    o.y=between(120,190,chance(visit,4))-across*26-gone('kite',t)*330-sin(a)*r*.3+sin(u*.13)*6
    o.z=88-sin(a)*r/11
  }
  let one=0,bird=null
  // Swallows sweep in wide loops over the valley and behind the crowns and the roof.
  const swallows=visitors(5,{each:118,shift:1.7,seed:21,legs:260,bend:.34,open:open('swallows')},(way,roll,one)=>{
    const left=roll()<.6,y=130+roll()*90
    roam(way,{roll,from:left?[90,y]:[605+roll()*30,222],to:roll()<.5?[90,150+roll()*80]:[618,224],axis:left?8:0,
      place:[385,150,185,78],deep:[27,42],speed:7.6+roll()*1.6,time:[.3,1.35],seconds:58+roll()*8+one*2})
  })
  function sweeping(o,t){
    bird.way.spot(o,bird.since+t-last)
    const g=gone('swallows',t)
    o.x+=g*24*1000/34*(one%2?1:-1);o.y-=g*11*1000/34
  }
  const crows=visitors(3,{each:104,shift:39,seed:43,legs:90,bend:.8,open:open('crows')},(way,roll)=>{
    const left=roll()<.5
    roam(way,{roll,from:left?[150,222+roll()*16]:[596,214],to:roll()<.5?[150,225+roll()*14]:[600,216],axis:left?8:0,
      place:[365,222,95,30],deep:[82,112],speed:5.4+roll(),time:[1.1,4.2],wild:1,seconds:72+roll()*14})
  })
  function valley(o,t){
    bird.way.spot(o,bird.since+t-last)
    const g=gone('crows',t)
    o.x+=g*300;o.y-=g*40
  }
  // A loose crowd crosses: every bird keeps its place in it and takes the curves where the first one took them.
  let birds=1
  const crowd=course(8,1.6)
  let crossing=NaN
  function cross(){
    crossing=visit
    const right=visit%2!==0,up=chance(visit,6)<.6?1:-1,part=k=>.7+.6*chance(visit,k)
    crowd.begin(right?-560:1420,between(125,185,chance(visit,5))+up*22,87)
    for(const [e,long] of [[0,830*part(21)],[up,230*part(22)],[0,330*part(23)],[-up,170*part(24)],[0,1500]])crowd.leg(rising(right,e),long,90)
  }
  function passing(o,t){
    const a=chance(one,11)-.5,b=chance(one,12)-.5,c=chance(one,13)
    crowd.spot(o,t-visit*96+a*1.25+.4)
    o.y+=b*46+4*sin(t*.47+one*1.7)+2.4*sin(t*1.1+c*9)
    o.x+=7*sin(t*.55+one*2.4)+5*sin(t*.21+c*6)
    o.z=74+c*26
  }
  // Bats: short legs and quick turns, one over the rails, the others against the sky.
  const bats=visitors(3,{each:83,shift:31,seed:67,legs:320,bend:.24,open:open('bats')},(way,roll,one)=>{
    const near=one===0,left=roll()<.7,y=60+roll()*120
    roam(way,{roll,from:left?[-50,y]:[y*2+80,-45],to:roll()<.7?[-50,70+roll()*120]:[200+roll()*260,-45],axis:left?8:4,
      place:near?[330,235,270,120]:[400,150,210,78],deep:near?[10,16]:[17,25],speed:near?3.3:3.9,time:[.22,.8],seconds:62+roll()*9,least:.55})
  })
  function fluttering(o,t){
    bird.way.spot(o,bird.since+t-last)
    const g=gone('bats',t),s=one?47:77
    o.x+=g*8*s;o.y-=g*7*s
  }
  function begin(values){[lamp.x,lamp.y,lamp.z]=values.toLamp;pose.cover=1;pose.sweep=pose.back=0;pose.now=1}
  return {step,seek,
    far(values){
      begin(values)
      const t=last,{settings}=world
      if(settings.animals==='none')return
      visit=Math.floor(t/250)
      const u=t-visit*250
      if(u<166&&there.kite>.02){
        // Mostly gliding; a few slow strokes now and then. The hands tremble on the air.
        const power=ease(.93,.99,sin(t*.37+1)),beat=sin(t*turn*1.7)
        pose.far=.24
        pose.arm=.1+power*beat*.42;pose.hand=.22+power*(beat*.3-cos(t*turn*1.7)*.4)+.04*sin(t*3.1);pose.sweep=.16
        pose.cover=ease(0,4,u)*(1-ease(162,166,u))
        follow(troupe,kite,circling,t,.42,.8)
        pose.cover=1
      }
      for(one=0;one<often(settings,2,3,5);one++){
        if(there.swallows<.03)continue
        bird=swallows(one,t)
        if(!bird.here)continue
        const work=ease(-.2,.5,sin(t*.93+one*2.1)+.35*sin(t*2.3+one)),beat=sin(t*turn*5.2+one)
        pose.far=.16
        pose.arm=.12+work*beat*.75;pose.hand=.05+work*(beat*.5-cos(t*turn*5.2+one)*.35);pose.sweep=.25+(1-work)*.35;pose.back=.05
        follow(troupe,swallow,sweeping,t,.3,.55)
      }
      for(one=0;one<often(settings,1,2,3);one++){
        if(there.crows<.03)continue
        bird=crows(one,t)
        if(!bird.here)continue
        const work=ease(-.5,.2,sin(t*.5+one*2.7)),beat=sin(t*turn*2.3+one*2)
        pose.far=.46
        pose.arm=.12+work*beat*.6;pose.hand=.1+work*(beat*.45-cos(t*turn*2.3+one*2)*.4);pose.sweep=.12;pose.back=0
        follow(troupe,crow,valley,t,.3,.8)
      }
      visit=Math.floor(t/96)
      const w=t-visit*96,dusk=during(hour,16.9,18.9)
      if(visit!==crossing)cross()
      birds=often(settings,9,17,27)
      if(w<30&&dusk>.05)for(one=0;one<birds;one++){
        if(chance(one,14)>dusk*1.2)continue
        const rate=4.2+chance(one,15),own=chance(one,16)*9,work=ease(-.75,-.35,sin(t*1.3+own))
        pose.far=.38
        pose.arm=.1+work*sin(t*turn*rate+own)*.85-(1-work)*.1;pose.back=.05+(1-work)*.7
        follow(troupe,starling,passing,t,.25,.6)
      }
    },
    near(values){
      begin(values)
      if(there.bats<.02)return
      for(one=0;one<often(world.settings,1,2,3);one++){
        bird=bats(one,last)
        if(!bird.here)continue
        const t=last,beat=sin(t*turn*7.3+one*2)
        pose.far=one?.12:.04
        // Seen half from below, and no stroke goes so far that both wings turn their edge to the eye.
        pose.arm=.06+beat*.42;pose.hand=.04+beat*.3-cos(t*turn*7.3+one*2)*.26;pose.sweep=.1+.12*(1-beat);pose.back=0
        follow(troupe,bat,fluttering,last,.85,.35)
      }
    }
  }
}
