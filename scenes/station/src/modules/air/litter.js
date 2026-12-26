import {gust,period} from '../wind.js'
import {dice} from '../stage.js'
import {hourOfDay} from '../settings.js'
import {troupe} from '../birds/puppets.js'
import {during,ease} from '../birds/chance.js'

// What the wind carries: seeds of the dandelion, single leaves and petals. A gust tears them off,
// they turn, sink, lie for a while and run on with the next gust. Played from the start of the present
// half minute, so that a moment always looks the same.
const most=26,half=30,{sin,cos,max,min,floor}=Math
// Where they come from: box in pixels, pixels per metre, height of the ground there.
const places={
  clock:[146,633,8,8,124,136,-.2],left:[60,120,150,150,34,70,-.2],edge:[-20,140,6,330,70,170,-.2],near:[-40,120,10,330,170,290,-.2],roof:[704,128,84,60,88,100,.845],
  right:[800,30,330,120,80,130,.845],low:[180,630,70,20,120,135,-.2],bed:[985,440,170,60,96,110,.845]
}
const kinds={
  seed:{fall:.06,ride:.62,lift:.85,size:1.6,from:['clock','clock','clock','clock','clock','near']},
  leafGreen:{fall:.5,ride:.68,lift:.38,size:1.55,from:['left','near','roof','near','right','near']},
  leafYellow:{fall:.46,ride:.72,lift:.42,size:1.5,from:['near','edge','right','near']},
  leafRust:{fall:.5,ride:.7,lift:.38,size:1.45,from:['near','roof','right']},
  petalWhite:{fall:.3,ride:.7,lift:.4,size:1.6,from:['low','bed','near']},
  petalYellow:{fall:.32,ride:.7,lift:.4,size:1.5,from:['bed','low']}
}
const names=['leafGreen','leafGreen','leafYellow','leafRust','petalWhite','petalWhite','petalYellow']

export function litter(world){
  const {settings}=world,all=troupe(world.stage,most),bits=Array.from({length:most},()=>({on:false,kind:null,name:'',x:0,y:0,vx:0,vy:0,s:0,floor:0,turn:0,spin:0,roll:0,rate:0,age:0,still:0,life:0,hold:0}))
  let roll=dice(1),wait=0,puff=0
  function shed(name){
    const bit=bits.find(one=>!one.on)
    if(!bit)return
    const kind=kinds[name],[x,y,w,h,a,b,level]=places[kind.from[floor(roll()*kind.from.length)]]
    bit.on=true;bit.kind=kind;bit.name=name
    bit.x=x+roll()*w;bit.y=y+roll()*h;bit.s=a+(b-a)*roll()
    bit.floor=max(bit.y+bit.s*.12,397+bit.s*(1.95-level)*(.94+.1*roll()))
    bit.vx=0;bit.vy=0;bit.turn=roll()*6.283;bit.spin=(roll()-.5)*2.2;bit.roll=roll()*6.283;bit.rate=(1.6+roll()*2.4)*(roll()<.5?-1:1)
    bit.age=0;bit.still=0;bit.life=name==='seed'?2+roll()*3:9+roll()*13;bit.hold=1.05+roll()*.35
  }
  function step(t,dt){
    const wind=settings.wind,clock=t%period,day=during(hourOfDay(settings,t),7,18.2,.7)
    // More in a gust, nothing without wind.
    wait-=dt
    if(wait<=0){
      const x=roll()*900,g=gust(x,400,clock)
      wait=.35+roll()*.5
      if(roll()<wind*max(0,g-.58)*(1.5+.9*day))shed(names[floor(roll()*names.length)])
      if(day>.5&&wind>.15&&gust(150,640,clock)*min(1.3,wind+.25)>1.02&&roll()<.17)puff=1+floor(roll()*2.6)
    }
    if(puff>0&&roll()<dt*7){puff--;shed('seed')}
    for(const bit of bits){
      if(!bit.on)continue
      const {kind}=bit,g=gust(bit.x,bit.y,clock)
      bit.age+=dt
      if(bit.still>0){
        bit.still+=dt
        // The next strong gust takes it along.
        if(wind*g>bit.hold&&roll()<dt*2.5){bit.still=0;bit.vy=-bit.s*(.35+.7*roll())*min(1.4,wind);bit.vx=bit.s*.6}
        else if(bit.still>bit.life)bit.on=false
        continue
      }
      const k=1-Math.exp(-dt*(bit.name==='seed'?3.2:2.1)),swing=sin(bit.roll)
      bit.vx+=(bit.s*(wind*g*kind.ride+.26*swing)-bit.vx)*k
      bit.vy+=(bit.s*(kind.fall*(1-.35*cos(bit.roll))-wind*kind.lift*max(0,g-.62)+.12*sin(clock*2.3+bit.life*5))-bit.vy)*k
      bit.x+=bit.vx*dt;bit.y+=bit.vy*dt
      // Seeds come nearer on their way.
      if(bit.name==='seed')bit.s*=1+.04*dt
      bit.roll+=bit.rate*dt*(.6+.6*wind*g)
      bit.turn+=bit.spin*dt*(.5+.5*wind*g)
      if(bit.y>=bit.floor&&bit.vy>0){bit.y=bit.floor;bit.still=dt;bit.roll=1.08+.24*sin(bit.life*9)}
      if(bit.x>1320||bit.y<-60||bit.y>760)bit.on=false
    }
  }
  function seek(t){
    const start=max(0,floor(t/half-.4))*half
    roll=dice(floor(start/half)*31+5)
    for(const bit of bits)bit.on=false
    wait=puff=0
    for(let now=start;now<t-.001;){const next=min(t,now+1/30);step(next,next-now);now=next}
  }
  return {order:70,step,seek,draw(values){
    all.clear()
    for(const bit of bits){
      if(!bit.on)continue
      const k=bit.s*bit.kind.size/100*ease(0,.25,bit.age)*(bit.still?1-ease(bit.life-.7,bit.life,bit.still):1)
      if(k<.02)continue
      if(bit.name==='seed'){
        // The umbrella leads, the seed hangs below and trails.
        const lean=max(-.9,min(.9,bit.vx/bit.s*.42+.18*sin(bit.roll*.6))),c=cos(lean),s=sin(lean)
        all.put('seed',bit.x,bit.y,k*c,k*s,k*s,-k*c,1)
      }else{
        const c=cos(bit.turn),s=sin(bit.turn),tilt=cos(bit.roll),bend=.3*sin(bit.roll)
        // Turned over it shows its paler back in the shade.
        all.put(bit.name,bit.x,bit.y,k*c,k*s*(bit.still?.55:1),k*(s*tilt+c*bend),k*(-c*tilt+s*bend)*(bit.still?.8:1),bit.still||tilt>0?1:.55)
      }
    }
    all.draw(values)
  }}
}
