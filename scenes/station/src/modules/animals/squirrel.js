import {painter,coat,curve,closed,blob,stroke,oval,lit,shaded,deep,line,under} from './ink.js'
import {climbing,skull,chain,clamp,mix,ease,sometimes,between,chance} from './body.js'
import {life,glance,welcome} from './life.js'
import {way,ledge,ways,open,shade,hedge} from './way.js'
import {edges,behind} from './tree.js'
import {catAt} from './cat.js'
import {shibaAt} from './shiba.js'
import {platform} from '../layout.js'

// A red squirrel on the big tree behind the board.
const fur='#b9703a',pale='#f1e4cb',dusky='#8a4f2c',ink='#38241a',nut='#c79a55'
const run={hip:[-6,4.4,0,3.8],mid:[0,4.8,0,3.4],chest:[5,4.5,0,3.1],neck:[8,5.7,0,2.3],head:[10.4,7,0,1],look:[0,0],
  thighN:[-5.6,3.8,2.2,3],kneeN:[-2.6,2.4,3,1.5],heelN:[-6.8,.9,3.1,.9],toeN:[-3.2,.7,3.5,.9],thighF:[-5.6,3.8,-2.2,3],kneeF:[-2.6,2.4,-3,1.5],heelF:[-6.8,.9,-3.1,.9],toeF:[-3.2,.7,-3.5,.9],
  shoulderN:[5.2,3.7,1.6,2],elbowN:[4.6,2,2.4,1.1],pawN:[7.4,.7,2.6,.9],shoulderF:[5.2,3.7,-1.6,2],elbowF:[4.6,2,-2.4,1.1],pawF:[7.4,.7,-2.6,.9],
  tail0:[-8.4,5.2,0],tail1:[-12.2,8,0],tail2:[-17,7.6,0],tail3:[-21.6,5.4,0],tail4:[-26.6,7.8,0],eyes:[1]}
const sit={hip:[-2,4.6,0,4.2],mid:[-.8,8.6,0,3.7],chest:[1,12,0,3],neck:[2.3,14.4,0,2.3],head:[4,16.6,0,1],look:[-8,0],
  thighN:[-.4,4,2.5,3.4],kneeN:[2.6,3,3.2,1.6],heelN:[-1.2,.9,3.2,.9],toeN:[3.8,.8,3.4,1],thighF:[-.4,4,-2.5,3.4],kneeF:[2.6,3,-3.2,1.6],heelF:[-1.2,.9,-3.2,.9],toeF:[3.8,.8,-3.4,1],
  shoulderN:[2,11.8,1.6,1.8],elbowN:[4.6,9.6,2.2,1.1],pawN:[6.9,12,.9,.9],shoulderF:[2,11.8,-1.6,1.8],elbowF:[4.6,9.6,-2.2,1.1],pawF:[6.9,12,-.9,.9],
  tail0:[-5,2.8,0],tail1:[-9.8,5,0],tail2:[-10.6,11.6,0],tail3:[-8.4,17.8,0],tail4:[-13.4,22.6,0],eyes:[1]}
// The long bound: stretched and gathered.
const long={...run,hip:[-7,5,0,3.6],chest:[6.6,5.4,0,2.9],neck:[9.8,6.4,0,2.2],head:[12.4,7.4,0,1],toeN:[-11,1.4,3.4,.9],heelN:[-8.8,2.6,3.1,.9],kneeN:[-5.6,3,3,1.5],toeF:[-11,1.4,-3.4,.9],heelF:[-8.8,2.6,-3.1,.9],kneeF:[-5.6,3,-3,1.5],pawN:[12,1.8,2.4,.9],elbowN:[8.6,3,2.4,1.1],pawF:[12,1.8,-2.4,.9],elbowF:[8.6,3,-2.4,1.1],
  tail1:[-12.8,7,0],tail2:[-18,6.8,0],tail3:[-23,5.2,0],tail4:[-28,6.2,0]}
const short={...run,hip:[-3.6,5.4,0,3.9],mid:[0,6.6,0,3.5],chest:[3.6,5,0,3.1],neck:[6.4,5.8,0,2.3],head:[8.8,6.8,0,1],toeN:[1.6,.7,4,.9],heelN:[-2,.9,3.6,.9],kneeN:[.4,3.2,3.4,1.5],toeF:[1.6,.7,-4,.9],heelF:[-2,.9,-3.6,.9],kneeF:[.4,3.2,-3.4,1.5],pawN:[3,.7,1.8,.9],elbowN:[3.4,2.2,2,1.1],pawF:[3,.7,-1.8,.9],elbowF:[3.4,2.2,-2,1.1],
  tail1:[-10.8,9,0],tail2:[-15.4,11,0],tail3:[-20.2,9,0],tail4:[-25,10.2,0]}
export const poses={run,sit,long,short}

export function drawSquirrel(b,p,sun,{forward,up,yaw=0,food=0,width=.42,bend}){
  const {paint}=b,view=bend||climbing(forward,up),paintPart=painter(b,sun,width,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,step:.5,...how})
  const near=view(0,0,1)[2]>=0?'N':'F',far=near==='N'?'F':'N',back=view(0,1,0)[2]
  const h=view(...p.hip),m=view(...p.mid),n=view(...p.chest),o=view(...p.neck)
  const hind=side=>{const t=view(...p['thigh'+side]);part(chain(view,p['thigh'+side],p['knee'+side],p['heel'+side],p['toe'+side]),{blend:1.2,seed:4,share:side===far&&back<.6?deep:shaded,fade:side===near&&back<.8?[t[0],t[1]-1.5,4.2]:undefined})}
  const fore=side=>{const s=view(...p['shoulder'+side]);part(chain(view,p['shoulder'+side],p['elbow'+side],p['paw'+side]),{blend:1,seed:5,share:side===far&&back<.6?deep:shaded,fade:[s[0],s[1],3.6]})}
  // The brush: thin at the root, broad in the middle, the edge broken by tufts of hair that lie towards the tip.
  const tail=()=>{
    const way=['tail0','tail1','tail2','tail3','tail4'].flatMap(k=>view(...p[k]).slice(0,2)),c=curve(way,false,6),n=c.length/2-1
    const wide=t=>mix(1.1,4.2,ease(t/.5))*(1-.9*ease((t-.6)/.42))
    // Beside the middle line: t along it, w across in half breadths, out in centimetres.
    const at=(t,w,out=0)=>{
      const f=clamp(t)*n,i=Math.min(n-1,Math.floor(f)),u=f-i,dx=c[2*i+2]-c[2*i],dy=c[2*i+3]-c[2*i+1],l=Math.hypot(dx,dy)||1,r=w*wide(t)+out,more=Math.max(0,t-1)*20
      return [c[2*i]+dx*u-dy/l*r+dx/l*more,c[2*i+1]+dy*u+dx/l*r+dy/l*more]
    }
    const edge=s=>{
      const out=[];let t=0
      for(let k=0;k<6;k++){
        const from=.2+k*.125+(chance(k,s,61)-.5)*.06,reach=(.45+.75*chance(k,s,62))*(1-k*.06)
        for(;t<from;t+=.05)out.push(at(t,s))
        out.push(at(from,s),at(from+.06,s,s*reach*.3),at(from+.12,s,s*reach*.7),at(from+.18,s,s*reach),at(from+.11,s*.9));t=from+.13
      }
      return out
    }
    const path=closed([[c[0]*1.5-c[2]*.5-(c[2]-c[0])*.8,c[1]*1.5-c[3]*.5-(c[3]-c[1])*.8],...edge(1),at(1.03,0,.7),at(.98,0,.25),at(1.09,0,0),at(.98,0,-.25),at(1.02,0,-.8),...edge(-1).reverse()].flat())
    for(const [g,colour] of [[b.g,ink],[b.m,line]]){g.strokeStyle=colour;g.lineWidth=width*1.7;g.lineJoin='miter';g.miterLimit=3;g.stroke(path)}
    paint(path,dusky,shaded)
    b.within(path,()=>{
      paint(stroke([.04,.2,.4,.6,.8,.95].flatMap(t=>at(t,-.12)),3.3,.3,.05),fur)
      for(let k=0;k<7;k++){const t=.2+k*.1,w=(chance(k,63)*2-1)*.62;paint(stroke([...at(t,w),...at(t+.07,w*1.04),...at(t+.14,w*1.2)],.5,.2,.05),k%2?'#6e3c22':'#cf8a4e')}
      const bright=new Path2D(),far=new Path2D();far.rect(-99,-99,198,198)
      bright.addPath(path,new DOMMatrix([1,0,0,1,sun.x*sun.m*2.6,sun.y*sun.m*2.6]));far.addPath(bright)
      b.m.fillStyle=lit;b.m.fill(bright)
      b.g.globalCompositeOperation='multiply';b.g.fillStyle='#e9e2f6';b.g.fill(far,'evenodd');b.g.globalCompositeOperation='source-over'
    })
  }
  const mark=coat([h[0]*2-m[0],h[1]*2-m[1],h[0],h[1],m[0],m[1],n[0],n[1],o[0],o[1]],[p.hip[3],p.hip[3],p.mid[3],p.chest[3],p.neck[3]].map(r=>r*(view(0,1,0)[1]*(o[0]-h[0])-view(0,1,0)[0]*(o[1]-h[1])>0?1:-1)))
  const belly=()=>{
    // Darker along the back.
    if(back>.3)paint(mark([-.05,-.5,.4,-.6,.8,-.45,1.1,0,.8,.45,.4,.6,-.05,.5]),'#ad6635')
    if(back<.5)paint(mark([.1,-.6,.3,-.35,.6,-.3,.85,0,1,0,1,-1.9,.5,-1.9,.1,-1.9]),pale)
  }
  const behindTail=view(...p.tail2)[2]<h[2]+1.5,spine=chain(view,p.hip,p.mid,p.chest,p.neck,[p.head[0],p.head[1],p.head[2],2])
  if(back>.6){
    // Seen from above, back, haunches and shoulders are one shape with a waist, the feet come out from under it.
    if(behindTail)tail()
    for(const s of 'FN'){part(chain(view,p['knee'+s],p['heel'+s],p['toe'+s]),{blend:.8,seed:4});part(chain(view,p['elbow'+s],p['paw'+s]),{blend:.8,seed:5})}
    const [dx,dy]=[o[0]-h[0],o[1]-h[1]],l=Math.hypot(dx,dy)||1
    part([...spine,...['thighN','kneeN','thighF','kneeF','shoulderN','elbowN','shoulderF','elbowF'].flatMap((_,i,all)=>i%2?[]:chain(view,p[all[i]],p[all[i+1]]))],{blend:2.6,seed:3,dye(){
      belly()
      // The pen shows where a haunch lies on the body.
      for(const s of 'FN'){
        const t=view(...p['thigh'+s]),k=view(...p['knee'+s]),side=(t[0]-h[0])*-dy+(t[1]-h[1])*dx>0?1:-1
        const at=(along,out)=>[t[0]+(dx*along-dy*side*out)/l,t[1]+(dy*along+dx*side*out)/l]
        paint(stroke([...at(-1.6,-1.7),...at(.9,-1.8),...at(2.6,-.6),k[0]+dx/l*1.5,k[1]+dy/l*1.5],.42,.1,.3),'#6e3c22',line)
      }
    }})
    if(!behindTail)tail()
  }else{
    hind(far);fore(far)
    if(behindTail)tail()
    part(spine,{blend:2,dye:belly})
    hind(near);if(food<=.02)fore(near)
    if(!behindTail)tail()
  }
  const face=climbing(forward,up),centre=view(p.head[0],p.head[1],p.head[2]),tilt=Math.cos(yaw*Math.PI/180),slant=Math.sin(yaw*Math.PI/180)
  const {flat:q,limb,depth,round}=skull(centre,[0,p.look[0],p.look[1]],1.12,3,0,(f,u,s)=>face(f*tilt-s*slant,u,f*slant+s*tilt))
  const away=depth(0,0,1)<0?1:-1
  // Seen from above the ears lie on the head, turned back and to the sides.
  const above=ease((depth(0,1,0)-.35)/.4),ears=()=>{for(const side of [away,-away]){
    const back=above*1.5,out=side*above*1.3
    part(limb([-.7-back*.2,1.8,side*1.4,1],[-1.1-back*.6,4,side*1.9+out*.6,.55+above*.3],[-1.1-back*.5,3.6,side*1.9+out*.5,.6+above*.3],[-1.5-back,6,side*2.2+out,.12]),{blend:.6,seed:7,colour:dusky,fade:[...q(-.4-back*.2,.8+above,side*(.8+above*.6)),2.6-above]})
  }}
  if(above<.5)ears()
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,z,r])=>[f,u,z*s,r]))
  part(limb([0,0,0,2.8],[0,0,0,2.8],...both([1,-.8,.9,1.9],[1,-.8,.9,1.9]),[2.2,-.2,0,1.6],[3.2,-.8,0,1.1]),{blend:1.1,seed:9,fade:[...q(-.8,2.2,1.4),2.2,...q(-.8,2.2,-1.4),2.2],dye(){
    if(depth(1,-.3,0)>-.6&&back<.7){const out=[];for(const [a,e] of [[0,-16],[30,-18],[60,-34],[100,-54],[180,-88],[-100,-54],[-60,-34],[-30,-18]])out.push(...round(a,e));paint(blob(out),pale)}
  }})
  if(above>=.5)ears()
  for(const side of [away,-away]){
    if(depth(.4,.15,side*.9)<.15)continue
    const e=q(1.35,.75,side*2.45),x=q(2.35,.75,side*2.05),wide=clamp(Math.hypot(x[0]-e[0],x[1]-e[1]),.45,1)
    if(p.eyes[0]>.4){paint(oval(e[0],e[1],1.12*wide+.1,1.15),pale);paint(oval(e[0],e[1],.86*wide,.9),'#20130e',line);paint(oval(e[0]-.25,e[1]-.35,.27),'#fffdf4','#ff6000')}
    else paint(stroke([...q(.6,.8,side*2.6),...q(1.4,.5,side*2.5),...q(2.2,.8,side*2.1)],.4,.4,.4),ink,line)
  }
  if(depth(1,0,0)>-.3)paint(oval(...q(4.1,-.45,0),.42),ink,line)
  if(food>.02){
    const c=view(8.1,12.2,0);part([c[0],c[1],.9+food*.5,c[0],c[1]-.9*food,.6+food*.3],{colour:nut,seed:2,blend:.5});fore(near)
  }
}

const awake=(m,settings)=>{const hour=m.clock(m.time);return hour>6.6&&hour<17.6&&welcome(settings,'squirrel',m.time)}
// The cat is on the roof, or comes over the limb: then it leaves the high places to it. "from": as far to the right as x.
const roofed=(m,settings,from)=>{for(let t=0;t<64;t+=1){const q=catAt(m.now+t,m.clock,settings,true);if(q&&q[0]>from)return true}return false}
// It has three haunts, for a while each: the trunk, the roof of the shelter, the platform.
const haunt=time=>{const a=chance(Math.floor(time/240),139);return a<.66?0:a<.85?1:2}
// It comes there only when it cannot be on its way in another one any more.
const moved=time=>haunt(time)!==haunt(time-62)
const rad=Math.PI/180
// What the squirrel does with its body in an act; t: seconds in the step, gone: bounds since it began to run.
const loose=[0,.3,.9,1.6,2.6]  // how far a joint of the tail swings, centimetres
function acting(p,frame,time,{act,length,move,data},t,seated,gone){
  const u=t-move,sweep=(data.turn??data.axis)-data.old
  if(act==='dash'){
    const beat=late=>.5-.5*Math.cos((gone-late)*Math.PI*2)
    between(p,poses.short,poses.long,beat(0))
    // The tail follows the back, joint after joint.
    for(let i=1;i<5;i++){const j='tail'+i;for(let k=0;k<2;k++)p[j][k]=mix(poses.short[j][k],poses.long[j][k],beat(i*.11));p[j][1]+=loose[i]*.5*Math.sin((gone-i*.2)*Math.PI*2)}
  }
  else between(p,poses.run,poses.sit,seated)
  // It turns on the spot with quick small steps, the tail swings after.
  if(act==='twist'){
    const k=t/length,s=Math.sin(k*Math.PI)
    for(const [i,foot] of ['toeN','pawF','toeF','pawN'].entries())p[foot][1]+=s*1.3*Math.max(0,Math.sin(k*Math.PI*4+i*Math.PI/2))
    for(let i=1;i<5;i++)p['tail'+i][2]-=Math.sign(sweep)*loose[i]*2.4*s
  }
  frame.yaw=0;frame.food=act==='eat'?clamp(1.15-u/length)*ease(u/.4):0
  if(act==='cling'){frame.yaw=glance(time,1.3,136,0,.12)*46*ease(t/.2);p.chest[3]+=Math.sin(time*9)*.12}
  if(act==='eat'){const n=Math.floor(time*12)%2;p.head[1]+=n*.16-.35;p.look[0]-=9+n*3;p.pawN[1]+=n*.2+.5;p.pawF[1]+=n*.2+.5}
  else if(seated)frame.yaw=glance(time,1.4,137,0,.14)*40*seated
  const blink=sometimes(time,3.9,.25,138,.8);if(blink>=0)p.eyes[0]=0
  // The tail speaks: flicks while it waits, slow waves while it eats; after a run it swings out.
  if(act!=='dash')for(let i=1;i<5;i++){
    const flick=act==='cling'&&Math.sin(time*2.3)>.1?.9*Math.max(0,Math.sin(time*11-i*.8)):0
    p['tail'+i][1]+=loose[i]*(flick+.22*Math.sin(time*2.3-i*1.1)+(act==='cling'?Math.exp(-4*t)*Math.sin(12*t-i*.7):0))
    p['tail'+i][2]+=loose[i]*.4*Math.sin(time*2.1-i*.9)
  }
}
// On the bark it clings with its legs spread wide, the body flat and slim between them, the head up.
const wide={thigh:1.25,knee:1.95,heel:1.9,toe:1.95,shoulder:1.25,elbow:2.3,paw:2.4}
function cling(p,share,wave){
  for(const key in p){
    const by=wide[key.slice(0,-1)],j=p[key]
    if(by)j[2]*=mix(1,by,share)
    if(by&&/knee|elbow/.test(key))j[1]*=mix(1,1.25,share)
  }
  p.mid[3]-=1.1*share;p.chest[3]-=.45*share;p.hip[3]-=.5*share;p.neck[3]-=.3*share;p.hip[1]-=.7*share;p.mid[1]-=.8*share
  p.look[0]+=24*share;p.head[1]+=.5*share
  // The tail snakes after it.
  for(let i=1;i<5;i++){p['tail'+i][2]+=Math.sin(wave-i*.9)*loose[i]*.9*share;p['tail'+i][1]+=share*i*.3}
}
// A run: quick from the first bound, softer at its ends.
const sped=s=>ease(s)*.35+clamp(s)*.65
const twist=(from,to)=>.1+Math.abs(ways(from,to))/600
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}

// On the trunk: it lies between the back plate with the tree and the bush, the sign and the fence before it.
// The bark is a sheet that is rolled up: round, degrees about the trunk (-90 its left edge, 0 before us,
// 90 its right edge, 180 behind), and y. The squirrel runs on this sheet along one of the sixteen axes
// (0 to the right, 90 up, 180 to the left): so its way winds round the tree, and its body lies along it.
const bark=.44,bush=402,seat=[1149.5,166.5],fork=[-22,184]
// How a body lies on the round trunk: bent, so that head and tail go round with it. a: cosine, b: sine of
// its axis; slope: how far the edge of the trunk leans, pixels to the right for one down. No part of the
// body bends over the edge that the middle has not passed yet: there it goes on straight.
const thick=26
function bent(angle,a,b,slope){
  const half=Math.PI/2,middle=Math.round(angle/Math.PI)*Math.PI,s0=Math.sin(angle),c0=Math.cos(angle)
  return (f,u,side)=>{
    const over=(f*a+side*b)/thick,high=f*b-side*a,to=clamp(angle+over,middle-half,middle+half),rest=(angle+over-to)*thick,s=Math.sin(to),c=Math.cos(to)
    return [thick*(s-s0)+u*s+rest*c-high*slope,-high,thick*(c-c0)+u*c-rest*s]
  }
}
export function climber(){
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),day=awake(m,settings)&&haunt(m.time)===0&&!roofed(m,settings,1090)
    if(!day){add('run',0,m.time?4:.5,'away');return}
    add('run',0,m.been?some(4,14):some(1,6),'away')
    if(haunt(m.now)!==0||moved(m.now))return
    m.been=true
    const here=()=>({from:[m.round,m.y],to:[m.round,m.y],old:m.axis,axis:m.axis})
    const face=axis=>{if(Math.abs(ways(m.axis,axis))>1)add('run',0,twist(m.axis,axis),'twist',{...here(),axis:m.axis+ways(m.axis,axis)});m.axis=axis}
    const wait=(a,b)=>add('run',0,some(a,b),'cling',here())
    // Runs along an axis up or down to a height.
    const dash=(axis,y,pace=118)=>{
      face(axis)
      const long=(m.y-y)/Math.sin(axis*rad),data={...here(),long};m.round+=Math.cos(axis*rad)*long/bark;m.y=y;data.to=[m.round,m.y]
      add('run',0,Math.max(.2,long/pace),'dash',data)
    }
    // Round and round between two heights, with a stop here and there on our side of the trunk.
    const wind=(axis,y,often)=>{
      const turn=360*bark*Math.abs(Math.tan(axis*rad)),down=Math.sin(axis*rad)<0,way=down?1:-1
      face(axis)
      // Heights at which it passes before us.
      const side=Math.cos(axis*rad)>0?1:-1,off=((some(-35,30)-m.round)*side%360+360)%360
      for(let stop=m.y+way*off/360*turn;(y-stop)*way>30;stop+=way*turn)if(stop<345&&Math.abs(stop-m.y)>24&&dice()<often){dash(axis,stop);wait(.4,1.7)}
      dash(axis,y)
    }
    // Up out of the bush. The winding ends where the big limb begins; so it passes the left edge below the limb.
    const steep=()=>{const x=dice();return x<.5?22.5:x<.88?45:67.5},a=steep()
    m.axis=180-a;m.y=bush;m.round=fork[0]+(bush-fork[1])/Math.tan(a*rad)/bark
    wind(180-a,fork[1],.45)
    if(dice()<.35){dash(90,some(146,156));wait(.6,1.8);dash(-90,fork[1])}
    if(dice()<.6){
      face(135)
      add('sit',.55,some(.6,1.4),'seat',here());add('sit',0,some(6,14),'eat',here());add('sit',0,some(.8,2),'seat',here());m.axis=-45;add('run',0,.8,'leave',here())
    }else wait(.6,1.8)
    // Down head first, the same way round or the other one: that begins below the limb.
    const b=steep()
    if(dice()<.6)wind(-b,bush,.4)
    else{dash(-90,some(222,230));if(dice()<.5)wait(.4,1.2);wind(b-180,bush,.4)}
  }
  const at=life(131,plan,{span:300}),p={},frame={forward:[0,1,0],up:[0,0,1],yaw:0,food:0,width:.42},place={pose:p,frame,x:0,y:0,scale:1.3,level:-.2,flat:true,now:.62,far:.04,rate:12,hidden:false}
  return {name:'squirrel',from:1,box:[-36,-36,36,36],size:1.3,
    at(time,values,settings,clock){
      const {step,time:t}=at(time,clock,settings),{act,length,move,data}=step
      if(act==='away')return null
      const s=act==='dash'?sped(t/length):0,{from,to,long=0}=data,round=mix(from[0],to[0],s)*rad,y=mix(from[1],to[1],s),[l,r]=edges(y),sin=Math.sin(round),cos=Math.cos(round)
      const axis=mix(data.old,data.axis,act==='twist'?ease(t/length):1)*rad,a=Math.cos(axis)
      place.x=(l+r)/2+(r-l)/2*sin;place.y=y;place.hidden=cos<.02
      let ahead=[a*cos,Math.sin(axis),-a*sin],up=[sin,0,cos],g=0
      // The trunk leans and grows thicker: the way on the picture says where the nose goes.
      const [m,n]=edges(y-2),[j,k]=edges(y+2),slope=((j+k)/2-(m+n)/2+((k-j)-(n-m))/2*sin)/4
      ahead[0]-=ahead[1]*slope
      frame.bend=bent(round,a,Math.sin(axis),slope)
      if(act==='seat'||act==='eat'||act==='leave'){
        // To the big limb and back: there it turns round first.
        g=act==='seat'&&move?ease(t/move):act==='leave'?1-ease((t-.3)/(length-.3)):1
        const q=act==='leave'?ease(t/.28)*Math.PI:0,on=[-.97*Math.cos(q),.08*Math.cos(q),.2+.8*Math.sin(q)]
        place.x=mix(place.x,seat[0],g);place.y=mix(place.y,seat[1],g)-Math.sin(g*Math.PI)*3
        frame.bend=null
        ahead=unit(ahead.map((v,i)=>mix(v,on[i],g)));up=unit(up.map((v,i)=>mix(v,[-.05,1,.05][i],g)))
      }
      frame.forward=ahead;frame.up=up;place.rate=act==='dash'||act==='twist'?24:12
      acting(p,frame,time,step,t,act==='leave'?1-ease(t/.3):g,long*s/23)
      cling(p,1-g,act==='dash'?long*s/23*Math.PI*2:time*2)
      return place
    },
    draw(b,{pose,frame,hidden,x,y,scale},sun){
      drawSquirrel(b,pose,sun,frame)
      if(hidden)behind(b,x,y,scale)
    }}
}

// Over the limb and with a leap to the roof, or out of the grass over the platform. The ways are pixels of the painting.
const high=ledge([[1236,222],[1186,192],[1158,180],[1136,163],[1116,142],[1099,130],[1081,141.5],[1052,145],[1020,149]],1.25)
const floor=way([[1224,546],[1194,573],[1112,559],[1064,548]],platform.top,1.3)
// Centimetres of the way until x.
const until=(road,x)=>{let d=0;while(d<road.length&&road.at(d).x>x)d+=.5;return d}
const stops=[1136,1116,1101,1099,1081].map(x=>until(high,x))
export function squirrel(){
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),haunts=haunt(m.time)
    // It does not run past the nose of the dog or the cat: then it takes the way over the roof.
    const met=()=>{for(let t=0;t<50;t+=1)for(const who of [shibaAt,catAt]){const q=who(m.now+t,m.clock,settings);if(q&&q[0]>930&&q[0]<1290&&q[1]<640)return true}return false}
    const where=haunts===2&&met()?1:haunts
    if(!awake(m,settings)||where===0||where===1&&roofed(m,settings,0)){add('run',0,m.time?4:.5,'away');return}
    add('run',0,m.been?some(9,36):some(1,6),'away')
    if(haunt(m.now)!==haunts||moved(m.now))return
    m.been=true
    const road=where===1?high:floor,pace=where===1?56:66,course=(d,back)=>road.at(d).turn+(back?180:0)
    let d=0,turn=course(0,false)
    const here=()=>({road,from:d,to:d,old:turn,turn})
    const face=to=>{const sweep=ways(turn,to);if(Math.abs(sweep)>1)add('run',0,twist(turn,to),'twist',{...here(),turn:turn+sweep});turn=to}
    const dash=to=>{const back=to<d;face(course(d,back));add('run',0,Math.max(.25,Math.abs(to-d)/pace),'dash',{road,from:d,to,back,long:Math.abs(to-d)});d=to;turn=course(d,back)}
    const wait=(a,b)=>add('run',0,some(a,b),'cling',here())
    const eat=()=>{face(open(turn));add('sit',.4,some(.6,1.6),'seat',here());add('sit',0,some(6,14),'eat',here());add('sit',0,some(.8,2),'seat',here());add('run',.35,.1,'leave',here())}
    if(where===1){
      dash(stops[dice()<.5?0:1]);wait(.5,1.6);dash(stops[2]);wait(.5,1.2)
      dash(stops[4]+some(6,17));wait(.4,1.4);dash(high.length-some(0,14))
    }else{dash(some(98,108));wait(.4,1.6);dash(some(122,134));wait(.4,1.2);dash(floor.length-some(0,8))}
    eat()
    if(dice()<.4)wait(.6,1.6),eat()
    if(where===1){dash(stops[4]+3);wait(.4,1);dash(stops[1])}else dash(some(108,120))
    wait(.3,1);dash(0)
  }
  const at=life(151,plan,{span:300}),p={},frame={forward:[-1,0,0],up:[0,1,0],yaw:0,food:0,width:.42},place={pose:p,frame,x:0,y:0,scale:1,level:platform.top,flat:false,now:1,far:.03,rate:12,grass:0,lift:0}
  return {name:'squirrel',from:1,box:[-35,-34,35,25],size:2.4,
    at(time,values,settings,clock){
      const {step,time:t}=at(time,clock,settings),{act,length,move,data}=step
      if(act==='away')return null
      const {road,from,to,long=0}=data,s=act==='dash'?sped(t/length):0,d=mix(from,to,s),spot=road.at(d),{x,y,lean=0}=spot,up=road===high
      // The body lies along its way, on the bent limb too.
      // In the leap to the roof it lies along its arc.
      const leaps=up&&act==='dash'&&d>stops[3]&&d<stops[4],arc=d=>{const f=(d-stops[3])/(stops[4]-stops[3]);return 36*f*(1-f)}
      const h=(act==='dash'?spot.turn+(data.back?180:0):act==='twist'?mix(data.old,data.turn,ease(t/length)):data.turn)*rad,look=(up?5:13)*rad,l=leaps?Math.atan2(road.at(d-2).y-arc(d-2)-road.at(d+2).y+arc(d+2),road.at(d-2).x-road.at(d+2).x):lean*rad
      const tilted=([a,b,c])=>[a*Math.cos(l)+b*Math.sin(l),b*Math.cos(l)-a*Math.sin(l),c]
      frame.forward=tilted([-Math.cos(h),-Math.sin(h)*Math.sin(look),Math.sin(h)*Math.cos(look)]);frame.up=tilted([0,Math.cos(look),Math.sin(look)])
      const gone=long*s/17,seated=act==='seat'?(move?ease(t/move):1):act==='leave'?1-ease(t/move):act==='eat'?1:0
      place.x=x;place.y=y;place.lift=0
      if(leaps)place.y-=arc(d)
      else if(act==='dash')place.lift=(.5-.5*Math.cos(gone*Math.PI*2))*(up?1.5:4)
      place.scale=spot.scale;place.flat=place.up=up;place.now=up?.8:shade(place,values);place.far=up?.04:.02
      place.grass=up?0:2.4;place.deep=up?0:hedge(x,y);place.rate=act==='dash'||act==='twist'?24:12
      acting(p,frame,time,step,t,seated,gone)
      return place
    },
    draw(b,{pose,frame,up,x,y,scale,lift},sun){
      if(!up)under(b,-8,8,2.2,.3,lift/scale)
      drawSquirrel(b,pose,sun,frame)
      if(up&&x>1105)behind(b,x,y,scale,-1)
    }}
}
