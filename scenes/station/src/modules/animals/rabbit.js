import {melting,painter,coat,under,blob,stroke,oval,lit,shaded,deep,line} from './ink.js'
import {facing,aspect,skull,chain,clamp,mix,ease,hold,sometimes,between,chance,choose} from './body.js'
import {life,travel,glance,welcome,visit} from './life.js'
import {legs,along,axis,step,toward,ways,meadow} from './way.js'
import {onLevel,project,scaleAt,ground} from '../layout.js'
import {gust} from '../wind.js'
import {hopped,crept,gone,drawn} from './rabbit-hop.js'

// Wild rabbits: brown with a pale belly.
const coats=[{fur:'#c6a277',back:'#a27a55',nape:'#bd8a5e',pale:'#f3e7cf',tip:'#6b4a38'},{fur:'#b8a48c',back:'#92796a',nape:'#ab8a70',pale:'#f0e8d8',tip:'#5b4940'},{fur:'#d0aa7c',back:'#b08355',nape:'#c78f5c',pale:'#f6ecd6',tip:'#7a523a'}]
const ink='#452e22',pink='#e0a793'

const crouch={
  turn:[0],hip:[-7,9.4,0,8.3],mid:[-.5,9.6,0,7.2],chest:[5.8,9,0,5.8],neck:[9.6,12.4,0,4.4],
  thighN:[-6.6,7.8,3.6,6.4],kneeN:[.6,5,4.8,3.1],heelN:[-5.4,1.7,5.2,1.6],toeN:[4.6,1.5,5.4,1.8],
  thighF:[-6.6,7.8,-3.6,6.4],kneeF:[.6,5,-4.8,3.1],heelF:[-5.4,1.7,-5.2,1.6],toeF:[4.6,1.5,-5.4,1.8],
  shoulderN:[6.4,7.6,2.4,3.6],elbowN:[5.6,4.4,2.8,2.1],pawN:[8.6,1.4,2.4,1.7],
  shoulderF:[6.4,7.6,-2.4,3.6],elbowF:[5.6,4.4,-2.8,2.1],pawF:[8.6,1.4,-2.4,1.7],
  head:[13.2,16,0,1],look:[-4,0],ears:[0,0,.12],fold:[0,0],eyes:[1],tail:[-14.6,9.6,0,2.7]}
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
// Belly on the ground, the hind legs stretched out behind.
const lie={...crouch,
  hip:[-8.4,7.2,0,7.6],mid:[-.4,7,0,6.9],chest:[7,7.2,0,5.8],neck:[11,10.8,0,4.4],
  thighN:[-10,6,3.8,5.6],kneeN:[-11.6,3.4,6,2.9],heelN:[-17.4,2,5.8,1.6],toeN:[-26.4,1.5,5.2,1.7],
  thighF:[-10,6,-3.8,5.6],kneeF:[-11.6,3.4,-6,2.9],heelF:[-16.4,2,-5.8,1.6],toeF:[-25,1.5,-5.2,1.7],
  shoulderN:[7.8,6,2.6,3.6],elbowN:[9,2.8,3.4,2.1],pawN:[14.6,1.4,2.8,1.7],shoulderF:[7.8,6,-2.6,3.6],elbowF:[9.4,2.8,-3.4,2.1],pawF:[15.8,1.4,-2.8,1.7],
  head:[14.4,14.4,0,1],look:[-2,0],ears:[0,0,.3],tail:[-15.6,8,0,2.7]}
const doze={...crouch,hip:[-7,8.6,0,8.6],mid:[-.4,8.4,0,7.7],chest:[5.8,7.8,0,6.3],neck:[9.2,10,0,4.7],shoulderN:[6.4,6.6,2.4,3.7],elbowN:[5.4,3.8,3,2.2],shoulderF:[6.4,6.6,-2.4,3.7],elbowF:[5.4,3.8,-3,2.2],
  head:[12.2,12.8,0,1],look:[-9,0],ears:[0,0,.92],eyes:[0]}
// The fore paws far ahead, the rump up.
const stretch={...crouch,
  hip:[-6.4,14,0,7.6],mid:[1.2,10.8,0,6.9],chest:[8.6,6.8,0,5.7],neck:[12.8,9,0,4.4],
  thighN:[-6.2,11.4,3.6,6],kneeN:[-.6,7.2,4.8,3],heelN:[-4.6,4.4,5.2,1.6],thighF:[-6.2,11.4,-3.6,6],kneeF:[-.6,7.2,-4.8,3],heelF:[-4.6,4.4,-5.2,1.6],
  shoulderN:[10.6,6,2.4,3.6],elbowN:[14.8,3,2.8,2.1],pawN:[20,1.4,2.4,1.7],shoulderF:[10.6,6,-2.4,3.6],elbowF:[15.6,3,-2.8,2.1],pawF:[21.2,1.4,-2.4,1.7],
  head:[16.4,13.2,0,1],look:[8,0],ears:[0,0,.7],eyes:[0],tail:[-13.4,16.6,0,2.7]}
const dig={...crouch,hip:[-6.6,10.8,0,8.1],mid:[.2,9.4,0,7.1],chest:[6.8,7.8,0,5.8],neck:[10.8,9,0,4.4],shoulderN:[8,7,2.4,3.6],elbowN:[9,4.2,2.9,2.1],pawN:[13,1.4,2.4,1.7],shoulderF:[8,7,-2.4,3.6],elbowF:[9,4.2,-2.9,2.1],pawF:[13,1.4,-2.4,1.7],
  thighN:[-6.2,9,3.6,6.3],thighF:[-6.2,9,-3.6,6.3],head:[13.8,13,0,1],look:[-24,0],ears:[0,0,.4],tail:[-14,11.6,0,2.7]}
// Tall and still, all four feet on the ground.
const alert={...crouch,mid:[-1,10.6,0,7.1],chest:[4.6,11.8,0,5.7],neck:[7.4,16.8,0,4.3],shoulderN:[5.8,10,2.4,3.5],elbowN:[6,5.6,2.8,2.1],shoulderF:[5.8,10,-2.4,3.5],elbowF:[6,5.6,-2.8,2.1],head:[9.8,21.2,0,1],look:[2,0],ears:[0,0,-.04]}
// A hind foot at the ear of its side.
const scratchN={...crouch,
  hip:[-6.4,8.8,-1.4,8.2],mid:[-1.6,11.8,-1.6,7.1],chest:[3.6,13.6,-1,5.7],neck:[6.4,17.6,.2,4.3],
  thighN:[-3.8,9,4.2,5.8],kneeN:[2.8,7.2,8.4,2.9],heelN:[4.6,13.4,10,1.6],toeN:[8.6,20.6,8.2,1.7],thighF:[-6.4,7.6,-4.4,6.3],
  shoulderN:[5,11.4,1.8,3.5],elbowN:[5.8,6.2,2.4,2.1],shoulderF:[5,11.4,-3,3.5],elbowF:[5.8,6.2,-3.2,2.1],
  head:[8.8,21.2,1.4,1],look:[-10,-24],ears:[-.6,0,.3],eyes:[.1]}
// Both paws draw an ear down before the cheek.
const earN={...wash,chest:[1.4,20.8,0,5.6],head:[6.4,29,0,1],look:[-20,-16],fold:[1,0],pawN:[13.4,25,4.6,1.6],elbowN:[8.8,19.4,4.4,2],pawF:[13.4,25,1.6,1.6],elbowF:[8.6,18.8,-2.4,2]}
// The other side does the same.
const twin=pose=>Object.fromEntries(Object.keys(pose).map(key=>{
  const side=key[key.length-1],j=/[NF]$/.test(key)?pose[key.slice(0,-1)+(side==='N'?'F':'N')]:pose[key]
  return [key,key==='ears'?[j[1],j[0],j[2]]:key==='fold'?[j[1],j[0]]:key==='look'?[j[0],-j[1]]:j.length===4?[j[0],j[1],-j[2],j[3]]:[...j]]
}))
export const poses={crouch,eat,up,wash,press,leap,land,lie,doze,stretch,dig,alert,scratchN,scratchF:twin(scratchN),earN,earF:twin(earN)}

// turn is the heading of the body; look[2] the way of the head beside it.
export function drawRabbit(b,p,sun,look){melting(b,p.turn[0],(as,b)=>paintRabbit(b,p,sun,look,as))}
function paintRabbit(b,p,sun,{coat:kind=0,yaw=0,breeze=0,twitch=0,stalk=0,lift=0,yawn=0}={},as){
  const {fur,back,nape,pale,tip}=coats[kind],{paint}=b,turn=p.turn[0],view=facing(turn),paintPart=painter(b,sun,.26,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,...how})
  const [beside,facingUs]=aspect(as),near=beside>=0?'N':'F',far=near==='N'?'F':'N',seen=facing(as)
  const h=view(...p.hip),m=view(...p.mid),n=view(...p.chest),o=view(...p.neck)
  const flip=h[0]<o[0]?-1:1,mark=coat([h[0]*1.7-m[0]*.7,h[1]*1.7-m[1]*.7,h[0],h[1],m[0],m[1],n[0],n[1],o[0],o[1]],[p.hip[3],p.hip[3],p.mid[3],p.chest[3],p.neck[3]].map(r=>r*flip))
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
  const headFirst=seen(...p.head)[2]<seen(...p.chest)[2]-3
  const tailLast=seen(...p.tail)[2]>seen(...p.hip)[2]+1.5
  const front=facingUs>.6
  {const x=[view(...p.toeN)[0],view(...p.toeF)[0],h[0]-7,h[0]+7,p.pawN[1]<3?view(...p.pawN)[0]:h[0]];under(b,Math.min(...x)-1.5,Math.max(...x)+1.5,2.4,.3,lift)}
  const behind=facingUs<-.8
  // Seen from the front, legs that trail are behind the body.
  const trails=front&&p['toe'+near][0]<-7
  hind(far);if(trails)hind(near);if(!front)fore(far)
  if(behind&&p.pawN[1]<12)fore(near)
  if(!tailLast)puff()
  if(p.pawN[1]>=12&&facingUs<=-.5)fore(near)
  if(headFirst)drawHead()
  part(chain(view,p.hip,p.mid,p.chest,p.neck,...(headFirst?[]:[[p.head[0],p.head[1],p.head[2],3.4]])),{blend:4,dye:belly})
  if(front&&p.pawN[1]<12)fore(far)
  if(!behind&&p.pawN[1]<12)fore(near)
  // A hind foot that scratches comes before the head.
  const raised=p['toe'+near][1]-p.hip[1]>6
  if(!raised&&!trails){hind(near);toes(p['toe'+near],1.8)}
  if(tailLast)puff()
  if(front&&p.pawN[1]>=12&&p.eyes[0]>.3){fore(far);fore(near)}
  if(!headFirst)drawHead()
  if(raised)hind(near)
  if(p.pawN[1]>=12&&facingUs>-.5&&!(front&&p.eyes[0]>.3)){if(front)fore(far);fore(near)}

  function drawHead(){
    const centre=view(p.head[0],p.head[1],p.head[2]),{flat:q,limb,depth,round}=skull(centre,[turn+yaw,p.look[0],p.look[1]],1.16,5,0)
    const away=depth(0,0,1)<0?1:-1
    const nf0=side=>depth(1,0,side*.5)>.1?fur:back
    const ear=side=>{
      const own=p.ears[side>0?0:1],lay=clamp(p.ears[2]+breeze*.16,-.2,1.1),drop=p.fold[side>0?0:1],rest=.16+lay*1.35+own*.12,a=mix(rest,-2.1,drop),half=mix(rest,-1,drop),f=-Math.sin(a),u=Math.cos(a),out=mix(.17+Math.max(0,.12-lay*.1)+own*.1,.42,drop)
      const base=[-1.5,3,side*1.6],mid=[base[0]-Math.sin(half)*5.8,base[1]+Math.cos(half)*5.8,base[2]+side*out*6],end=[base[0]+f*11.4-breeze*.8,base[1]+u*11.4,base[2]+side*out*10.5]
      part(limb([...base,1.35],[...mid,2.05],[...mid,2.05],[...end,.7]),{blend:1,seed:6+side,colour:nf0(side),fade:[...q(-.6,1.6,side*1.2),4],dye(){paint(blob([...q(end[0]+4*f,end[1]+4*u,end[2]+3),...q(end[0]-f*1.6,end[1]-u*1.6,end[2]+2.6),...q(end[0]-f*2.8,end[1]-u*2.8,end[2]),...q(end[0]-f*1.6,end[1]-u*1.6,end[2]-2.6),...q(end[0]+4*f,end[1]+4*u,end[2]-3)]),tip)}})
      // The open side looks forward and out, and turns with the ear.
      const nf=u*.75+own*.3,nu=-f*.75,ns=side*(.65-own*.5-drop*1.6)
      if(depth(nf,nu,ns)>.12){
        const w=1.05,off=1.1,e=(t,x)=>q(mix(base[0],end[0],t)+nf*off-ns*side*x*.6,mix(base[1],end[1],t)+nu*off,mix(base[2],end[2],t)+ns*off*.4+side*x*nf)
        paint(blob([...e(.12,-w*.6),...e(.45,-w),...e(.7,-w*.75),...e(.88,0),...e(.7,w*.75),...e(.45,w),...e(.12,w*.6)]),pink,'#a80000')
      }
    }
    const down=side=>p.fold[side>0?0:1]>.3
    for(const side of [away,-away])if(!down(side))ear(side)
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
    // The mouth of a long yawn.
    if(yawn>.05&&depth(1,-.2,0)>-.1)paint(blob([...q(6.3,-1.7,.9*yawn),...q(6.4,-1.5,0),...q(6.3,-1.7,-.9*yawn),...q(5.6,-2-yawn*2.2,-.8*yawn),...q(5.3,-2.1-yawn*2.7,0),...q(5.6,-2-yawn*2.2,.8*yawn)]),'#7d3a35',deep)
    if(stalk>.05&&depth(1,0,0)>-.1){const s=away>0?-1:1;paint(stroke([...q(6.3,-1.9,s*.4),...q(6.6+stalk*2.4,-2.2+nose*3,s*1.6),...q(6.4+stalk*4.4,-3.4+nose*4,s*(1+stalk*3))],.62,1,.1),'#8fae3e',lit)}
    // An ear between the paws lies before the cheek.
    for(const side of [away,-away])if(down(side))ear(side)
    for(const s of [1,-1])if(depth(.4,0,s)>0)for(let i=0;i<2;i++)paint(stroke([...q(5.4,-1.3-i*.4,s*1.8),...q(4.6,-1-i*.9,s*4.2),...q(3.4,-1.4-i*1.5,s*6.4)],.1,1,.1),'#fffaf0',lit)
  }
}

// LIFE: they come out of the tall grass at the lower left in the morning, graze between the tracks,
// listen, wash, play, doze, hop a little further, hide and come again.
const metres=list=>list.map(([x,y])=>onLevel(x,y,ground)),span=420
// Every rabbit has places of its own: they never sit in one another.
const own=[[[318,642],[308,508],[262,590]],[[292,562],[352,694],[322,468]],[[334,602],[206,636],[276,524]],[[300,684],[326,538],[178,618]]].map(metres),hides=metres([[166,706],[110,694],[200,713]])
// Corners of the ways round somebody who sits before the thicket.
const bends=metres([[262,520],[226,574],[352,590],[190,640],[352,660]])
// The strip between the tracks and the meadow, on the picture.
const edge=y=>334+(y-477)*.48,open=([x,y])=>x>120&&x<Math.min(352,edge(y))&&y>470&&y<694
// How often each of them does what: the first is watchful, the second playful, the third lazy, the fourth never sits for long.
const natures=[
  {graze:30,watch:17,groom:12,look:9,rest:5,play:3,dig:4,go:15,home:3,stamp:.8},
  {graze:27,watch:9,groom:11,look:6,rest:6,play:12,dig:6,go:16,home:3,stamp:.35},
  {graze:32,watch:6,groom:12,look:7,rest:18,play:2,dig:3,go:11,home:3,stamp:.15},
  {graze:27,watch:9,groom:9,look:7,rest:4,play:8,dig:8,go:22,home:5,stamp:.35}]
const late={head:0,look:0,ears:.04,fold:.1,eyes:0,chest:.08,neck:.04,hip:.14,tail:.16,turn:.02},feet=['pawN','pawF','toeN','toeF','heelN','heelF'],size=1.4
const hops=act=>act==='hop'||act==='joy',quiet=['look','eat','chew','doze','lie','creep']
// So deep in the meadow nobody sees them any more.
const lost=.8
// Towards evening the train and the trees throw their shade over the strip between the tracks.
export const evening=hour=>hour>16.2&&hour<18.8?mix(1,.3,ease((hour-16.2)/.9)):1
// Tufts of single blades stand before the places in the grass: foot on the painting, height, half of the breadth.
export const tufts=[[287,566,15,15],[316,564,9,8],[262,594.5,17,17],[302,511,9,10],[317,471,6.5,8],[214,641,19,19],[330,605.5,8,9]]

// A noise that all of them hear: when it begins, the last one before "time" or the next one.
const noisy=4.6
const noise=time=>{
  for(let n=Math.max(0,Math.floor(time/71)-1);;n++)if(chance(n,99,2)<.8){const at=n*71+chance(n,99,1)*(71-noisy);if(at+noisy>time)return at}
}
// Every rabbit knows the plans of those before it in the list and keeps out of their way.
const lives=[]
const pixel=(x,z)=>{const [px,py]=project(x,ground,z);return [px,py,scaleAt(py,ground)*size/100]}
// Where somebody is at the moment t of a step, in metres.
function spot({act,length,data},t){
  const {at,from,a,b}=data,s=clamp(t/length),f=hops(act)?gone(s,a,b):act==='creep'?drawn(s):1
  return f<1&&from?[mix(from[0],at[0],f),mix(from[2],at[2],f)]:[at[0],at[2]]
}
// Where a rabbit is on the picture: x, y, pixels for a centimetre. Nothing while the grass hides it.
function seen(n,time,clock,settings){
  const {step,before,time:t}=lives[n](time,clock,settings)
  return step.act==='hidden'&&(t-step.move>1||before.act==='hidden')?null:pixel(...spot(step,t))
}
// Less than 1: the two would touch or cover each other. The depth is flat on the picture.
const apart=(a,b)=>{const s=(a[2]+b[2])/2;return Math.hypot((a[0]-b[0])/(46*s),(a[1]-b[1])/(22*s))}
// Hops of a walk: metres and seconds of one, its height, how often it rests between two, how much of the speed is kept from one to the next.
const paces={
  calm:some=>[some(.5,.86),some(.5,.64),some(5,10),some(.05,.45),0],
  quick:some=>[some(.8,1),some(.42,.48),some(5,8),0,.3],
  dash:some=>[some(1,1.18),some(.4,.45),some(4,7),0,.55]
}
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
      const p=n&&pixel(...place(t))
      for(let k=0;k<n;k++){const q=seen(k,Math.min(m.end-.01,m.now+t),m.clock,settings);if(q&&apart(p,q)<1)return t}
    }
    return length
  }
  // The least distance to the others on such a way.
  function room(m,settings,{place,length}){
    let least=9
    for(let t=0;t<length;t+=.2){
      const p=pixel(...place(t))
      for(let k=0;k<n;k++){const q=seen(k,Math.min(m.end-.01,m.now+t),m.clock,settings);if(q)least=Math.min(least,apart(p,q))}
    }
    return least
  }
  // Steps to another place, along the axes. It turns first, in hops on the spot, then goes: always nose first.
  // "low": it sits already, with all feet on the ground. pace: a name of paces.
  function route(dice,a,b,turn,pace,low){
    const some=(a,b)=>a+(b-a)*dice(),steps=[],goal=project(...b),[far,time,high,rest,flow]=paces[pace](some)
    let from=a,length=0
    const add=(...step)=>{steps.push(step);length+=step[1]+step[2]}
    if(a!==b&&!low)add('crouch',.36,.04,'look',{at:a,turn})
    if(a!==b)for(const corner of legs(project(...a),goal,turn)){
      const base=from,start=project(...base),end=corner===goal?b:onLevel(...corner,ground),long=Math.hypot(end[0]-base[0],end[2]-base[2])
      const count=Math.max(1,Math.round(long/far)),to=along(corner[0]-start[0],corner[1]-start[1]),sweep=ways(turn,to)
      if(Math.abs(sweep)>24)turn=pivot(add,from,turn,to)
      for(let i=1;i<=count;i++){
        const next=i===count?end:base.map((v,k)=>mix(v,end[k],i/count)),own=long/count
        add('crouch',0,time*(.8+.2*Math.min(1.1,own/far))*(flow?1:some(.94,1.08)),'hop',{at:next,from,turn:to,old:turn,far:own*100/size,high:high*some(.85,1.15)*Math.min(1,.35+own/far*.65)})
        turn=to;from=next
        if(next!==b&&dice()<rest)add('crouch',.12,some(.25,1.7),'look',{at:next,turn})
      }
    }
    // In a run the speed is kept from hop to hop, and the fore paws come down farther behind.
    if(flow)for(let i=1;i<steps.length;i++){
      const [,,t,,x]=steps[i-1],[,,u,,y]=steps[i]
      if(!x.far||!y.far||x.turn!==y.turn)continue
      const v=flow*Math.min(x.far/t,y.far/u);x.b=v*t/x.far;y.a=v*u/y.far;x.next=y.back=Math.min(11,v*.055)
    }
    return {steps,length,turn,to:b,
      place(t){
        for(const [,move,stay,act,data] of steps){if(t<move+stay)return spot({act,length:move+stay,data},t);t-=move+stay}
        return [b[0],b[2]]
      }}
  }
  // Turns on the spot in small hops.
  function pivot(add,at,turn,to){
    const sweep=ways(turn,to),parts=Math.ceil(Math.abs(sweep)/50),old=turn
    for(let k=1;k<=parts;k++){const next=k<parts?axis(old+sweep*k/parts):to;add('crouch',0,.44,'hop',{at,from:at,turn:next,old:turn,far:0,high:5});turn=next}
    return turn
  }
  const mixed=(dice,list)=>list.map(one=>[dice(),one]).sort((a,b)=>a[0]-b[0]).map(one=>one[1])
  const go=(add,m,{steps,turn,to})=>{for(const step of steps)add(...step);m.at=to;m.turn=turn}
  const settle=(add,m,turn)=>{
    if(Math.abs(ways(m.turn,turn))<1)return
    if(m.pose!=='crouch')add('crouch',.36,.1,'look',{at:m.at,turn:m.turn})
    m.turn=axis(pivot(add,m.at,m.turn,turn))
  }
  // Goes to the first of the places to which the way is free, and which stays free for a while.
  function roam(add,dice,m,settings,list,pace,stay=5){
    for(const to of list){
      if(Math.hypot(to[0]-m.at[0],to[2]-m.at[2])<.5)continue
      const way=route(dice,m.at,to,m.turn,pace,m.pose==='crouch'),all=way.length+(hides.includes(to)?1.4:stay)
      if(free(m,settings,way.place,all)<all)continue
      go(add,m,way)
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
      return mixed(dice,[...Array(16).keys()].map(i=>{const [a,b]=toward(i*step);return [x+a*k,y+b*k]}).filter(open)).map(p=>onLevel(...p,ground))
    }).flat()
    const go=(list,stay)=>roam(add,dice,m,settings,list,'quick',stay)
    return go(mixed(dice,spots),9)||go(aside,9)||go(mixed(dice,hides))||calm<4&&go(aside,1)
  }
  const plan=(put,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),out=awake(m.time,m.clock,settings)
    const add=(pose,move,stay,act,data)=>{
      // Quiet acts do not change in the middle of a noise.
      if(quiet.includes(act)&&stay>1){
        const from=m.now+move,at=noise(from),end=from+stay
        if(end>at-.5&&end<at+noisy+.2)stay=at-.6-from>Math.max(1,stay*.5)?at-.6-from:at+noisy+.3-from
      }
      put(pose,move,stay,act,data);m.pose=pose
    }
    if(!m.at){m.at=hides[Math.floor(dice()*hides.length)];m.turn=axis(-20+80*dice());m.past=[];m.mood=natures[Math.floor(dice()*4)];m.pose='crouch'}
    const here=()=>({at:m.at,turn:m.turn}),visit=(list,pace)=>roam(add,dice,m,settings,mixed(dice,list),pace)
    if(hides.includes(m.at)){
      add('crouch',.4,out?some(2,18):4,'hidden',here())
      if(out&&!visit(spots,dice()<.25?'dash':'calm'))visit(spots,'quick')
      return
    }
    if(dodge(add,dice,m,settings))return
    // Off to the thicket, without a stop on the way.
    if(!out){if(!visit(hides,'dash'))add('crouch',.3,.6,'look',here());return}
    const most=40,[x0,,z0]=m.at
    let time=1
    while(time<most&&awake(m.time+time,m.clock,settings))time++
    // So long it can stay here: nobody comes and nothing calls it home.
    const calm=free(m,settings,()=>[x0,z0],most),left=Math.min(calm===most?most:calm-7,time)
    // No way is free: it waits a moment.
    if(left<2){add('crouch',.3,.6,'look',here());return}
    // They hear something: every one waits.
    const sound=noise(m.now)
    if(m.now>sound-.4&&m.now<sound+3.4){add('crouch',.3,sound+noisy-m.now,'look',here());return}
    const own=natures[n],much=key=>(own[key]*2+m.mood[key])/3
    if(sound-m.now<9&&sound-m.now>.9&&left>17&&dice()<own.stamp&&m.heard!==sound){
      // The watchful one knows it first, sits up and stamps.
      m.heard=sound
      add('crouch',.4,sound-m.now-.4-.15,'chew',here());add('alert',.3,some(3.4,4.4),'stamp',here());add('crouch',.5,some(.8,2),'look',here());return
    }
    const stay=(a,b)=>Math.max(.4,Math.min(some(a,b),left-(m.now-m.time)-.8)),long=s=>left-(m.now-m.time)>s,face=()=>Math.sin(m.turn*Math.PI/180)
    // Which hind foot and which ear are before us.
    const side=()=>Math.cos(m.turn*Math.PI/180)>=0?'N':'F'
    // From where one sees what it does: not with the back to us.
    const show=()=>{if(face()<.05)settle(add,m,axis(Math.cos(m.turn*Math.PI/180)>=0?some(0,45):some(135,180)))}
    // Its fore paws have room before the rail when it lies down this way.
    const clear=turn=>{const [x,y,s]=pixel(m.at[0],m.at[2]),[a,b]=toward(turn);return x+a*24*s<edge(y+b*24*s)}
    // Quite from aside.
    const aside=()=>{const c=Math.cos(m.turn*Math.PI/180);if(Math.abs(c)<.9||!clear(m.turn))settle(add,m,axis((Math.abs(c)<.3?dice()<.5:c>0)||!clear(180)?some(-10,30):some(150,190)))}
    const look=(a,b)=>add('crouch',.42,stay(a,b),dice()<.3?'chew':'look',here())
    // It feeds on: a few small steps ahead, while there is room.
    const graze=()=>{
      add('eat',.5,stay(3,9),'eat',here())
      for(let k=0;k<4&&dice()<.62&&long(5);k++){
        const [x,y,s]=pixel(m.at[0],m.at[2]),[a,b]=toward(m.turn),far=some(6,11)*s,to=[x+a*far,y+b*far],at=onLevel(...to,ground),time=some(1.05,1.6)
        if(!open(to)||free(m,settings,()=>[at[0],at[2]],time+12)<time+12)break
        add('eat',0,time,'creep',{from:m.at,at,turn:m.turn});m.at=at
        add('eat',0,stay(1.2,4.5),'eat',here())
      }
      if(dice()<.45&&long(4))add('crouch',.5,some(2,4),'chew',here())
    }
    const things={
      look:()=>look(2,8),
      graze,
      watch(){
        if(dice()<.3)settle(add,m,axis(m.turn+some(-70,70)))
        add('up',.46,stay(2.4,7),'look',here())
        if(dice()<.3&&long(4)){add('crouch',.42,stay(.4,1.2),'look',here());settle(add,m,axis(m.turn+some(-90,90)));add('up',.46,stay(1.6,4),'look',here())}
        look(.6,1.6)
      },
      groom(){
        const list=mixed(dice,['wash','wash','ear','scratch']).slice(0,1+Math.floor(dice()*2.6))
        if(list.includes('ear'))aside();else show()
        for(const what of list){
          if(!long(6))break
          if(what==='wash')add('wash',.5,stay(2.6,5.6),'wash',here())
          else if(what==='ear')add('ear'+side(),.8,some(2.8,4.4),'ear',here())
          else{add('crouch',.4,.2,'look',here());add('scratch'+side(),.55,some(1.1,2.3),'scratch',here());add('crouch',.5,.3,'look',here())}
        }
        if(dice()<.4&&long(3)){add('crouch',.45,.2,'look',here());add('crouch',0,.7,'shake',here())}
        look(.6,1.8)
      },
      rest(){
        if(long(16)&&dice()<.55){
          // The legs go behind it, later it stretches.
          aside();add('lie',.95,stay(9,28),dice()<.4?'doze':'lie',here());add('crouch',.9,.3,'look',here())
          if(long(4)&&dice()<.8)add('stretch',.8,some(1.6,2.4),'stretch',here()),add('crouch',.6,some(.4,1.4),'look',here())
        }else{
          const longs=dice()<.35;if(longs||!clear(m.turn))aside()
          add('doze',.9,stay(7,24),'doze',here());add('crouch',.7,some(.6,1.6),'look',here());if(longs&&long(4))add('stretch',.8,some(1.6,2.4),'stretch',here()),add('crouch',.6,some(.4,1),'look',here())
        }
      },
      dig(){
        aside();add('dig',.4,.2,'dig',here())
        for(let k=0;k<1+dice()*2.4&&long(4);k++){add('dig',k?.4:0,some(1,2.2),'dig',here());add('eat',.35,some(.7,1.6),'eat',here())}
        look(.6,2)
      },
      play(){
        // Leaps for joy, on the spot or in the middle of a run.
        if(dice()<.5&&long(8))visit(spots,'dash')
        for(let k=0;k<1+dice()*1.8;k++){
          show();if(m.pose!=='crouch')add('crouch',.36,.04,'look',here())
          let old=m.turn,turn=axis(old+some(-50,50));if(Math.abs(ways(old,turn))<20)turn=axis(old+(dice()<.5?-1:1)*22.5)
          add('crouch',0,some(.72,.8),'joy',{at:m.at,from:m.at,turn,old,far:0,high:some(17,24),joy:dice()<.5?-1:1});m.turn=turn
        }
        if(dice()<.45)visit(spots,'dash')
        look(.8,3)
      },
      go(){
        if(!visit(spots,dice()<.16?'dash':'calm')){look(1.5,3);return}
        // They like to sit where they see the most: seldom with the back to us.
        if(face()<-.5&&dice()<.6)settle(add,m,axis(ways(0,m.turn)>-90?some(-20,40):some(140,200)))
      },
      home(){if(!visit(hides,'calm'))look(1.5,3)}
    }
    const what=choose(dice,Object.keys(things).filter(key=>left>({rest:12,play:9,groom:6,dig:6,watch:4}[key]??0)).map(key=>[much(key),key]),m.past)
    m.past=[what,...m.past].slice(0,3)
    things[what]()
  }
  // A span ends and begins in the thicket. It waits until the way there is free.
  const close={time:50,whole:['hop','joy','creep','stamp','stretch','scratch','shake'],plan(add,dice,last,m,settings){
    m.at=last.data.at;m.turn=axis(last.data.turn);m.pose=last.pose
    const put=(...step)=>{add(...step);m.pose=step[0]}
    if(last.pose!=='crouch')put('crouch',.6,.2,'look',{at:m.at,turn:m.turn})
    while(!hides.includes(m.at)){
      if(roam(put,dice,m,settings,mixed(dice,hides),'quick'))break
      // Round the others, if they sit in the way. When no time is left, the way that keeps the farthest from them.
      const round=bends.flatMap(by=>hides.map(to=>{
        const a=route(dice,m.at,by,m.turn,'quick',true),b=route(dice,by,to,a.turn,'quick',true)
        return {...b,steps:[...a.steps,...b.steps],length:a.length+b.length,place:t=>t<a.length?a.place(t):b.place(t-a.length)}
      })),late=m.now>m.end-19
      const all=(late?[...hides.map(to=>route(dice,m.at,to,m.turn,'quick',true)),...round]:round).filter((way,i)=>(late&&i<hides.length)||way.length<m.end-m.now-2.5)
      const best=all.map(way=>[room(m,settings,way),way]).sort((a,b)=>b[0]-a[0])[0]
      if(best&&(late||best[0]>=1)){go(put,m,best[1]);break}
      if(!dodge(put,dice,m,settings))put('crouch',.2,.6,'look',{at:m.at,turn:m.turn})
    }
    put('crouch',.4,1,'hidden',{at:m.at,turn:m.turn})
  }}
  const at=lives[n]=life(seed,plan,{span,shift:n*97,close}),p={},options={coat:n%3,yaw:0,breeze:0,twitch:0,stalk:0,yawn:0},place={pose:p,options,level:ground,rate:12,lift:0,x:0,y:0,scale:1,grass:0,act:''}
  return {name:'rabbit',from:n?n<2?2:3:1,box:[-34,-62,34,7],size:2.2,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step,u=t-move,hop=hops(act)
      const on=hop?0:ease(clamp(Math.min(u/.35,(length-t)/.35))),add=(key,i,v)=>{p[key][i]+=v}
      let turn=data.turn
      place.act=act;place.lift=0;place.now=evening(values.hour);place.rate=12;options.lift=0
      if(!hop&&act!=='creep'){
        // After a hop the body gathers itself.
        travel(p,hops(before.act)?poses.press:poses[before.pose],poses[step.pose],move?clamp(t/move):hops(before.act)?ease(t/.3):1,late,feet)
      }
      // The paws reach up first, then the ear comes down between them.
      if(act==='ear'&&t<move)for(const i of [0,1])p.fold[i]=poses[step.pose].fold[i]*ease((t/move-.62)/.38)
      if(act==='ear'&&t<move+.3)for(const s of 'NF'){const k=hold(t/move,.1,.62,.66,1.05)*5;p['paw'+s][1]+=k;p['elbow'+s][1]+=k*.62;p['elbow'+s][0]+=k*.2}
      // The ear has slipped away before the paws go down.
      if(before.act==='ear'&&act!=='ear')p.fold[0]=p.fold[1]=0
      // Lying down and getting up, a hind foot swings round its heel, one after the other.
      if(move&&t<move&&(before.pose==='lie')!==(step.pose==='lie'))for(const [n,s] of ['N','F'].entries()){
        const a=Math.PI*ease((t/move-.08-n*.14)/.66),k=.5-.5*Math.cos(a),toe=p['toe'+s],u=poses[before.pose]['toe'+s],v=poses[step.pose]['toe'+s]
        toe[0]=mix(u[0],v[0],k);toe[1]=1.5+Math.sqrt(Math.max(0,Math.sin(a)))*2;toe[2]=mix(u[2],v[2],k)+(n?-8:8)*Math.sin(a)
        for(const part of ['heel','knee'])for(const i of [0,1,2])p[part+s][i]=mix(poses[before.pose][part+s][i],poses[step.pose][part+s][i],k)
      }
      const [px,py,scale]=pixel(...spot(step,t))
      place.x=px;place.y=py;place.scale=scale
      const moving=hop||act==='creep',from=moving?pixel(data.from[0],data.from[2]):null,to=moving?pixel(data.at[0],data.at[2]):null
      if(hop){
        const [now,up]=hopped(p,poses,{...data,sweep:ways(data.old,data.turn),fresh:!hops(before.act)},clamp(t/length),[px,py,scale],from,to)
        turn=now;place.lift=up
      }else if(act==='creep')travel(p,poses.eat,poses.eat,1,late,[])
      if(!hop&&!moving&&scale<1.5)place.rate=8
      // It leaps over the grass, comes down among the first blades and sinks in behind the others.
      const there=meadow(px,py),edge=Math.min(there,.4)
      place.deep=act==='hidden'?mix(edge,there,ease(t/.6)):!hop?hops(before.act)?mix(edge,there,ease(t/.6)):there:edge*(1-.6*Math.min(1,place.lift/12))
      if(hop&&!hops(before.act))place.deep=mix(there,place.deep,ease(t/length/.24))
      options.lift=place.lift;place.lift*=scale
      if(act==='hidden'&&(u>1||before.act==='hidden'))return null
      p.turn[0]=turn
      // From behind, ears that lie flat would only be two round knobs: there it carries them higher.
      const flat=hop?hops(before.act)?1:ease(t/length/.24):hops(before.act)?1-ease(t/.3):0
      if(flat)p.ears[2]*=1-.75*flat*ease((-Math.sin(turn*Math.PI/180)-.3)/.5)
      const blow=gust(px,py,time)*settings.wind
      options.breeze=(blow*.55+.25*Math.sin(time*3.1+n)*blow)*(hop?.3:1)
      options.yaw=0;options.stalk=0;options.yawn=0
      const busy=sometimes(time+n*3,3.2,1.9,seed+1,.85)
      options.twitch=busy>=0&&!hop&&act!=='doze'?(Math.floor(time*12)%2?1:-.6):0
      // Breath, eyes, ears.
      const slow=act==='doze'?ease(t/2)*ease((length-t)/1.5):0,breath=Math.sin(time*mix(4.4,2.2,slow>.5?1:0)+n)
      p.mid[3]+=breath*(slow>.5?.24*(slow*2-1):.14*(1-slow*2));p.chest[3]+=breath*.12*Math.abs(1-slow*2)
      const blink=sometimes(time+n,5.7,.3,seed+2,.8)
      if(blink>=0)p.eyes[0]*=1-hold(blink,0,.09,.16,.3)
      if(!hop)for(const i of [0,1]){
        const e=sometimes(time+i*2+n,3.9,1.5,seed+3+i,.8)
        if(e>=0)p.ears[i]+=(i?1:-1)*1.2*hold(e,0,.16,1.1,1.5)*(1-p.fold[i])*on
        p.ears[2]+=.05*Math.sin(time*1.1+i)
      }
      const begun=noise(time-1),heard=time-begun,alarm=quiet.includes(act)&&heard>=0&&heard<noisy+.6?hold(heard-n*.12,0,.25,3.6,4.5)*ease(t/.4)*ease((length-t)/.4):0
      if(act==='look'||act==='chew'||act==='lie'){
        const a=act==='lie'?.7:1
        options.yaw=glance(time+n,3.7,seed+6,0,.3)*38*on*a
        add('look',0,glance(time+n,3.7,seed+6,1,.3)*8*on*a)
      }
      if(act==='eat'){
        const bob=Math.sin(u*3.1)*.5+Math.sin(u*7.3)*.5
        add('head',1,bob*.7*on);add('head',0,Math.sin(u*.9)*1.2*on);add('look',0,bob*4*on);options.yaw=Math.sin(u*.55)*18*on
      }
      if(act==='chew'){
        const munch=Math.floor(time*12)%3
        add('look',0,(munch-1)*2.4*on);add('head',1,(munch-1)*.16*on)
        options.stalk=length-move>1.2?clamp(1-u/(length-move-.5))*ease(u/.3+1):0
      }
      if(act==='wash'){
        const k=Math.sin(u*8)*on,over=Math.max(0,Math.sin(u*1.6))*on
        for(const s of 'NF'){add('paw'+s,1,k*1.5+over*3);add('paw'+s,0,-over*1.2);add('elbow'+s,1,k*.6+over)}
        add('look',0,k*4-over*8);add('look',1,Math.sin(u*2.1)*7*on)
      }
      if(act==='ear'){
        // The paws go down along it again and again, then it slips away.
        const i=step.pose==='earN'?0:1,k=.5-.5*Math.cos(u*5.2),free=ease((length-t)/.3)
        for(const s of 'NF'){add('paw'+s,1,(1.8-k*5)*on);add('paw'+s,0,(k*1.2-.6)*on);add('elbow'+s,1,(.6-k*1.8)*on)}
        add('head',1,-k*.5*on);add('look',0,-k*7*on);p.fold[i]*=mix(1,.86+.14*k,on)*free
      }
      if(act==='scratch'){
        const s=step.pose.slice(-1),k=Math.sin(u*27)*on
        add('toe'+s,1,k*1.3);add('toe'+s,0,-k*1.2);add('heel'+s,1,k);add('heel'+s,0,-k*.9);add('knee'+s,1,k*.4);add('head',1,k*.25);add('look',1,k*1.6);place.rate=24
      }
      if(act==='dig'){
        const w=u*23
        for(const [i,s] of ['N','F'].entries()){const a=w+i*Math.PI;add('paw'+s,0,Math.cos(a)*3.2*on);add('paw'+s,1,Math.max(0,Math.sin(a))*3.4*on);add('elbow'+s,0,Math.cos(a)*1.2*on);add('elbow'+s,1,Math.max(0,Math.sin(a))*1.6*on)}
        add('head',1,Math.sin(w*2)*.2*on);options.yaw=Math.sin(u*2.3)*10*on;place.rate=24
      }
      if(act==='shake'){const k=Math.sin(t/length*Math.PI)**2;add('look',1,Math.sin(t*26)*17*k);options.yaw=Math.cos(t*26)*9*k;add('ears',0,Math.sin(t*26-.8)*1.1*k);add('ears',1,Math.sin(t*26-.8)*1.1*k);add('ears',2,.35*k);p.eyes[0]*=1-k;place.rate=24}
      if(act==='stretch'){options.yawn=hold(u,.2,.7,length-move-.7,length-move-.2);add('look',0,options.yawn*12);add('hip',1,.7*on);add('chest',1,-.5*on)}
      if(act==='stamp'){
        // One hind foot comes down hard, some times.
        const s=Math.cos(data.turn*Math.PI/180)>=0?'N':'F',from=[.15,.75,1.9,2.4].slice(0,2+Math.floor(chance(Math.floor(step.start),seed,5)*3))
        for(const a of from)if(u>a&&u<a+.34){const k=(u-a)/.34,up=k<.7?ease(k/.7):1-((k-.7)/.3)**2;add('toe'+s,1,up*3.4);add('heel'+s,1,up*4.4);add('knee'+s,1,up*1.4);add('thigh'+s,1,up*.6);add('hip',1,up*.5);place.rate=24}
        options.yaw=glance(time+n,1.7,seed+6,0,.2)*24*on;p.ears[0]*=1-on;p.ears[1]*=1-on
      }
      if(alarm>0){
        const up=alarm*clamp(20.5-p.head[1],0,6.5);add('head',1,up);add('head',0,-up*.3);add('neck',1,up*.62);add('neck',0,-up*.15);add('chest',1,up*.28);add('shoulderN',1,up*.2);add('shoulderF',1,up*.2);add('mid',1,up*.1)
        p.look[0]=mix(p.look[0],4,alarm);for(const i of [0,1,2])p.ears[i]*=1-alarm;options.yaw*=1-alarm;p.eyes[0]=mix(p.eyes[0],1,alarm)
      }
      if(act==='creep')crept(p,turn,clamp(t/length),[px,py,scale],from,to)
      if(moving||move&&t<move)place.rate=24
      return place
    },
    draw(b,{pose,options},sun){drawRabbit(b,pose,sun,options)}}
}
