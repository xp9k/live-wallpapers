import {painter,coat,under,blob,stroke,oval,lit,shaded,deep,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes,between,chance} from './body.js'
import {life,travel,glance,welcome,visit} from './life.js'
import {legs,along,axis,step,toward,ways,meadow} from './way.js'
import {onLevel,project,scaleAt,ground} from '../layout.js'
import {gust} from '../wind.js'

// Wild rabbits: brown with a pale belly.
const coats=[{fur:'#c6a277',back:'#a27a55',nape:'#bd8a5e',pale:'#f3e7cf',tip:'#6b4a38'},{fur:'#b8a48c',back:'#92796a',nape:'#ab8a70',pale:'#f0e8d8',tip:'#5b4940'},{fur:'#d0aa7c',back:'#b08355',nape:'#c78f5c',pale:'#f6ecd6',tip:'#7a523a'}]
const ink='#452e22',pink='#e0a793'

const crouch={
  turn:[0],hip:[-7,9.4,0,8.3],mid:[-.5,9.6,0,7.2],chest:[5.8,9,0,5.8],neck:[9.6,12.4,0,4.4],
  thighN:[-6.6,7.8,3.6,6.4],kneeN:[.6,5,4.8,3.1],heelN:[-5.4,1.7,5.2,1.6],toeN:[4.6,1.5,5.4,1.8],
  thighF:[-6.6,7.8,-3.6,6.4],kneeF:[.6,5,-4.8,3.1],heelF:[-5.4,1.7,-5.2,1.6],toeF:[4.6,1.5,-5.4,1.8],
  shoulderN:[6.4,7.6,2.4,3.6],elbowN:[5.6,4.4,2.8,2.1],pawN:[8.6,1.4,2.4,1.7],
  shoulderF:[6.4,7.6,-2.4,3.6],elbowF:[5.6,4.4,-2.8,2.1],pawF:[8.6,1.4,-2.4,1.7],
  head:[13.2,16,0,1],look:[-4,0],ears:[0,0,.12],eyes:[1],tail:[-14.6,9.6,0,2.7]}
const eat={...crouch,neck:[10,9.4,0,4.3],chest:[6,8.4,0,5.7],head:[14,8.6,0,1],look:[-34,0],ears:[0,0,.35]}
const up={...crouch,
  hip:[-5,8.8,0,8.5],mid:[-2.6,15.6,0,7.1],chest:[.8,21.6,0,5.6],neck:[2.8,26.2,0,4.2],
  shoulderN:[3,20.6,2.6,3.3],elbowN:[6.2,17,3.2,2],pawN:[8.6,14.4,2.2,1.6],shoulderF:[3,20.6,-2.6,3.3],elbowF:[6.2,17,-3.2,2],pawF:[8.6,14.4,-2.2,1.6],
  head:[5,31,0,1],look:[4,0],ears:[0,0,0],tail:[-13,6.4,0,2.7]}
const wash={...up,chest:[1.4,20.6,0,5.6],neck:[4,24.6,0,4.2],head:[6.8,28.6,0,1],look:[-26,0],elbowN:[7.6,18.6,3.8,2],pawN:[11.6,23.6,2,1.6],elbowF:[7.6,18.6,-3.8,2],pawF:[11.6,23.6,-2,1.6],ears:[0,0,.3],eyes:[0]}
const press={...crouch,hip:[-7.4,8.4,0,8.3],mid:[-1.4,8.2,0,7.2],chest:[4.6,8,0,5.8],neck:[8.4,11.4,0,4.4],head:[12.4,14,0,1],ears:[0,0,.5]}
const leap={...crouch,
  hip:[-7,13,0,7.2],mid:[1.4,15,0,6.7],chest:[8.6,15.8,0,5.5],neck:[12.8,18,0,4.2],
  thighN:[-8.6,11,3.4,5.2],kneeN:[-10.6,8,3.8,2.9],heelN:[-16,6,4,1.6],toeN:[-22.6,2.6,4,1.7],thighF:[-7.6,11,-3.4,5.2],kneeF:[-9.6,8,-3.8,2.9],heelF:[-15,6,-4,1.6],toeF:[-21.4,2.6,-4,1.7],
  shoulderN:[9.6,13.6,2.4,3.4],elbowN:[13.4,11.4,2.6,2],pawN:[18,10.4,2.4,1.6],shoulderF:[10,13.6,-2.4,3.4],elbowF:[14.4,11.4,-2.6,2],pawF:[19.4,10.8,-2.4,1.6],
  head:[17.4,20.8,0,1],look:[-6,0],ears:[0,0,.75],tail:[-14.6,14.6,0,2.7]}
const land={...crouch,
  hip:[-5.6,15.4,0,7.6],mid:[.8,13,0,6.9],chest:[7,10,0,5.6],neck:[10.8,12,0,4.3],
  thighN:[-3.2,12,3.6,5.8],kneeN:[3,9,4.8,2.9],heelN:[-1,4.6,5.4,1.6],toeN:[7.6,3.4,5.6,1.7],thighF:[-2.4,12,-3.6,5.8],kneeF:[3.8,9,-4.8,2.9],heelF:[0,4.6,-5.4,1.6],toeF:[8.6,3.4,-5.6,1.7],
  shoulderN:[7.4,8.6,2.4,3.5],elbowN:[7.6,4.8,2.6,2.1],pawN:[8,1.4,2.4,1.7],shoulderF:[7.8,8.6,-2.4,3.5],elbowF:[8.6,4.8,-2.6,2.1],pawF:[9.6,1.4,-2.4,1.7],
  head:[14.8,14.4,0,1],look:[-10,0],ears:[0,0,.4],tail:[-12,18.6,0,2.7]}
export const poses={crouch,eat,up,wash,press,leap,land}

// turn is the heading of the body; look[2] the way of the head beside it.
export function drawRabbit(b,p,sun,{coat:kind=0,yaw=0,breeze=0,twitch=0,stalk=0,lift=0}={}){
  const {fur,back,nape,pale,tip}=coats[kind],{paint}=b,turn=p.turn[0],view=facing(turn),paintPart=painter(b,sun,.26,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,...how})
  const near=Math.cos(turn*Math.PI/180)>=0?'N':'F',far=near==='N'?'F':'N'
  const h=view(...p.hip),m=view(...p.mid),n=view(...p.chest),o=view(...p.neck)
  const flip=h[0]<o[0]?-1:1,mark=coat([h[0]*1.7-m[0]*.7,h[1]*1.7-m[1]*.7,h[0],h[1],m[0],m[1],n[0],n[1],o[0],o[1]],[p.hip[3],p.hip[3],p.mid[3],p.chest[3],p.neck[3]].map(r=>r*flip))
  const facingUs=Math.sin(turn*Math.PI/180)
  // The back is darker than the flanks, its edge runs in soft teeth like hair; single hairs lie on it.
  const saddle=()=>{
    const w=p.mid[3]
    if(Math.abs(facingUs)>.72){paint(blob([m[0]-w*1.3,m[1]-w*1.5,m[0]+w*1.3,m[1]-w*1.5,h[0]+w*1.05,h[1]-w*.5,h[0]+w*.45,h[1]-w*(facingUs<0?.02:.5),h[0]-w*.4,h[1]-w*(facingUs<0?.1:.55),h[0]-w*1.05,h[1]-w*.4]),back);return}
    paint(mark([-.02,1.7,0,.2,.08,.02,.15,.24,.22,.14,.3,.36,.38,.24,.47,.46,.55,.34,.64,.56,.73,.46,.82,.62,.88,1.6]),back)
    paint(mark([.84,1.7,.8,.75,.86,.3,.93,.18,1,.3,1,1.7]),nape)
    for(const [s,a] of [[.2,-.02],[.33,.12],[.5,.18],[.62,.3],[.43,-.12]]){const line=mark([s,a,s-.045,a+.03,s-.07,a+.0,s-.045,a-.035]);paint(line,back)}
  }
  const belly=()=>{
    saddle()
    if(facingUs<-.72)return
    if(facingUs<.8)paint(mark([0,-.5,.2,-.55,.45,-.42,.62,-.5,.74,-.25,.88,-.1,1,-.2,1,-1.8,.5,-1.9,0,-1.8]),pale)
    else{const w=p.chest[3]*.55,x=n[0]-view(1,0,0)[0]*2;paint(blob([o[0]-w,o[1]-2,o[0]+w,o[1]-2,x+w*1.25,mix(n[1],h[1],.3),x+w*.9,h[1]+4,x,h[1]+6,x-w*.9,h[1]+4,x-w*1.25,mix(n[1],h[1],.3)]),pale)}
  }
  const hind=side=>part(chain(view,p['thigh'+side],p['knee'+side],p['heel'+side],p['toe'+side]),{blend:2.2,seed:4,rim:false,share:side===far&&Math.abs(facingUs)<.8?deep:shaded,fade:side===far?undefined:[...rear(side),p['thigh'+side][3]*2.1],
    dye(){if(side!==far)saddle();const a=view(...p['toe'+side]),c=view(...p['heel'+side]);paint(blob([a[0]+(a[0]-c[0])*.3,a[1]-.8,c[0],c[1]-.4,c[0]-(a[0]-c[0])*.3,c[1]+3,a[0]+(a[0]-c[0])*.3,a[1]+3]),pale)}})
  const rear=side=>{const a=view(...p['thigh'+side]),k=view(...p['knee'+side]),dx=a[0]-k[0],dy=a[1]-k[1],l=Math.hypot(dx,dy)||1,r=p['thigh'+side][3];return [a[0]+dx/l*r*.8,a[1]+dy/l*r*.8]}
  const fore=side=>{const s=view(...p['shoulder'+side]);part(chain(view,p['shoulder'+side],p['elbow'+side],p['paw'+side]),{blend:1.8,seed:5,share:side===far?deep:shaded,fade:[s[0],s[1],p['shoulder'+side][3]*2.1]})}
  const puff=()=>{const a=view(...p.tail),r=p.tail[3];part([a[0],a[1],r,a[0],a[1],r,a[0],a[1],r*.8,a[0]-(h[0]-a[0])*.18,a[1]-r*.9,.5,a[0],a[1],r*.7,a[0]-(h[0]-a[0])*.28,a[1]-r*.2,.4],{blend:.8,colour:pale,seed:7})}
  const toes=(key,r)=>{const a=view(...key),d=view(key[0]+1,key[1],key[2]),dx=(d[0]-a[0])*r;for(const o of [-.35,.35])paint(stroke([a[0]+dx*.35+o*r*.6,a[1]-r*.1,a[0]+dx*.8+o*r*.7,a[1]+r*.35],.2,.3,.2),ink,line)}
  const headFirst=view(...p.head)[2]<view(...p.chest)[2]-3
  const tailLast=view(...p.tail)[2]>h[2]+1.5
  const front=Math.sin(turn*Math.PI/180)>.6
  {const x=[view(...p.toeN)[0],view(...p.toeF)[0],h[0]-7,h[0]+7,p.pawN[1]<3?view(...p.pawN)[0]:h[0]];under(b,Math.min(...x)-1.5,Math.max(...x)+1.5,2.4,.3,lift)}
  const behind=facingUs<-.8
  hind(far);if(!front)fore(far)
  if(behind&&p.pawN[1]<12)fore(near)
  if(!tailLast)puff()
  if(p.pawN[1]>=12&&facingUs<=-.5)fore(near)
  if(headFirst)drawHead()
  part(chain(view,p.hip,p.mid,p.chest,p.neck,...(headFirst?[]:[[p.head[0],p.head[1],p.head[2],3.4]])),{blend:4,dye:belly})
  if(front&&p.pawN[1]<12)fore(far)
  if(!behind&&p.pawN[1]<12)fore(near)
  hind(near);toes(p['toe'+near],1.8)
  if(tailLast)puff()
  if(front&&p.pawN[1]>=12&&p.eyes[0]>.3){fore(far);fore(near)}
  if(!headFirst)drawHead()
  if(p.pawN[1]>=12&&facingUs>-.5&&!(front&&p.eyes[0]>.3)){if(front)fore(far);fore(near)}

  function drawHead(){
    const centre=view(p.head[0],p.head[1],p.head[2]),{flat:q,limb,depth,round}=skull(centre,[turn+yaw,p.look[0],p.look[1]],1.16,5,0)
    const away=depth(0,0,1)<0?1:-1
    const nf0=side=>depth(1,0,side*.5)>.1?fur:back
    const ear=side=>{
      const own=p.ears[side>0?0:1],lay=clamp(p.ears[2]+breeze*.16,-.2,1.1),a=.16+lay*1.35+own*.12,f=-Math.sin(a),u=Math.cos(a),out=.17+Math.max(0,.12-lay*.1)+own*.1
      const base=[-1.5,3,side*1.6],mid=[base[0]+f*5.8,base[1]+u*5.8,base[2]+side*out*6],end=[base[0]+f*11.4-breeze*.8,base[1]+u*11.4,base[2]+side*out*10.5]
      part(limb([...base,1.35],[...mid,2.05],[...mid,2.05],[...end,.7]),{blend:1,seed:6+side,colour:nf0(side),fade:[...q(-.6,1.6,side*1.2),4],dye(){paint(blob([...q(end[0]+4*f,end[1]+4*u,end[2]+3),...q(end[0]-f*1.6,end[1]-u*1.6,end[2]+2.6),...q(end[0]-f*2.8,end[1]-u*2.8,end[2]),...q(end[0]-f*1.6,end[1]-u*1.6,end[2]-2.6),...q(end[0]+4*f,end[1]+4*u,end[2]-3)]),tip)}})
      // The open side looks forward and out, and turns with the ear.
      const nf=u*.75+own*.3,nu=-f*.75,ns=side*(.65-own*.5)
      if(depth(nf,nu,ns)>.12){
        const w=1.05,off=1.1,e=(t,x)=>q(mix(base[0],end[0],t)+nf*off-ns*side*x*.6,mix(base[1],end[1],t)+nu*off,mix(base[2],end[2],t)+ns*off*.4+side*x*nf)
        paint(blob([...e(.12,-w*.6),...e(.45,-w),...e(.7,-w*.75),...e(.88,0),...e(.7,w*.75),...e(.45,w),...e(.12,w*.6)]),pink,'#a80000')
      }
    }
    ear(away);ear(-away)
    const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,z,r])=>[f,u,z*s,r]))
    const ball=[0,0,0,4.5],nose=twitch*.22
    part(limb(ball,ball,...both([1,-1.4,1.5,3.1],[1,-1.4,1.5,3.1],[5,-1.3,.6,1.75],[5,-1.3,.6,1.75]),[1.6,.4,0,3.4],[4.4,-.7,0,2.3],[4,-2.3,0,1.6],[4,-2.3,0,1.6],[.4,-2,2.2,2],[-1.4,-4.1,3.8,.2],[.4,-2,-2.2,2],[-1.4,-4.1,-3.8,.2]),{blend:1.8,seed:9,fade:[1,-1].flatMap(s=>[...q(-1.3,3.6,s*1.5),3.6]),dye(){
      const spot=list=>{const out=[];for(let i=0;i<list.length;i+=2)out.push(...round(list[i],list[i+1]));paint(blob(out),pale)}
      const cap=[];for(const [a,e] of [[8,20],[26,34],[52,30],[84,40],[120,34],[180,40],[-120,34],[-84,40],[-52,30],[-26,34],[-8,20]])cap.push(...round(a,e))
      if(depth(0,.6,0)>-2)paint(blob(cap),back)
      if(depth(1,0,0)>-.45)spot([0,-14,24,-16,44,-24,70,-34,100,-50,180,-88,-100,-50,-70,-34,-44,-24,-24,-16])
    }})
    for(const side of [away,-away]){
      if(depth(.34,.05,side*.94)<.12)continue
      const e=(x,y)=>{const back=(x*x+y*y)*.16;return q(1.9+.94*x-.34*back,.75+y,side*(3.75-.34*x-.94*back))},open=p.eyes[0]
      const ring=(a,o=1)=>{const out=[];for(let i=0;i<10;i++){const t=i*Math.PI/5;out.push(...e(Math.cos(t)*a,Math.sin(t)*a*(Math.sin(t)>0?mix(-.55,1,o):1)*1.02))}return blob(out)}
      if(open>.45){
        paint(ring(1.5),pale,null);paint(ring(1.2,open),'#24150f',line)
        const g=e(.3,.42),l=e(-.1,-.55);paint(oval(g[0],g[1],.34),'#fffdf4','#ff6000');paint(oval(l[0],l[1],.42,.24),'#7a4a2c','#b00000')
      }else paint(stroke([...e(-1.2,.15),...e(-.5,-.45),...e(.4,-.5),...e(1.2,.05)],.42,.3,.3),ink,line)
    }
    if(depth(1,-.1,0)>-.2){
      paint(blob([...q(6.6,-.25+nose,.75),...q(6.85,-.1+nose,0),...q(6.6,-.25+nose,-.75),...q(6.85,-1.15,0)]),pink,lit)
      for(const s of [1,-1])if(depth(1,-.2,s*.5)>-.05)paint(stroke([...q(6.75,-1.1,0),...q(6.5,-1.75,s*.15),...q(5.6,-2.1,s*1.1)],.24,.6,.1),ink,line)
    }
    if(stalk>.05&&depth(1,0,0)>-.1){const s=away>0?-1:1;paint(stroke([...q(6.3,-1.9,s*.4),...q(6.6+stalk*2.4,-2.2+nose*3,s*1.6),...q(6.4+stalk*4.4,-3.4+nose*4,s*(1+stalk*3))],.62,1,.1),'#8fae3e',lit)}
    for(const s of [1,-1])if(depth(.4,0,s)>0)for(let i=0;i<2;i++)paint(stroke([...q(5.4,-1.3-i*.4,s*1.8),...q(4.6,-1-i*.9,s*4.2),...q(3.4,-1.4-i*1.5,s*6.4)],.1,1,.1),'#fffaf0',lit)
  }
}

// LIFE: they come out of the tall grass at the lower left in the morning, graze between the tracks,
// listen, wash, hop a little further, hide and come again.
const metres=list=>list.map(([x,y])=>onLevel(x,y,ground)),span=420
// Every rabbit has places of its own: they never sit in one another.
const own=[[[318,642],[308,508],[262,590]],[[292,562],[352,694],[322,468]],[[334,602],[206,636],[276,524]],[[300,684],[326,538],[178,618]]].map(metres),hides=metres([[166,706],[110,694],[200,713]])
// Corners of the ways round somebody who sits before the thicket.
const bends=metres([[262,520],[226,574],[352,590],[190,640],[352,660]])
const late={head:0,look:0,ears:.04,eyes:0,chest:.08,neck:.04,hip:.14,tail:.16,turn:.02},feet=['pawN','pawF']
const cycle=[[0,'press'],[.13,'press'],[.3,'leap'],[.5,'leap'],[.74,'land'],[1,'press']],size=1.4
// Share of the way that is covered in a hop: only while the feet are in the air.
const flown=s=>clamp((s-.2)/.54)
// So deep in the meadow nobody sees them any more.
const lost=.8
// Towards evening the train and the trees throw their shade over the strip between the tracks.
export const evening=hour=>hour>16.2&&hour<18.8?mix(1,.3,ease((hour-16.2)/.9)):1
// Tufts of single blades stand before the places in the grass: foot on the painting, height, half of the breadth.
export const tufts=[[287,566,15,15],[316,564,9,8],[262,594.5,17,17],[302,511,9,10],[317,471,6.5,8],[214,641,19,19],[330,605.5,8,9]]

// Every rabbit knows the plans of those before it in the list and keeps out of their way.
const lives=[]
const pixel=(x,z)=>{const [px,py]=project(x,ground,z);return [px,py,scaleAt(py,ground)*size/100]}
// Where a rabbit is on the picture: x, y, pixels for a centimetre. Nothing while the grass hides it.
function seen(n,time,clock,settings){
  const {step,time:t}=lives[n](time,clock,settings),{act,data,length}=step,[x,,z]=data.at,f=act==='hop'?flown(t/length):1
  const p=pixel(mix(data.from?.[0]??x,x,f),mix(data.from?.[2]??z,z,f))
  return act==='hidden'||meadow(p[0],p[1])>lost?null:p
}
// Less than 1: the two would touch or cover each other. The depth is flat on the picture.
const apart=(a,b)=>{const s=(a[2]+b[2])/2;return Math.hypot((a[0]-b[0])/(46*s),(a[1]-b[1])/(22*s))}
export function rabbit(n){
  const seed=70+n*13,spots=own[n]
  // Out by day, but not while the fox is there. In a day of a few minutes it goes home in time.
  const awake=(time,clock,settings)=>{
    const hour=clock(time),fox=visit(time,clock,settings),late=18.75-n*.2
    return hour>5.5+n*.15&&hour<late&&clock(time+16)<late&&welcome(settings,'rabbit',time)&&!(fox&&time>fox[0]+3+n&&time<fox[1])
  }
  // Seconds after "from" until somebody comes too near to one who is at place(seconds), up to "length".
  function free(m,settings,place,length){
    for(let t=0;t<length;t+=.2){
      const p=pixel(...place(t))
      if(meadow(p[0],p[1])>lost)continue
      for(let k=0;k<n;k++){const q=seen(k,Math.min(m.end-.01,m.now+t),m.clock,settings);if(q&&apart(p,q)<1)return t}
    }
    return length
  }
  // The least distance to the others on such a way.
  function room(m,settings,{place,length}){
    let least=9
    for(let t=0;t<length;t+=.2){
      const p=pixel(...place(t))
      if(meadow(p[0],p[1])<=lost)for(let k=0;k<n;k++){const q=seen(k,Math.min(m.end-.01,m.now+t),m.clock,settings);if(q)least=Math.min(least,apart(p,q))}
    }
    return least
  }
  // Steps to another place, along the axes. It turns first, in hops on the spot, then goes: always nose first.
  function route(dice,a,b,turn,quick){
    const some=(a,b)=>a+(b-a)*dice(),steps=[],goal=project(...b)
    let from=a,length=0
    const add=(...step)=>{steps.push(step);length+=step[1]+step[2]}
    if(a!==b)for(const corner of legs(project(...a),goal,turn)){
      const base=from,start=project(...base),end=corner===goal?b:onLevel(...corner,ground),far=Math.hypot(end[0]-base[0],end[2]-base[2])
      const count=Math.max(1,Math.round(far/.78)),to=along(corner[0]-start[0],corner[1]-start[1]),sweep=ways(turn,to),parts=Math.abs(sweep)>24?Math.ceil(Math.abs(sweep)/68):0,old=turn
      for(let k=1;k<=parts;k++){const next=k<parts?axis(old+sweep*k/parts):to;add('crouch',0,.42,'hop',{at:from,from,turn:next,old:turn,high:5});turn=next}
      for(let i=1;i<=count;i++){
        const next=i===count?end:base.map((v,k)=>mix(v,end[k],i/count))
        add('crouch',0,from===a?.56:.47,'hop',{at:next,from,turn:to,old:turn,high:some(11,16)*Math.min(1,.4+far/count)})
        turn=to;from=next
        if(!quick&&next!==b&&dice()<.3)add('crouch',.12,some(.3,1.6),'look',{at:next,turn})
      }
    }
    return {steps,length,turn,to:b,
      place(t){
        for(const [,move,stay,act,{at,from}] of steps){
          if(t<move+stay)return act==='hop'?[mix(from[0],at[0],flown(t/(move+stay))),mix(from[2],at[2],flown(t/(move+stay)))]:[at[0],at[2]]
          t-=move+stay
        }
        return [b[0],b[2]]
      }}
  }
  const go=(add,m,{steps,turn,to})=>{for(const step of steps)add(...step);m.at=to;m.turn=turn}
  const settle=(add,m,turn)=>{
    const sweep=ways(m.turn,turn),parts=Math.ceil(Math.abs(sweep)/68),old=m.turn
    add('crouch',.15,.6,'look',{at:m.at,turn:old})
    for(let k=1;k<=parts;k++){const next=axis(old+sweep*k/parts);add('crouch',0,.42,'hop',{at:m.at,from:m.at,turn:next,old:m.turn,high:5});m.turn=next}
  }
  const mixed=(dice,list)=>list.map(one=>[dice(),one]).sort((a,b)=>a[0]-b[0]).map(one=>one[1])
  // Goes to the first of the places to which the way is free, and which stays free for a while.
  function roam(add,dice,m,settings,list,quick,stay=5){
    for(const to of list){
      if(to===m.at)continue
      const way=route(dice,m.at,to,m.turn,quick),all=way.length+(hides.includes(to)?0:stay)
      if(free(m,settings,way.place,all)<all)continue
      go(add,m,way)
      // They like to sit where they see the most: seldom with the back to us.
      if(!quick&&!hides.includes(to)&&Math.sin(m.turn*Math.PI/180)<-.5&&dice()<.6)settle(add,m,ways(0,m.turn)>-90?0:180)
      return true
    }
    return false
  }
  // Somebody comes to this place: it makes room in time, a few steps aside if need be.
  function dodge(add,dice,m,settings){
    const [x0,,z0]=m.at,calm=free(m,settings,()=>[x0,z0],9)
    if(calm===9)return false
    const aside=[.8,1.5,2.2].map(far=>{
      // One leg along any of the axes.
      const [x,y]=pixel(x0,z0),k=scaleAt(y,ground)*far
      return mixed(dice,[...Array(16).keys()].map(i=>{const [a,b]=toward(i*step);return [x+a*k,y+b*k]}).filter(([x,y])=>x>120&&x<Math.min(352,334+(y-477)*.48)&&y>470&&y<694)).map(p=>onLevel(...p,ground))
    }).flat()
    const go=(list,stay)=>roam(add,dice,m,settings,list,true,stay)
    return go(mixed(dice,spots),9)||go(aside,9)||go(mixed(dice,hides))||calm<4&&go(aside,1)
  }
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),out=awake(m.time,m.clock,settings)
    if(!m.at){m.at=hides[Math.floor(dice()*hides.length)];m.turn=axis(-20+80*dice())}
    const here=()=>({at:m.at,turn:m.turn}),visit=(list,quick)=>roam(add,dice,m,settings,mixed(dice,list),quick)
    if(hides.includes(m.at)){
      add('crouch',.4,out?some(2,18):4,'hidden',here())
      if(out)visit(spots)
      return
    }
    if(dodge(add,dice,m,settings))return
    // Off to the thicket, without a stop on the way.
    if(!out){if(!visit(hides,true))add('crouch',.3,.6,'look',here());return}
    const [x0,,z0]=m.at,calm=free(m,settings,()=>[x0,z0],16),stay=(a,b)=>Math.max(.4,Math.min(some(a,b),calm-7)),x=dice()
    if(x<.46){add('eat',.5,stay(3,8),'eat',here());if(calm===16&&m.now-m.time<6)add('crouch',.5,some(2.4,4),'chew',here())}
    else if(x<.62){add('up',.42,stay(3,7),'look',here());add('crouch',.45,stay(.6,1.6),'look',here())}
    else if(x<.72){add('wash',.5,stay(3,6),'wash',here());add('crouch',.5,stay(.6,1.6),'look',here())}
    else if(x<.8)add('crouch',.4,stay(3,8),'look',here())
    else if(!(x<.95?visit(spots):visit(hides)))add('crouch',.4,stay(1.5,3),'look',here())
  }
  // A span ends and begins in the thicket. It waits until the way there is free.
  const close={time:50,whole:['hop'],plan(add,dice,last,m,settings){
    m.at=last.data.at;m.turn=last.data.turn
    if(last.pose!=='crouch')add('crouch',.42,.2,'look',{at:m.at,turn:m.turn})
    while(!hides.includes(m.at)){
      if(roam(add,dice,m,settings,mixed(dice,hides),true))break
      // Round the others, if they sit in the way. When no time is left, the way that keeps the farthest from them.
      const round=bends.flatMap(by=>hides.map(to=>{
        const a=route(dice,m.at,by,m.turn,true),b=route(dice,by,to,a.turn,true)
        return {...b,steps:[...a.steps,...b.steps],length:a.length+b.length,place:t=>t<a.length?a.place(t):b.place(t-a.length)}
      })),late=m.now>m.end-19
      const all=(late?[...hides.map(to=>route(dice,m.at,to,m.turn,true)),...round]:round).filter((way,i)=>(late&&i<hides.length)||way.length<m.end-m.now-1.5)
      const best=all.map(way=>[room(m,settings,way),way]).sort((a,b)=>b[0]-a[0])[0]
      if(best&&(late||best[0]>=1)){go(add,m,best[1]);break}
      if(!dodge(add,dice,m,settings))add('crouch',.2,.6,'look',{at:m.at,turn:m.turn})
    }
    add('crouch',.4,1,'hidden',{at:m.at,turn:m.turn})
  }}
  const at=lives[n]=life(seed,plan,{span,shift:n*97,close}),p={},q={},options={coat:n%3,yaw:0,breeze:0,twitch:0,stalk:0},place={pose:p,options,level:ground,rate:12,lift:0,x:0,y:0,scale:1,grass:0}
  return {name:'rabbit',from:n?n<2?2:3:1,box:[-34,-62,34,7],size:2.2,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step,u=t-move
      const on=act==='hop'?0:ease(clamp(Math.min(u/.35,(length-t)/.35)))
      let [x,,z]=data.at,turn=data.turn
      place.lift=0;place.now=evening(values.hour);place.rate=12;options.lift=0
      if(act==='hop'){
        const s=t/length,i=Math.max(1,cycle.findIndex(one=>one[0]>=s)),[a,from]=cycle[i-1],[b,to]=cycle[i]
        between(p,poses[from],poses[to],ease((s-a)/(b-a)))
        if(before.act!=='hop'&&s<.16)between(p,poses[before.pose],Object.assign(q,p),ease(s/.16))
        const fly=flown(s)
        x=mix(data.from[0],x,fly);z=mix(data.from[2],z,fly)
        place.lift=data.high*4*fly*(1-fly);place.rate=24
        // On the spot it turns in the air. Before a hop to the side it turns as it gathers itself: it leaves nose first.
        turn=data.old+ways(data.old,turn)*(data.from===data.at?ease((s-.16)/.54):ease((s-.06)/.17))
      }else{
        // After a hop the body gathers itself.
        const start=before.act==='hop'?poses.press:poses[before.pose]
        travel(p,start,poses[step.pose],move?clamp(t/move):1,late,feet)
        if(before.act==='hop'&&!move)between(p,poses.press,poses[step.pose],ease(t/.3))
      }
      const [px,py]=project(x,ground,z)
      place.x=px;place.y=py;place.scale=scaleAt(py,ground)*size/100;if(act!=='hop'&&place.scale<1.5)place.rate=8;
      // It leaps over the grass, comes down among the first blades and sinks in behind the others.
      const there=meadow(px,py),edge=Math.min(there,.4)
      place.deep=act==='hidden'?mix(edge,there,ease(t/.6)):act!=='hop'?there:edge*(1-.6*Math.min(1,place.lift/12))
      if(act==='hop'&&before.act==='hidden')place.deep=mix(there,place.deep,ease(t/length/.24))
      options.lift=place.lift;place.lift*=place.scale
      if(act==='hidden'&&(u>1||before.act==='hidden'))return null
      p.turn[0]=turn
      // From behind, ears that lie flat would only be two round knobs: there it carries them higher.
      if(act==='hop')p.ears[2]*=1-.75*ease((-Math.sin(turn*Math.PI/180)-.3)/.5)
      const blow=gust(px,py,time)*settings.wind
      options.breeze=(blow*.55+.25*Math.sin(time*3.1+n)*blow)*(act==='hop'?.3:1)
      options.yaw=0;options.stalk=0
      const busy=sometimes(time+n*3,3.2,1.9,seed+1,.85)
      options.twitch=busy>=0&&act!=='hop'?(Math.floor(time*12)%2?1:-.6):0
      // Breath, eyes, ears.
      p.mid[3]+=Math.sin(time*4.4+n)*.14;p.chest[3]+=Math.sin(time*4.4+n)*.12
      const blink=sometimes(time+n,5.7,.3,seed+2,.8)
      if(blink>=0)p.eyes[0]*=1-hold(blink,0,.09,.16,.3)
      if(act!=='hop')for(const i of [0,1]){
        const e=sometimes(time+i*2+n,3.9,1.5,seed+3+i,.8)
        if(e>=0)p.ears[i]+=(i?1:-1)*1.2*hold(e,0,.16,1.1,1.5)
        p.ears[2]+=.05*Math.sin(time*1.1+i)
      }
      // All of them hear the same noise.
      const noise=sometimes(time,71,4.6,99,.8),alarm=noise>=0&&act!=='hop'?hold(noise-n*.12,0,.25,3.6,4.5):0
      if(act==='look'||act==='chew'){
        options.yaw=glance(time+n,3.7,seed+6,0,.3)*38*on
        p.look[0]+=glance(time+n,3.7,seed+6,1,.3)*8*on
      }
      if(act==='eat'){
        const bob=Math.sin(u*3.1)*.5+Math.sin(u*7.3)*.5
        p.head[1]+=bob*.7*on;p.head[0]+=Math.sin(u*.9)*1.2*on;p.look[0]+=bob*4*on;options.yaw=Math.sin(u*.55)*18*on
      }
      if(act==='chew'){
        const munch=Math.floor(time*12)%3
        p.look[0]+=(munch-1)*2.4*on;p.head[1]+=(munch-1)*.16
        options.stalk=clamp(1-u/(length-move-.5))*ease(u/.1+1)
      }
      if(act==='wash'){
        const k=Math.sin(u*8)*on,over=Math.max(0,Math.sin(u*1.6))*on
        for(const s of 'NF'){p['paw'+s][1]+=k*1.5+over*3;p['paw'+s][0]-=over*1.2;p['elbow'+s][1]+=k*.6+over}
        p.look[0]+=k*4-over*8;p.look[1]+=Math.sin(u*2.1)*7*on
      }
      if(alarm>0&&act!=='wash'){
        p.head[1]+=alarm*(act==='eat'?8:2.4);p.neck[1]+=alarm*(act==='eat'?4:1.2);p.look[0]=mix(p.look[0],4,alarm);p.ears[0]*=1-alarm;p.ears[1]*=1-alarm;p.ears[2]*=1-alarm;options.yaw*=1-alarm
      }
      return place
    },
    draw(b,{pose,options},sun){drawRabbit(b,pose,sun,options)}}
}
