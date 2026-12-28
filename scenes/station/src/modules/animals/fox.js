import {melting,painter,under,curve,closed,blob,stroke,oval,lit,shaded,line} from './ink.js'
import {facing,aspect,skull,chain,clamp,mix,ease,hold,sometimes,choose} from './body.js'
import {pelt} from './fur.js'
import {life,travel,glance,visit,round,welcome} from './life.js'
import {way,ways,place,here,face,go,carry,axis,toward,lasting} from './way.js'
import {gaits,walk,pivot,plant,course} from './fox-steps.js'
import {onLevel,scaleAt,ground} from '../layout.js'

// The fox of the night, drawn after the one from the game "Seasons after Fall": small and slim, with a tail longer
// than its body, a white ruff, big dark ears, thin dark legs and eyes that shine turquoise.
const fur='#d9582b',hair='#b8431f',cream='#fbe8c9',glow='#f0a466',sock='#4d1b25',inner='#561a28',tipInk='#2b0d14',ink='#35121a',iris='#5cf5c4'

// Poses, as those of the cat: it looks to the left, N is the side at the viewer.
const stand={
  turn:[22.5],hip:[-11,21.5,0,5.6],mid:[0,21.8,0,5.4],chest:[10,22.6,0,5.9],neck:[15.2,28.6,0,4.5],
  thighN:[-11.5,18.5,2.7,4.8],kneeN:[-7.8,12.2,3.3,2.7],hockN:[-14.2,7.2,3.4,1.35],heelN:[-13.2,2.4,3.4,1],toeN:[-11,.9,3.4,.9],
  thighF:[-9.8,18,-2.7,4.4],kneeF:[-5.4,12,-3,2.6],hockF:[-10.6,7.2,-3.2,1.35],heelF:[-9.4,2.4,-3.2,1],toeF:[-7.2,.9,-3.2,.9],
  shoulderN:[9.2,19.8,2.8,4.1],elbowN:[8,12.4,3,2.1],wristN:[9.4,5.6,3,1.25],pawN:[10.6,1,3,.95],
  shoulderF:[11,19.8,-2.8,3.8],elbowF:[11,12.4,-2.9,2],wristF:[12.6,5.6,-2.9,1.25],pawF:[13.8,1,-2.9,.95],
  head:[19.6,35.6,0,1],look:[26,0,0],eyes:[1,1,0,0],ears:[0,0,0],mouth:[0],
  tail0:[-15.5,23,0,1.5],tail1:[-21,24.2,0,2.4],tail2:[-28.5,25,0,3.7],tail3:[-37,24.4,0,4.7],tail4:[-46,23,0,5],tail5:[-54.5,22.4,0,4.3],tail6:[-62,23.4,0,2.8],tail7:[-69,26,0,.4]}
const sit={...stand,
  turn:[28],hip:[-8,8.6,0,7.3],mid:[-4.8,15.8,0,6.4],chest:[1.8,22.4,0,6],neck:[4.8,29.6,0,4.6],
  thighN:[-5.4,7.6,4.4,6],kneeN:[1.4,6.4,5.8,3],hockN:[-3.6,2.4,6,1.5],heelN:[-1.6,1.4,6.1,1.1],toeN:[3.6,1,6.2,1],
  thighF:[-5.4,7.6,-4.4,5.8],kneeF:[1.4,6.4,-5.6,2.9],hockF:[-3.6,2.4,-5.8,1.5],heelF:[-1.6,1.4,-5.9,1.1],toeF:[3.6,1,-6,1],
  shoulderN:[2.6,19,3.1,4.2],elbowN:[3.4,11.8,3,2.2],wristN:[5.8,5.2,2.5,1.3],pawN:[6.8,1,2.5,1],
  shoulderF:[2.8,19,-3,4],elbowF:[4,11.8,-2.6,2.1],wristF:[6.8,5.2,-1.9,1.3],pawF:[8,1,-1.9,1],
  head:[7.4,37,0,1],look:[40,0,0],
  tail0:[-13.4,5,0,1.6],tail1:[-19,5.4,1,2.4],tail2:[-26.5,8,2.4,3.6],tail3:[-35,10.4,4,4.6],tail4:[-44,10,5.6,4.9],tail5:[-52,7.6,6.8,4.2],tail6:[-59,5,7.6,2.8],tail7:[-65.5,3.4,8,.4]}
const curl={...sit,
  turn:[8],hip:[-8,7,2,6.8],mid:[-.5,8.2,-4,7.2],chest:[8,7.4,-1.5,6.4],neck:[11.5,7,4,4.6],
  thighN:[-8.5,6.6,5,5.8],kneeN:[-1.5,4.8,7.6,3],hockN:[-6,2,8.2,1.5],heelN:[-3,1.5,8.6,1.1],toeN:[2.4,1.2,9,1],
  thighF:[-8,6.6,-4.5,5.6],kneeF:[-1,4.6,-6,3],hockF:[-6,2,-6,1.5],heelF:[-4,1.5,-6,1.1],toeF:[1,1.2,-6,1],
  shoulderN:[9.5,6.2,3,4.2],elbowN:[7.5,3,6,2.2],wristN:[11,1.6,9,1.3],pawN:[14.5,1.2,9.6,1],
  shoulderF:[9,7.6,-3,4],elbowF:[8,4,0,2.2],wristF:[10,2,5,1.3],pawF:[12,1.2,8,1],
  head:[10.8,7.6,7.6,1],look:[56,-15,-12],eyes:[0,0,0,0],ears:[0,0,.35],
  tail0:[-14,4.6,3,1.8],tail1:[-16.5,3.4,9.5,2.6],tail2:[-12,3.6,15.5,3.7],tail3:[-3.5,4,18.4,4.6],tail4:[5.6,4.2,18,4.7],tail5:[13.6,4,14.4,4],tail6:[18.6,3.6,8.6,2.7],tail7:[20.4,3,2,.5]}
// On the prowl: low, the tail straight behind.
const prowl={...stand,
  hip:[-11,16.6,0,5.8],mid:[-.5,13.6,0,5.4],chest:[10,11.8,0,5.9],neck:[16.4,14.8,0,4.5],
  thighN:[-11.5,13.8,2.9,4.8],kneeN:[-5,9,3.6,2.8],hockN:[-14,5.6,3.6,1.4],heelN:[-12.6,2,3.6,1],toeN:[-10,.9,3.6,.9],
  thighF:[-9.8,13.6,-2.9,4.4],kneeF:[-3,9,-3.4,2.7],hockF:[-10.6,5.6,-3.4,1.4],heelF:[-9,2,-3.4,1],toeF:[-6.4,.9,-3.4,.9],
  shoulderN:[9,10.8,3,4.1],elbowN:[4.6,6.6,3.6,2.1],wristN:[10,3.2,3.2,1.3],pawN:[13,1,3.2,.95],
  shoulderF:[11,10.8,-3,3.8],elbowF:[7,6.6,-3.4,2],wristF:[13,3.2,-3,1.3],pawF:[16,1,-3,.95],
  head:[22.4,19,0,1],look:[20,-3,0],ears:[0,0,.12],
  tail0:[-15.5,18,0,1.5],tail1:[-21,17.6,0,2.4],tail2:[-28.5,16.2,0,3.7],tail3:[-37,14.8,0,4.7],tail4:[-46,14,0,5],tail5:[-54.5,13.8,0,4.3],tail6:[-62,14.6,0,2.8],tail7:[-69,16.4,0,.4]}
const fly={...stand,
  hip:[-12,21.5,0,5.4],mid:[0,23.2,0,5.2],chest:[11,22.6,0,5.7],neck:[16.8,26.4,0,4.4],
  thighN:[-13,18.5,2.7,4.6],kneeN:[-16,12.8,3,2.6],hockN:[-22,9.6,3,1.3],heelN:[-25.4,6.6,3,1],toeN:[-27.2,5,3,.9],
  thighF:[-11.6,18.2,-2.7,4.3],kneeF:[-13.6,12.4,-2.9,2.5],hockF:[-19.4,8.8,-2.9,1.3],heelF:[-22.6,5.6,-2.9,1],toeF:[-24.4,4,-2.9,.9],
  shoulderN:[10.6,19.4,2.7,4],elbowN:[11.6,12.8,2.8,2.1],wristN:[16.6,10,2.8,1.25],pawN:[19,6.6,2.8,.95],
  shoulderF:[12,19.4,-2.7,3.7],elbowF:[13.4,12.8,-2.8,2],wristF:[18.6,10.6,-2.8,1.25],pawF:[21.2,7.4,-2.8,.95],
  head:[22.6,31,0,1],look:[20,-6,0],ears:[0,0,.25],
  tail1:[-21,25,0,2.4],tail2:[-28.5,27.4,0,3.7],tail3:[-37,29,0,4.7],tail4:[-46,28.6,0,5],tail5:[-54.5,27,0,4.3],tail6:[-62,25.6,0,2.8],tail7:[-69,25,0,.4]}
// The nose is deep in the grass, the tail up.
const dive={...stand,
  hip:[-8,23,0,5.7],mid:[1.6,19.2,0,5.4],chest:[10,13.4,0,5.8],neck:[14.6,10.8,0,4.4],
  thighN:[-9.4,19.4,2.8,4.8],kneeN:[-6.6,12.6,3.4,2.7],hockN:[-13,7.2,3.4,1.35],heelN:[-12,2.4,3.4,1],toeN:[-9.8,.9,3.4,.9],
  thighF:[-7.6,19,-2.8,4.4],kneeF:[-4.2,12.4,-3.2,2.6],hockF:[-9.6,7.2,-3.2,1.35],heelF:[-8.4,2.4,-3.2,1],toeF:[-6.2,.9,-3.2,.9],
  shoulderN:[9.6,12,3,4.1],elbowN:[7.6,6.8,3.5,2.1],wristN:[13,3.4,3.1,1.25],pawN:[16,1,3.1,.95],
  shoulderF:[11.4,12,-3,3.8],elbowF:[10,6.8,-3.3,2],wristF:[15.6,3.4,-3,1.25],pawF:[18.6,1,-3,.95],
  head:[18.8,9.6,0,1],look:[20,-46,0],ears:[0,0,.1],
  tail0:[-12.4,25.4,0,1.5],tail1:[-17,28.8,0,2.4],tail2:[-22.8,33.8,0,3.7],tail3:[-30,38.8,0,4.7],tail4:[-38.4,41.6,0,5],tail5:[-46.8,41.4,0,4.3],tail6:[-54,39.4,0,2.8],tail7:[-60.4,37.4,0,.4]}
// The long stretch: the breast down between the fore legs, the rump up.
const bow={...stand,
  hip:[-10.4,22.6,0,5.6],mid:[-1.4,16.8,0,5.3],chest:[8,11,0,5.8],neck:[14,14,0,4.4],
  thighN:[-11.3,19.6,2.7,4.8],kneeN:[-7.6,13.2,3.3,2.7],hockN:[-14.2,7.3,3.4,1.35],thighF:[-9.6,19.1,-2.7,4.4],kneeF:[-5.2,12.9,-3,2.6],hockF:[-10.6,7.3,-3.2,1.35],
  shoulderN:[8.6,9.6,2.9,4.1],elbowN:[14,4.4,3.3,2.1],wristN:[20.6,2.4,3.2,1.25],pawN:[25.2,1,3.2,.95],
  shoulderF:[10.4,9.6,-2.9,3.8],elbowF:[15.8,4.4,-3.2,2],wristF:[22.4,2.4,-3.1,1.25],pawF:[27,1,-3.1,.95],
  head:[19.6,20.2,0,1],look:[22,6,0],
  tail0:[-14.6,24.4,0,1.5],tail1:[-19.8,27,0,2.4],tail2:[-26.8,30.4,0,3.7],tail3:[-34.8,33.2,0,4.7],tail4:[-43.8,34.4,0,5],tail5:[-52.2,33.6,0,4.3],tail6:[-59.6,32,0,2.8],tail7:[-66.6,31,0,.4]}
// Sitting with a hind leg up at the neck.
const scratch={...sit,
  hip:[-8.2,8.6,-.8,7.3],mid:[-5,15.4,-1.4,6.4],chest:[1.4,21.4,-1.4,6],neck:[5,27,.6,4.6],
  thighN:[-2,11.6,5,5.6],kneeN:[3,16.4,8,2.7],hockN:[-.6,23.4,9.4,1.4],heelN:[1.6,27.8,9,1.05],toeN:[3.4,29.7,8.6,.95],
  head:[9,32,3,1],look:[40,-12,26],eyes:[.1,.3,0,0],ears:[-.5,0,.4]}
// Sitting with a fore paw at the mouth.
const wash={...sit,
  shoulderN:[3.6,19.6,3.2,4.2],elbowN:[9.4,15.2,4.2,2.2],wristN:[14.4,19.8,3.3,1.3],pawN:[17.2,23.6,2.4,1],
  neck:[5.2,28.4,0,4.6],head:[9.4,34,0,1],look:[34,-30,4],eyes:[.12,.12,0,0]}
export const poses={stand,sit,curl,prowl,fly,dive,bow,scratch,wash}
const joints=8,tailKeys=[...Array(joints).keys()].map(i=>'tail'+i)

// The coat: red over the back and the sides, white below and at the breast.
const coat=[[fur,[[0,180],[.2,170],[.34,140],[.46,122],[.58,112],[.7,104],[.8,92],[.9,84],[1,80]]]]
export function drawFox(b,p,sun,look){melting(b,p.turn[0],(as,b)=>paintFox(b,p,sun,look,as))}
function paintFox(b,p,sun,{shine=0,width=.34,prey,lift=0}={},as){
  const {paint,within}=b,view=facing(p.turn[0]),paintPart=painter(b,sun,width,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,step:.7,...how})
  const [across,toUs]=aspect(p.turn[0]),[beside,to]=aspect(as),near=beside>=0?'N':'F',far=near==='N'?'F':'N',seen=facing(as)
  const n=view(...p.chest),skin=pelt(view,[p.hip,p.mid,p.chest,p.neck],cream,coat),low=p.hip[1]<12
  {const x=['paw','toe'].flatMap(k=>[view(...p[k+'N'])[0],view(...p[k+'F'])[0]]),h=view(...p.hip)[0];under(b,Math.min(...x,h-5)-1.5,Math.max(...x,h+5)+1.5,2.4,(low?1.4:.4)+lift*.4,lift*.6)}
  // Thin legs: dark from the joint down to the point of the foot.
  const leg=(side,front,how)=>{
    const j=(front?['shoulder','elbow','wrist','paw']:['thigh','knee','hock','heel','toe']).map(name=>p[name+side]),s=j.map(q=>view(...q)),m=front?1:2,a=s[m],c=s[m+1],k=front?.35:.05
    const lifted=low&&p[(front?'paw':'toe')+side][1]>(front?5:3)
    const x=mix(a[0],c[0],k),y=mix(a[1],c[1],k),dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,end=s[s.length-1]
    part(chain(view,...j),{blend:front?2:2.4,rim:false,...how,dye(){
      const w=lifted?2.7:5,dark=(lift,colour)=>paint(blob([x-uy*w-ux*lift,y+ux*w-uy*lift,x-uy*1.2-ux*(lift+2),y+ux*1.2-uy*(lift+2),x+uy*1.4-ux*(lift-1.4),y-ux*1.4-uy*(lift-1.4),x+uy*w-ux*(lift+1),y-ux*w-uy*(lift+1),...lifted?[end[0]+ux*5+uy*w,end[1]+uy*5-ux*w,end[0]+ux*5-uy*w,end[1]+uy*5+ux*w]:[end[0]+7,end[1]+5,end[0]-7,end[1]+5]]),colour)
      dark(1.6,'#97331f');dark(0,sock)
    }})
  }
  const dim=ease((.62-Math.abs(across))/.34),root=(name,r)=>{const q=view(...p[name]);return [q[0],q[1],r]}
  const thigh=()=>{const a=view(...p['thigh'+near]),k=view(...p['knee'+near]),dx=a[0]-k[0],dy=a[1]-k[1],l=Math.hypot(dx,dy)||1,r=p.thighN[3];return [a[0]+dx/l*r,a[1]+dy/l*r,r*1.9]}
  const arm=()=>leg(near,true,{seed:5,fade:root('shoulder'+near,p.shoulderN[3]*2)})
  // The long tail: thin at its root, broad, and pointed again, with a white end.
  const line2=[];for(const key of tailKeys)line2.push(...view(...p[key]).slice(0,2))
  const c=curve(line2,false,4),count=c.length/2-1,radius=i=>{const q=Math.min(joints-1,i/4),a=Math.min(joints-2,Math.floor(q));return mix(p['tail'+a][3],p['tail'+(a+1)][3],q-a)}
  // nearer: only those pieces of it that lie before the body.
  const depths=tailKeys.map(key=>view(...p[key])[2]-view(...p.mid)[2]),before=i=>{const q=Math.min(joints-1.001,(i+.5)/4),a=Math.floor(q);return mix(depths[a],depths[a+1],q-a)>0}
  const drawTail=nearer=>{
    const limbs=[],fade=[c[0],c[1],6]
    for(let i=0;i<count;i++){
      if(nearer&&!before(i))continue
      limbs.push(c[2*i],c[2*i+1],radius(i),c[2*i+2],c[2*i+3],radius(i+1))
      if(nearer&&i&&!before(i-1))fade.push(c[2*i],c[2*i+1],radius(i)*1.5)
      if(nearer&&i<count-1&&!before(i+1))fade.push(c[2*i+2],c[2*i+3],radius(i+1)*1.5)
    }
    if(limbs.length)part(limbs,{blend:.8,seed:3,fade,dye(){
      const spot=(t,off)=>{const i=clamp(t)*count,a=Math.min(count-1,Math.floor(i)),f=i-a,dx=c[2*a+2]-c[2*a],dy=c[2*a+3]-c[2*a+1],l=Math.hypot(dx,dy)||1;return [c[2*a]+dx*f-dy/l*off,c[2*a+1]+dy*f+dx/l*off]}
      // Its end is lighter in two steps with a ragged edge.
      const tip=(from,colour,seed,round)=>{
        // Where the rings below take over, the ragged edge has become their round one.
        const r=radius(round*count)*1.12+.5,[x,y]=spot(round,0),[u,v]=spot(round-.05,0),deep=r*.05/(Math.hypot(x-u,y-v)||1)
        // No wider than the tail: folded, its other half lies close beside.
        const wide=t=>radius(t*count)+.9,edge=[];for(let k=-4;k<=4;k++){const o=k/4*wide(from);edge.push(...spot(mix(round-deep*Math.sqrt(Math.max(0,1-(o/r)**2)),from+(k%2?.055:-.012)+.018*Math.sin(k*2.3+seed),ragged),o))}
        const e=spot(1,0),f=spot(.97,0),ux=e[0]-f[0],uy=e[1]-f[1],l=Math.hypot(ux,uy)||1,side=[],other=[]
        for(const t of [.75,.8,.85,.9,.95,1])if(t>from+.08){side.push(...spot(t,wide(t)));other.unshift(...spot(t,-wide(t)))}
        paint(closed([...edge,...side,e[0]+ux/l*2,e[1]+uy/l*2,...other]),colour)
      }
      // Seen along its length the tail is a row of rings: what is nearer to us lies over the rest.
      const flat=(a,z)=>{const [x,y]=spot(a,0),[u,v]=spot(z,0),j=i=>p['tail'+Math.round(i*(joints-1))],m=j(a),n=j(z);return Math.hypot(u-x,v-y)/Math.hypot(n[0]-m[0],n[1]-m[1],n[2]-m[2])}
      const long=flat(.57,1),ragged=ease((long-.62)/.32),rings=(a,z,colour)=>{for(let i=0;i<=8;i++){const t=mix(a,z,i/8),[x,y]=spot(t,0),r=radius(t*count)*1.12+.5;paint(oval(x,y,r,r),colour)}}
      if(ragged>.08)for(const [a,z,o] of [[.2,.42,.6],[.32,.6,-1.6],[.36,.64,2.2]])paint(stroke([...spot(a,o),...spot((a+z)/2,o*1.25),...spot(z,o*.9)],.5*ragged,.05,.05),hair)
      // The red comes over the white end little by little when the tail turns away or is folded before its end.
      const [d3,d4,d6,d7]=[3,4,6,7].map(i=>view(...p['tail'+i])),away=clamp((d4[2]-d7[2]+4)/8)
      if(long>.62){
        tip(.62,glow,0,.745);tip(.7,cream,1,.835)
        const fold=clamp((15-Math.hypot(d3[0]-d6[0],d3[1]-d6[1]))/5)*away
        if(fold)rings(.1,mix(.1,.5,fold),fur)
      }else{
        // The rings begin where the ragged edge was, so that one becomes the other without a jump.
        const on=.125*clamp((long-.42)/.18)
        rings(.62+on,1,glow);rings(.71+on,1,cream)
        if(away)rings(.1,mix(.1,.58-on,away),fur)
      }
    }})
  }
  const tailNear=seen(...p.tail4)[2]>seen(...p.mid)[2]
  // The white breast: long hair that hangs from the neck in points.
  const bib=()=>{
    const [cf,cu,cs,cr]=p.chest,[nf,nu,ns]=p.neck,down=clamp((nu-cu)/6),q=(f,u,s,r)=>[f,u,s,r]
    part([...chain(view,q(nf+.6,nu-.4,ns,4.7),q(mix(nf,cf,.6)+3.4,mix(nu,cu,.6),mix(ns,cs,.6),4.6),q(cf+cr*.62,cu-1.4,cs,3.6)),...chain(view,q(cf+cr*.6,cu-1,cs,3.2),q(cf+cr*.95,cu-cr*.75-3.4*down,cs,.25)),
      ...[1,-1].flatMap(s=>chain(view,q(nf+.6,nu-2,ns+s*2.6,2.8),q(mix(nf,cf,.8)+2.6,cu-.6-1.6*down,cs+s*5.4,.25)))],{colour:cream,blend:1.6,seed:8,fade:[...view(...p.neck).slice(0,2),6,...view(cf,cu+2,cs).slice(0,2),5]})
  }
  const front=to>.7,other=()=>leg(far,true,{share:dim,seed:2,fade:root('shoulder'+far,front?8:6)})
  leg(far,false,{share:dim,seed:1});if(!front)other()
  if(to<-.8)arm()
  if(low?!tailKeys.every((_,i)=>depths[i]>0):!tailNear)drawTail()
  const headFirst=to<-.35&&seen(...p.head)[2]<seen(...p.chest)[2]-2,lead=()=>drawHead(b,p,view,part,shine,prey)
  if(headFirst)lead()
  if(to<-.2)bib()
  part(chain(view,p.hip,p.mid,p.chest,p.neck,...(headFirst?[]:[[p.head[0],p.head[1],p.head[2],3.6]])),{blend:3.2,colour:cream,dye(){
    skin(paint)
    if(Math.abs(beside)>.4)for(const [f,u,g,v] of [[-6,3.6,-1,3.9],[-3,1.6,2.4,1.8],[5,3,9,3.4]]){const s=beside>0?3.4:-3.4,[a,x]=[p.mid[0]+f,p.mid[1]+u],[d,y]=[p.mid[0]+g,p.mid[1]+v];paint(stroke([...view(a,x,s).slice(0,2),...view((a+d)/2,(x+y)/2+.5,s).slice(0,2),...view(d,y,s).slice(0,2)],.4,.05,.05),hair)}
  }})
  if(to>=-.2&&!front)bib()
  // A hind leg that is raised to the ear lies over the fore leg, seen from aside over the head too.
  const hind=()=>leg(near,false,{blend:2.6,seed:4,fade:thigh()}),toe=p['toe'+near],raised=low&&toe[1]>4,over=raised&&toe[1]>20&&Math.abs(beside)>.5,licks=front&&low&&p['paw'+near][1]>10
  if(!raised)hind()
  if(front)other()
  if(to>=-.8&&!licks)arm()
  if(front)bib()
  if(licks)arm()
  if(raised&&!over)hind()
  if(tailNear&&!low)drawTail()
  if(!headFirst)lead()
  if(over)hind()
  // Asleep it lays the tail over its nose. When it wakes the tail goes round to the back piece by piece.
  if(low)drawTail(true)
}

// How high the red of the head ends, in degrees, at so many degrees from the nose to the side.
const edge=[[0,-20],[20,-21],[38,-21],[56,-15],[74,-4],[92,8],[112,12],[132,4],[156,-12],[180,-20]]
const border=az=>{let i=1;while(i<edge.length-1&&edge[i][0]<az)i++;const [a,x]=edge[i-1],[c,y]=edge[i];return mix(x,y,clamp((az-a)/(c-a)))}
function drawHead(b,p,view,part,shine,prey){
  const {paint}=b,centre=view(p.head[0],p.head[1],p.head[2]),z=p.head[3]
  const {flat:q,limb,depth,round:ball}=skull(centre,p.look,z,6.5,.4),far=depth(0,0,1)<0?1:-1,rad=Math.PI/180
  // Ears like broad leaves: dark inside almost to the rim, with black points and a little light hair at the root.
  const ear=side=>{
    const turn=p.ears[side>0?0:1],flat=p.ears[2],base=[-1,3,side*3.3],mid=[-1.7-flat*3.4+turn*1.2,8.6-flat*2,side*(5+flat*2+turn*.5)],tip=[-3-flat*8.5+turn*2.4,17-flat*6.4,side*(7.6+flat*4.4+turn*.9)],r=3.45
    const a=q(...base),m=q(...mid),t=q(...tip),dx=t[0]-a[0],dy=t[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l
    // A spot of the ear: so far from the root to the point, so far aside.
    const at=(k,w)=>{const u=1-k,x=u*u*a[0]+2*u*k*(2*m[0]-(a[0]+t[0])/2)+k*k*t[0],y=u*u*a[1]+2*u*k*(2*m[1]-(a[1]+t[1])/2)+k*k*t[1];return [x+nx*w*z,y+ny*w*z]}
    part(limb([...base,2.7],[...mid,r],[...mid,r],[...tip,.2]),{blend:.8,seed:6+side,fade:[...centre.slice(0,2),7],dye(){
      paint(closed([...at(.82,-6),...at(.77,-1.4),...at(.85,-.5),...at(.76,.3),...at(.83,1.2),...at(.79,6),...at(1.3,6),...at(1.3,-6)]),sock)
      paint(closed([...at(.93,-5),...at(.89,0),...at(.93,5),...at(1.3,5),...at(1.3,-5)]),tipInk)
    }})
    const open=depth(1,.12,side*.42+turn*.5)
    if(open<.06)return
    // Seen from aside the opening is narrow and lies at the front edge.
    const o=q(1,.12,side*.42+turn*.5),n=Math.hypot(1,.12,side*.42+turn*.5),lean=((o[0]-centre[0])*nx+(o[1]-centre[1])*ny)/z/n,half=(r-.8)*Math.min(1,open*1.5),shift=clamp(lean*r*.6,half-r+.7,r-.7-half)
    const w=(k,s)=>at(k,s*half+shift*Math.min(1,(1-k)*1.7))
    paint(closed(curve([...w(.12,-.8),...w(.3,-.98),...w(.46,-.98),...w(.66,-.66),...w(.84,-.26),...w(.95,0),...w(.84,.26),...w(.66,.66),...w(.46,.98),...w(.3,.98),...w(.12,.8)],true)),inner,'#a80000')
    paint(closed([...w(.74,-.44),...w(.84,-.25),...w(.95,0),...w(.84,.25),...w(.74,.44),...w(.8,.1)]),tipInk,'#a80000')
    paint(closed([...w(.06,-.9),...w(.26,-.99),...w(.33,-.86),...w(.3,-.55),...w(.38,-.42),...w(.33,-.2),...w(.47,.06),...w(.33,.3),...w(.4,.5),...w(.29,.66),...w(.34,.9),...w(.24,.99),...w(.06,.9)]),cream,'#d80000')
  }
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,side,r])=>[f,u,side*s,r]))
  ear(far);ear(-far)
  // A flat broad skull, a short snout that turns up, and one big tuft that sweeps back from each cheek.
  const mass=limb([-.6,.5,1.7,4.7],[-.6,.5,-1.7,4.7],[2.2,-.9,0,4],[7.2,-1.6,0,2],[7.2,-1.6,0,2],[13.5,.1,0,.05],
    ...both([.6,-1.3,2.8,3.3],[-1.9,-.5,6,2.7],[-1.9,-.5,6,2.7],[-6.6,2.9,12.6,.15],[-2,-.9,6,2.6],[-6.2,.3,12.2,.15],[-1.6,-1.6,5.4,2.5],[-4.9,-2.6,10.4,.15]))
  const patch=side=>depth(Math.cos(34*rad),0,side*Math.sin(34*rad))>.04
  // A spot on the round skull. Behind its edge it folds back and stays hidden there.
  const skin=(az,el)=>q(6.4*Math.cos(el*rad)*Math.cos(az*rad),6.4*Math.sin(el*rad)+.4,6.4*Math.cos(el*rad)*Math.sin(az*rad))
  // The dark patch round the eye: an almond that rises outwards. So far along it and so far up.
  const spot=(side,x,y)=>skin(side*(36+x*25-y*2),2+x*14+y*15.5),low=x=>-Math.pow(Math.max(0,1-x*x),.62)*.92,high=x=>Math.pow(Math.max(0,1-x*x),.62)*(1+.12*x)
  // The open mouth lies under the snout: a dark gap and the thin lower jaw.
  const jaw=p.mouth[0],facing=depth(1,0,0)
  if(jaw>.04&&facing>-.75){
    const chin=[10.6-jaw*1.6,-2.4-jaw*4.6,0]
    paint(blob([...q(3,-2,1.2),...q(9.8,-1.4,.8),...q(chin[0]-.4,chin[1]+.4,.5),...q(chin[0]-.4,chin[1]+.4,-.5),...q(9.8,-1.4,-.8),...q(3,-3.6,-1.2)]),inner,'#4a0000')
    part(limb([2.6,-3.2-jaw*.6,0,1.9],[...chin,.5]),{colour:cream,blend:.8,seed:5,fade:[...q(2,-3,0),3]})
  }
  // What it caught hangs in the mouth, or flies over it.
  const mouse=()=>{
    const [x,y]=q(10.2,-3.5,0),o=[x,y-prey.up],c=Math.cos(prey.spin),s=Math.sin(prey.spin),at=(u,v)=>[o[0]+u*c-v*s,o[1]+u*s+v*c]
    paint(stroke([...at(1.6,.2),...at(3.4,1),...at(4.8,.3),...at(6.2,1.2)],.42,.9,.2),ink,line)
    const shape=grow=>blob([...at(-2.6-grow,.3),...at(-1.4,-.9-grow),...at(.6,-1.3-grow),...at(1.9+grow,-.2),...at(.8,1.1+grow),...at(-1.2,.9+grow)])
    paint(shape(.32),ink,line);paint(shape(0),'#8a7468',lit)
  }
  if(prey&&facing<=0)mouse()
  part(mass,{colour:cream,blend:1.6,seed:9,fade:[1,-1].flatMap(s=>[...q(-.8,4.8,s*3.4),4.4]),dye(){
    const ahead=depth(1,0,0)
    // The red: from the nose over the eyes, the ears and the back of the head, above one line round it.
    const bridge=[1,-1].map(s=>[q(13.5,-.2,s*.3),q(9.6,-1,s*1.4),q(6.4,-1.6,s*2.7),q(4,2,s*2.8)])
    paint(blob([...bridge[0],...bridge[1].reverse()].flat()),fur)
    if(ahead<-.1)paint(oval(centre[0],centre[1],6.3*z,6.1*z),cream)
    const line=[],n=48,angle=v=>Math.atan2(v[1]-centre[1],v[0]-centre[0])
    for(let i=0;i<n;i++){const az=i*7.5-180,el=border(Math.abs(az)),a=az*rad,e=el*rad;line.push(depth(Math.cos(e)*Math.cos(a),Math.sin(e),Math.cos(e)*Math.sin(a))>.02?ball(az,el):null)}
    const first=line.findIndex((v,i)=>v&&!line[(i+n-1)%n])
    if(first>=0){
      const seen=[];for(let i=0;i<n&&line[(first+i)%n];i++)seen.push(...line[(first+i)%n])
      // From its end back to its beginning it goes over the top of the head.
      const from=angle(seen.slice(-2)),turn=((angle(seen)-from)/Math.PI/2%1+1)%1*Math.PI*2,way=Math.sin(from+turn/2)<0?turn:turn-Math.PI*2,over=[]
      for(let i=0;i<=10;i++)over.push(centre[0]+Math.cos(from+way*i/10)*10.5*z,centre[1]+Math.sin(from+way*i/10)*10.5*z)
      paint(closed([...curve(seen,false,3),...over]),fur)
    }
    // The tufts of the cheeks stay light, with a ragged root.
    for(const s of [1,-1])if(depth(-5,1,s*11)>-.55&&(ahead>-.1||depth(-5,1,s*11)<.6))paint(closed([...q(.4,-4.6,s*4.6),...q(1.4,-2,s*5.8),...q(.2,-.9,s*6.2),...q(1.7,.5,s*5.3),...q(-.6,.6,s*6.5),...q(.5,2.2,s*5.7),...q(-1.8,2,s*7.2),...q(-1.3,3.6,s*6.7),...q(-3.4,3.7,s*8.6),...q(-8,5,s*14),...q(-7,-5,s*13)]),cream)
    for(const side of [far,-far])if(patch(side)){
      const up=[],down=[];for(const x of [-1,-.8,-.5,-.15,.2,.55,.85,1]){up.push(...spot(side,x,high(x)));down.unshift(...spot(side,x,low(x)))}
      paint(closed([...curve(up),...curve(down)]),inner)
      // A light stroke for a brow.
      paint(stroke([...skin(side*11,13),...skin(side*18,22),...skin(side*30,33)],.95*z,.5,.02),cream)
    }
    // The end of the snout is dark, as if dipped.
    if(ahead>-.5)for(let i=0;i<=6;i++){const k=i/6,[x,y]=q(mix(13.4,11,k),mix(.1,-.3,k),0),r=mix(.3,1.25-.2*clamp(ahead),k)*z;paint(oval(x,y,r,r),tipInk)}
  }})
  for(const side of [far,-far]){
    const wide=clamp(p.eyes[side>0?0:1])
    if(!patch(side)||depth(Math.cos(30*rad),0,side*Math.sin(30*rad))<.17)continue
    // A plain oval that shines, without a pupil. It moves a little in its patch when the fox looks about.
    const cx=-.2+p.eyes[2]*side*.12,cy=-.08+p.eyes[3]*.12
    if(wide>.16){
      const ring=[];for(let i=0;i<14;i++){const a=i*Math.PI/7,x=Math.cos(a),y=Math.sin(a);ring.push(...spot(side,cx+x*.36+y*.07,cy+y*.62*wide-x*.12))}
      paint(blob(ring),iris,`rgb(${Math.round(mix(235,60,shine))},${Math.round(shine*245)},0)`)
    }else{const lid=[];for(const x of [-.55,-.3,0,.3,.55])lid.push(...spot(side,cx+x,cy-.3+.5*x*x-x*.3));paint(stroke(lid,.5*z,.3,.3),'#b2492b',lit)}
  }
  if(prey&&facing>0)mouse()
}

const size=1.5,rest=stand.turn[0]
// speed: centimetres in a second, cycle: centimetres of a round of the steps. No walk is as fast as the one before.
const stroll={speed:44,cycle:33,lift:3},trot={gait:gaits.trot,speed:104,cycle:55,lift:4},run={gait:gaits.bound,speed:196,cycle:80,lift:5.5}
const trail={speed:31,cycle:27,lift:2.4,nose:true},creep={speed:21,cycle:20,lift:2.4}
const paced=(pace,dice)=>{const k=.86+.28*dice();return {...pace,speed:pace.speed*k,cycle:pace.cycle*Math.sqrt(k)}}

// IN THE TWILIGHT it stands far away on the track. It comes and goes behind the end of the platform, or along the
// rails and far away over the meadow.
const stage=place(352,441,ground,size),point=[stage.x,stage.y],near=[point,[446,437]],track=[point,[337.5,421],[446,421.6]]
const quick=[{gait:gaits.bound,speed:290,cycle:92,lift:6},{gait:gaits.trot,speed:138,cycle:62,lift:4}]
// A road whose depth is measured as it is: the picture shows it much shorter there than a drawing does.
function road(points,bends){
  const line=way(points,ground,size,bends),n=160,sum=[0],spot=i=>{const o=line.at(line.length*i/n),[x,,z]=onLevel(o.x,o.y,ground);return {...o,deep:Math.hypot(x,z)}}
  for(let i=1,a=spot(0);i<=n;i++){
    const b=spot(i),k=Math.sin((a.turn+b.turn)*Math.PI/360)**4,flat=line.length/n
    sum.push(sum[i-1]+mix(flat,Math.max(flat,Math.abs(b.deep-a.deep)*100/size),k));a=b
  }
  return {first:line.first,last:line.last,length:sum[n],at(done){
    let i=1;while(i<n&&sum[i]<done)i++
    return line.at(line.length*(i-1+clamp((done-sum[i-1])/(sum[i]-sum[i-1])))/n)
  }}
}
const back=list=>[...list].reverse()
const distant={near:[road(back(near)),road(near)],track:[road(back(track),back(track)),road(track,track)]}
// The end of the platform and the bush over it hide what goes behind them, the old signal what is far away.
const end=[[409.5,470],[409,447],[406.5,437],[411,430],[419,421],[417.5,415],[420.5,409],[419,402],[424,392],[500,380],[500,470]],post=[[397,380],[395.2,404],[397.2,413],[397.3,428],[399.5,428],[399.6,413],[400.6,404],[399.6,380]]
function behind(b,x,y,scale){
  const path=new Path2D()
  for(const shape of y<427?[end,post]:[end]){
    shape.forEach(([px,py],i)=>path[i?'lineTo':'moveTo']((px-x)/scale,(py-y)/scale))
    path.closePath()
  }
  for(const c of [b.g,b.m]){c.globalCompositeOperation='destination-out';c.fill(path);c.globalCompositeOperation='source-over'}
}

// BY NIGHT it comes to the meadow and the old track at the left, from beyond the edge of the picture.
const spots=[[262,521],[214,604],[104,582],[300,630],[284,484],[242,560]].map(([x,y])=>place(x,y,ground,size))
const edges=[[-112,528],[-124,566],[-138,632]].map(([x,y])=>({...place(x,y,ground,size),hides:true}))
const night=hour=>hour>19.4||hour<4.3
// Is it still night then, so many seconds from now? A day may last only minutes.
const dark=(m,seconds)=>night(m.clock(m.now+seconds))
const roads=new Map()
function path(a,b){
  const key=[a.x,a.y,b.x,b.y].join()
  if(roads.size>90)roads.clear()
  if(!roads.has(key))roads.set(key,way([[a.x,a.y],[b.x,b.y]],ground,size))
  return roads.get(key)
}
// With few animals it comes in the place of those who sleep by night.
const comes=(settings,time)=>['fox','rabbit','squirrel'].some(who=>welcome(settings,who,time))
// It lands in the meadow or between the rails of the old track, not on them.
const inside=(x,y)=>x>70&&x<301&&y>497&&y<633&&Math.hypot((x-172)/118,(y-716)/60)>1.2&&Math.abs(x-245+(y-465)*.9)>34&&Math.abs(x-175+(y-470)*1.67)>34
// Another place of the meadow, by lot, at least "from" and at most "to" centimetres of the way off.
function other(dice,m,from,to){
  const list=[]
  for(let n=0;n<7;n++){const x=78+222*dice(),y=498+134*dice();if(inside(x,y))list.push(place(x,y,ground,size))}
  const good=[...list,...spots].filter(one=>{if(one===m.at)return false;const l=path(m.at,one).length;return l>from&&l<to})
  return good[Math.floor(dice()*Math.min(3,good.length))]
}
function walkTo(add,m,to,pace){
  if(m.at===to)return
  const line=path(m.at,to)
  if(m.at.hides)m.turn=axis(line.first)
  go(add,m,line,pace,to)
}
const tools=(add,dice,m)=>({some:(a,b)=>a+(b-a)*dice(),next:(pose,move,stay,act)=>add(pose,move,stay,act,here(m))})
// To another place: slowly when it is near. Sometimes it stops on the way and goes on.
function stray(add,dice,m){
  const {some,next}=tools(add,dice,m),to=other(dice,m,70,700)
  if(!to)return
  const line=path(m.at,to),pace=paced(line.length>250?dice()<.8?trot:run:dice()<.62?stroll:trot,dice)
  if(line.length>170&&dice()<.34){
    const {x,y}=line.at(line.length*some(.35,.65))
    if(inside(x,y)){walkTo(add,m,place(x,y,ground,size),pace);next('stand',.3,some(.9,2.6),choose(dice,[[5,'look'],[3,'sniff'],[2,'listen']]))}
  }
  walkTo(add,m,to,pace)
}
// The side to which it turns for a rest: we see its face.
const side=(dice,turn,list=[22.5,45,67.5,112.5,135,157.5])=>choose(dice,list.map(to=>[1/(1+(ways(turn,to)/40)**2),to]))
// It sits a while, scratches or washes a paw between two looks, and gets up.
function sits(add,dice,m,{some,next},most=2){
  next('sit',some(.9,1.2),some(4,12),'watch')
  for(let n=0;n<most&&dice()<.44;n++){
    if(did(m,choose(dice,[[5,'scratch'],[5,'wash']],m.own))==='scratch')next('scratch',.6,some(1.5,3.2),'scratch')
    else next('wash',.8,some(3.4,7.5),'wash')
    next('sit',.6,some(1.6,5.5),'watch')
  }
}
const did=(m,what)=>{m.own=[what,...m.own||[]].slice(0,2);return what}
// What it does by night: a share, how, and the seconds it may take. Each one ends on its feet.
const habits={
  watch:[21,(add,dice,m,use)=>{face(add,m,side(dice,m.turn));sits(add,dice,m,use);use.next('stand',.9,use.some(.4,1.6),'look')},60],
  hunt:[17,hunt,60],
  trail:[12,(add,dice,m,use)=>{
    // With the nose low along a trail. Now and then there is somebody at its end.
    const to=other(dice,m,60,210);if(!to)return use.next('stand',.3,use.some(2,4),'sniff')
    walkTo(add,m,to,paced(trail,dice));dice()<.4?hunt(add,dice,m,use):use.next('stand',.3,use.some(1,2.6),dice()<.5?'sniff':'look')
  },70],
  sniff:[12,(add,dice,m,{some,next})=>next('stand',.3,some(2.2,5),'sniff')],
  look:[10,(add,dice,m,{some,next})=>{if(dice()<.5)face(add,m,side(dice,m.turn));next('stand',.3,some(1.6,5),'look')}],
  sleep:[6,(add,dice,m,use)=>{
    const {some,next}=use
    face(add,m,side(dice,m.turn));sits(add,dice,m,use,1);next('curl',1.7,some(16,38),'sleep');next('sit',1.6,some(1.6,4),'watch');next('stand',.9,.6,'look')
    if(dice()<.75)stretches(add,dice,m,use)
  },100],
  stretch:[4,stretches],
  shake:[4,(add,dice,m,{some,next})=>{next('stand',.2,some(1.2,1.6),'shake');next('stand',.1,some(.6,1.6),'look')}],
  call:[3,(add,dice,m,{some,next})=>{face(add,m,side(dice,m.turn,[0,22.5,157.5,180]));next('stand',.2,1.3+.68*Math.floor(some(2,4)),'call');next('stand',.1,some(1.6,3.4),'listen')}]
}
function stretches(add,dice,m,{some,next}){next('bow',1,some(2.3,3),'stretch');next('stand',.9,some(.5,1.4),'look')}
// Seconds until it must go home: nothing is begun that would not end before.
const room=m=>m.end-close.time-m.now
function plan(add,dice,hour,m,settings){
  const use=tools(add,dice,m),{some,next}=use,one=list=>list[Math.floor(dice()*list.length)]
  if(!m.at){m.at=edges[0];m.turn=180;m.pause=Math.floor(dice()*8)}
  if(m.at.hides){
    const when=visit(m.now,m.clock,settings)
    if(when&&m.seen!==when[0]&&m.now>=when[0]&&m.now<when[0]+4){m.seen=when[0];far(add,dice,m,when[0]+70);return}
    if(when&&m.seen!==when[0]&&m.now<when[1]&&m.now>when[0]-14||!night(hour)||!dark(m,-14)||!dark(m,22)||!comes(settings,m.now)||m.pause>0||room(m)<60){m.pause=(m.pause||0)-1;next('stand',0,1.5,'away');return}
    // It comes in, stops and looks round.
    m.left=4+Math.floor(dice()*7);m.at=one(edges);m.past=['look']
    walkTo(add,m,one(spots.slice(1)),paced(dice()<.7?run:trot,dice))
    next('stand',.3,some(.8,2.2),dice()<.75?'look':'listen')
    return
  }
  if(!dark(m,16)||m.left<=0||!comes(settings,m.now)||room(m)<32){walkTo(add,m,one(edges),paced(dice()<.55?run:trot,dice));m.pause=3+Math.floor(dice()*15);return}
  m.left--
  const what=choose(dice,Object.entries(habits).map(([key,[share,,needs=32]])=>[key==='sleep'&&!dark(m,66)||room(m)<needs?0:share,key]),m.past)
  m.past=[what,...m.past].slice(0,3)
  habits[what][1](add,dice,m,use)
  if(dice()<.7)stray(add,dice,m)
}
// A mouse in the grass: it hears it, creeps nearer, leaps high and comes down with the nose first. It does
// not always get it, and tries again a little farther on.
function hunt(add,dice,m,use){
  const {some,next}=use,reach=(turn,far)=>{const [x,y]=toward(turn),k=m.at.scale*far;return place(m.at.x+x*k,m.at.y+y*k,ground,size)}
  for(let n=0;n<3;n++){
    const low=n?some(9,16):some(16,44),long=some(64,92)
    const turn=[0,180,22.5,157.5,-22.5,-157.5].map(a=>[Math.abs(ways(m.turn,a))+dice()*70,a]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]).find(a=>{const to=reach(a,low+long);return inside(to.x,to.y)})
    if(turn===undefined){next('stand',.3,some(1.4,2.6),n?'look':'sniff');return}
    face(add,m,turn)
    const near=reach(turn,low),to=reach(turn,low+long),slow=paced(creep,dice)
    next('stand',.3,some(1.3,2.6),'listen');next('prowl',.7,some(.2,.9),'lurk')
    add('prowl',0,lasting(path(m.at,near).length,slow.speed),'walk',{road:path(m.at,near),pace:slow,at:near,turn,low:true});m.at=near
    next('prowl',.2,some(1.2,2.4),'aim')
    add('dive',0,1.1+long*.002,'leap',{road:path(m.at,to),at:to,turn,high:18+long*.24});m.at=to;m.turn=turn
    next('dive',0,some(1.3,2.8),'dig')
    if(dice()<.55){
      // It has it: up it goes, and down.
      if(dice()<.7)next('stand',.7,1.5+1.15*Math.floor(some(1,3)),'toss');next('stand',.5,some(2.4,4),'eat');break
    }
    next('stand',.7,some(.6,1.2),'look')
    if(dice()<.45)break
  }
}
// The visit in the twilight, over before "until".
function far(add,dice,m,until){
  const {some,next}=tools(add,dice,m),from=dice()<.4?'track':'near',to=dice()<.7?'near':'track',home=m.at
  const pace=name=>paced(quick[name==='track'?0:1],dice),out=distant[to][1],off=pace(to),last=until-lasting(out.length,off.speed)-3.5
  const inn=distant[from][0],on=pace(from);m.turn=axis(inn.first);go(add,m,inn,on,stage);face(add,m,rest)
  next('stand',.4,some(1.4,3),dice()<.5?'look':'sniff')
  let past=[]
  for(let n=2+Math.floor(dice()*3);n>0;n--){
    const what=choose(dice,[[5,'sit'],[4,'watch'],[3,'sniff'],[2,'call'],[1,'shake'],[1,'stretch']],past),left=last-m.now
    past=[what,...past]
    if(left<(what==='sit'?17:7))continue
    if(what==='sit'){next('sit',1,some(5,Math.min(13,left-4)),'watch');if(dice()<.4&&last-m.now>10)next('scratch',.6,some(1.5,2.6),'scratch'),next('sit',.6,some(1.4,3),'watch');next('stand',.9,some(.6,2),'look')}
    else if(what==='stretch')next('bow',1,2.4,'stretch'),next('stand',.9,.6,'look')
    else next('stand',.4,what==='watch'?some(3,6.4):what==='sniff'?some(2,3.6):what==='call'?2.66:1.3,what)
  }
  next('stand',.4,.6,'look');go(add,m,out,off,stage);m.at=home;m.pause=4+Math.floor(dice()*10)
}
const late={head:.05,neck:.07,look:0,ears:0,eyes:0,tail0:.1,tail1:.12,tail2:.15,tail3:.18,tail4:.2,tail5:.22,tail6:.25,tail7:.28,hip:.12,turn:.05,
  // In a change of the pose one paw follows the other.
  shoulderF:.16,elbowF:.2,wristF:.24,pawF:.26}
const feet=['pawN','pawF','wristN','wristF','toeN','toeF','heelN','heelF','hockN','hockF']
// It is away at the end of every span.
const close={time:19,whole:['walk','turn','leap'],plan(add,dice,last,m){
  m.at=last.data.at;m.turn=axis(last.data.turn)
  if(!m.at.hides&&last.act!=='away'){
    if(last.pose==='curl')add('sit',1.2,.3,'watch',here(m))
    // Whatever it did, it gets up before it goes.
    if(last.pose!=='stand'||last.act==='leap')add('stand',last.pose==='stand'?0:.8,.3,'look',here(m))
    // From the far track it goes home behind the platform.
    if(m.at===stage)go(add,m,distant.near[1],quick[1],stage);else walkTo(add,m,edges[0],run)
  }
  m.at=edges[0];add('stand',0,1,'away',here(m))
}}
// From the ring round the sleeper to a tail behind, or back: bone after bone swings round the outside, not through the body.
function unwind(p,a,b,t){
  let [f,,s]=p.tail0
  for(let i=1;i<joints;i++){
    const key='tail'+i,[from,to]=[a,b].map(pose=>{const q=pose[key],o=pose['tail'+(i-1)],x=q[0]-o[0],z=q[2]-o[2];return [Math.hypot(x,z),Math.atan2(z,x)]}),k=ease((t-late[key])/.7),l=mix(from[0],to[0],k),angle=mix(from[1],to[1],k)
    p[key][0]=f+=l*Math.cos(angle);p[key][2]=s+=l*Math.sin(angle)
  }
}
// Turns the body round its middle: the nose goes up. tilt(i): degrees, for the joints of the tail a little later.
function pitch(p,tilt){
  const [f,u]=p.mid
  for(const key in p){
    const j=p[key];if(j.length!==4||key==='eyes')continue
    const a=tilt(key.startsWith('tail')?+key[4]:0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=j[0]-f,y=j[1]-u;j[0]=f+x*c-y*s;j[1]=u+x*s+y*c
  }
  p.look[1]+=tilt(0)*.7
}
// The leap: how far it is after t seconds, 0..1. The fore paws touch the ground before all of the way is done.
const early=.92,settling=.52
function flown(t,length){
  const down=length-settling,e=.24*down,full=down-e/2,v=early/full,x=clamp(t,0,down),k=clamp((t-down)*v/(1-early)/2)
  return t<down?(x<e?x*x/2/e:x-e/2)*v:early+(1-early)*(1-(1-k)**2)
}
function leap(p,{road,high,at,turn},t,length,out){
  const down=length-settling,part=clamp(flown(t,length)/early),spot=road.at(road.length*flown(t,length))
  travel(p,poses.prowl,poses.fly,clamp(t/.22),{},[]);if(part>.58)travel(p,poses.fly,poses.dive,clamp((part-.58)/.42),{},[])
  // Off with the nose up, down with the nose first; then the hind legs come down too.
  const tilt=s=>mix(24,-36,ease((clamp(flown(s,length)/early)-.12)/.74))*ease(s/.16)*(1-ease((s-down)/(settling-.17)))
  pitch(p,i=>tilt(t-i*.022))
  let lowest=9
  for(const key of ['pawN','pawF','toeN','toeF','heelN','heelF'])lowest=Math.min(lowest,p[key][1])
  const up=4*part*(1-part)*high+Math.max(0,.95-lowest),stretch=Math.min(up,7),lift=up-stretch
  for(const key in p){const j=p[key];if(j.length===4&&key!=='eyes')j[1]+=stretch}
  // The hind paws push off from where they stood, the fore paws stay where they come down.
  const gone=(a,b)=>Math.hypot(b.x-a.x,(b.y-a.y)/toward(90)[1])/spot.scale,off=1-ease((t-.08)/.13),on=ease((t-down+.12)/.12),legs=[['thigh','knee','hock','heel','toe'],['shoulder','elbow','wrist','paw']]
  for(const front of [false,true])for(const s of 'NF'){
    const w=front?on:off,paw=(front?'paw':'toe')+s;if(w<=0)continue
    const base=(front?poses.dive:poses.prowl)[paw],home=legs[+front].map(name=>[...p[name+s]]),j=p[paw],x=front?base[0]+gone(spot,at):base[0]-gone(road.at(0),spot)
    // Where the leg cannot reach, the paw leaves the ground.
    const to=[mix(j[0],x,w),mix(j[1],base[1]-lift,w),j[2]],o=home[0],long=home.reduce((sum,b,i)=>i?sum+Math.hypot(b[0]-home[i-1][0],b[1]-home[i-1][1],b[2]-home[i-1][2]):0,0)*.9,d=Math.hypot(to[0]-o[0],to[1]-o[1],to[2]-o[2])
    plant(p,s,front,d>long?to.map((v,i)=>o[i]+(v-o[i])*long/d):to,home)
  }
  carry(p,out,{act:'look',data:{at:spot,turn},length},t,rest,3)
  out.lift=lift*spot.scale
}
// What the body does over the steps.
function posture(p,{phase,going,gait,t,all},nose){
  const a=phase*Math.PI*2,add=(key,f,u)=>{p[key][0]+=f*going;p[key][1]+=u*going},tail=(f,u)=>{for(let i=0;i<joints;i++)add('tail'+i,f*(1-i/9),u*(1-i/9))}
  if(gait===gaits.bound){
    // The back stretches after the push of the hind legs and bends when they come forward; the ends rise in turn.
    const long=Math.cos(a-4.02),chest=Math.cos(a-2.83),hip=Math.cos(a-5.53)
    add('hip',-2.1*long,1.6*hip-2.2+.8*long);add('mid',0,-1.5*long-1.6);add('chest',1.3*long,1.5*chest-2.2+.8*long);add('neck',.8+1.3*long,chest-2.4+.6*long);add('head',3+1.1*long,.6*chest-4.6+.5*long)
    tail(-2.1*long,1.6*hip-2.2+.8*long);p.ears[2]+=.5*going
    for(let i=1;i<joints;i++)add('tail'+i,0,Math.sin(a-i*.72)*i*.9)
  }else if(gait===gaits.trot){
    const up=1.1*Math.cos(2*a-6.66)-1.2
    for(const key of ['hip','mid','chest'])add(key,0,up)
    add('neck',.6,up*.9-.6);add('head',1.4,up*.5-2);tail(0,up)
  }else{
    const beat=Math.sin(2*a)*.35
    add('hip',0,beat-.7);add('mid',0,beat*.3-.7);add('chest',0,-beat-.7);add('neck',0,-beat*.6-.6);add('head',Math.sin(2*a+.8)*.3,-beat*.5-.5);tail(0,beat-.7)
  }
  if(gait!==gaits.bound)for(let i=2;i<joints;i++){p['tail'+i][2]+=Math.sin(a-i*.6)*(i-1)*.7*going;p['tail'+i][1]+=Math.sin(2*a-i*.7)*(i-1)*.26*going}
  if(nose){
    const on=ease(t/.9)*ease((all-t)/.8),n=Math.sin(t*9)*.7
    p.chest[1]-=2*on;p.neck[0]+=2*on;p.neck[1]-=11.6*on;p.head[0]+=5*on;p.head[1]-=(21.5+n*.4)*on;p.look[1]-=(33-n*2)*on;p.look[0]+=(Math.sin(t*1.9)*13+Math.sin(t*3.1)*5)*on
  }
}
const tailAt=(road,done,i,speed)=>course(road,Math.max(0,done-i*7),speed)
export function fox(){
  const at=life(307,plan,{span:round*2,close}),p={},prey={up:0,spin:0},out={pose:p,x:0,y:0,level:ground,scale:1,grass:0,deep:0,lift:0,rate:12,far:0,shine:0,width:.34,prey:null}
  return {name:'fox',from:1,box:[-76,-79,76,20],size:2.02,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step
      if(act==='away')return null
      const was=before.act==='away'?step.pose:before.pose
      travel(p,poses[was],poses[step.pose],move?clamp(t/move):1,late,feet)
      if(t<move&&(was==='curl')!==(step.pose==='curl'))unwind(p,poses[was],poses[step.pose],t/move)
      const u=t-move,stay=length-move,on=ease(clamp(Math.min(u/.5,(stay-u)/.5))),add=(key,i,v)=>{p[key][i]+=v},moves=act==='walk'||act==='turn'||act==='leap'
      const asleep=act==='sleep'?ease((t-move*.6)/3):before.act==='sleep'?1-ease(t/1.2):0,breath=Math.sin(time*2.1)
      add('mid',3,breath*mix(.14,.4,asleep));add('chest',3,breath*mix(.1,.2,asleep));add('head',1,breath*.12)
      // Eyes and ears.
      let wide=1
      const blink=sometimes(time,4.7,.32,313,.85),slow=sometimes(time,13,1.8,314,.6)
      if(blink>=0)wide=1-hold(blink,0,.1,.16,.32)
      if(slow>=0&&act==='watch')wide=Math.min(wide,1-.85*hold(slow,0,.5,1,1.7))
      if(act==='sleep')wide=0
      p.eyes[0]=Math.min(p.eyes[0],1)*wide;p.eyes[1]=Math.min(p.eyes[1],1)*wide
      for(const i of [0,1]){const e=sometimes(time+i*1.9,4.6,.8,321+i,.8);if(e>=0)add('ears',i,(i?-1:1)*hold(e,0,.12,.5,.8)*(1-asleep*.6))}
      out.prey=null
      if(act==='look'||act==='watch'){
        const a=act==='watch'?.8:1,sky=act==='watch'?sometimes(u,12,3.6,Math.floor(step.start),.5):-1
        add('look',0,(glance(time,4.2,331,0,.4)*36*a+(act==='watch'?14:6))*on);add('look',1,glance(time,4.2,331,1,.4)*8*on);add('look',2,glance(time,4.2,331,2,.4)*7*on);p.eyes[2]=glance(time+.15,4.2,331,0,.2)*.5*on
        // Something flies over it.
        if(sky>=0){const h=hold(sky,0,.6,2.9,3.6)*on;add('look',1,h*17);add('head',1,h*.6)}
      }
      if(act==='sniff'){
        const n=Math.floor(time*12)%3
        add('head',1,-22*on);add('head',0,5*on);add('neck',1,-12*on);add('neck',0,2.4*on);add('chest',1,-2*on);add('look',1,(-34+n*1.8)*on);add('look',0,Math.sin(u*1.9)*15*on)
      }
      if(act==='listen'){
        // The head leans to one side, then to the other: there it is.
        const a=hold(u,.1,.35,.8,1.05)-hold(u,.95,1.2,stay-.3,stay-.05);add('look',2,a*17*on);add('look',1,-14*on);add('ears',0,.7*on);add('ears',1,.7*on)
      }
      if(act==='aim'){
        // The hindquarters sway before the leap.
        const s=Math.sin(u*13)*ease(u/.4)*on;add('hip',2,s*.9);add('thighN',2,s*.6);add('thighF',2,s*.6);add('look',1,-6*on);for(let i=1;i<joints;i++)add('tail'+i,2,s*i*.5)
      }
      if(act==='dig'){
        const n=Math.sin(u*11);add('head',1,n*.8*on);add('head',0,Math.sin(u*7)*1.1*on);add('look',0,Math.sin(u*4)*16*on)
        // A paw is lifted, reaches out and scrapes back.
        for(const [s,k] of [['N',n],['F',-n]]){const h=Math.max(0,k)*on;for(const [name,share] of [['paw',1],['wrist',.75],['elbow',.25]]){add(name+s,1,h*2.8*share);add(name+s,0,h*2*share)}}
      }
      if(act==='stretch'){
        // It yawns with the breast near the ground.
        const y=hold(u,.35,.95,1.35,2);p.mouth[0]=y*.9;add('look',1,(6+12*y)*on);add('head',1,1.2*y);p.eyes[0]*=1-hold(u,.1,.6,1.6,2.2);p.eyes[1]=p.eyes[0];add('ears',2,.45*y);add('hip',1,.8*on);add('mid',1,-.5*on)
        for(let i=3;i<joints;i++)add('tail'+i,1,(i-2)*.9*y)
      }
      if(act==='scratch'){
        // Quick strokes of the hind leg, now stronger, now weaker; the head leans into them.
        const s=Math.sin(u*22)*on*(.62+.38*Math.sin(u*2.7))
        add('toeN',1,s*1.7);add('toeN',0,-s*1.2);add('heelN',1,s*1.2);add('heelN',0,-s*.9);add('hockN',1,s*.8);add('hockN',0,-s*.3);add('kneeN',1,s*.3)
        add('head',1,s*.3);add('look',2,s*1.6);add('ears',0,s*.25)
      }
      if(act==='wash'){
        // The tongue goes over the paw; now and then it stops and looks up.
        const n=Math.sin(u*8.5),stop=sometimes(u,5.2,1.3,Math.floor(step.start),.6),up=stop>=0?hold(stop,0,.3,.9,1.3)*on:0,lick=on*(1-up)
        add('look',1,n*4.5*lick+22*up);add('head',1,n*.5*lick+1.4*up);p.mouth[0]=(.16+.1*n)*lick;p.eyes[0]=mix(p.eyes[0],1,up);p.eyes[1]=p.eyes[0]
        for(const [name,share] of [['paw',1],['wrist',.7],['elbow',.2]]){add(name+'N',1,(-n*.35*lick-2.6*up)*share);add(name+'N',0,.6*up*share)}
      }
      if(act==='shake'){
        // From the nose to the tail.
        const wave=k=>Math.sin((u-k*.035)*23)*ease((u-k*.035)/.3)*ease((stay-u+k*.02-.08)/.4)
        add('look',2,wave(0)*25);add('head',2,wave(0)*.7);add('ears',0,wave(.6)*.9);add('ears',1,-wave(.6)*.9);add('ears',2,.3*on);add('head',1,-1.6*on);p.eyes[0]*=1-.9*on;p.eyes[1]=p.eyes[0]
        for(const [key,k,by] of [['neck',1,.9],['chest',2,1.3],['mid',3.4,1.5],['hip',5,1.3],['shoulderN',2,1.1],['shoulderF',2,1.1],['elbowN',2.4,.5],['elbowF',2.4,.5],['thighN',5,1],['thighF',5,1],['kneeN',5.4,.5],['kneeF',5.4,.5]])add(key,2,wave(k)*by)
        for(let i=0;i<joints;i++)add('tail'+i,2,wave(5.4+i*.8)*(1.2+i*.75))
      }
      if(act==='call'){
        // Short calls with the head raised.
        const up=ease(u/.6)*ease((stay-u)/.55),v=u-.55,k=Math.floor(v/.68),c=v>0&&k<Math.round((stay-1.3)/.68)?hold(v-k*.68,0,.13,.26,.46):0
        add('neck',1,.7*up+.3*c);add('head',1,1.5*up+.7*c);add('head',0,-.8*up+.9*c);add('look',1,(27+5*c)*up);p.mouth[0]=c*.95;add('ears',2,.35*up+.2*c);p.eyes[0]*=1-.6*up;p.eyes[1]=p.eyes[0]
        add('chest',1,-.5*c);add('mid',1,.5*c);for(let i=2;i<joints;i++)add('tail'+i,1,-c*i*.18)
      }
      if(act==='toss'){
        // Down with the head, up with a jerk: the mouse flies, and falls back into the mouth.
        const v=u-.35,k=Math.floor(v/1.15),w=v-k*1.15,goes=v>0&&k<Math.round((stay-1.5)/1.15),low=goes?hold(w,0,.28,.32,.46):0,high=goes?hold(w,.34,.48,.86,1.12):0,x=goes?clamp((w-.42)/.52):0
        add('neck',1,-4*low+1.2*high);add('head',1,-7.5*low+2.2*high);add('head',0,1.6*low);add('look',1,-16*low+30*high);p.mouth[0]=.2+.5*high*(1-ease((w-.9)/.1));add('chest',1,-1.4*low);add('ears',2,.2*high)
        prey.up=4*x*(1-x)*23;prey.spin=.5+x*Math.PI*2;out.prey=prey;p.mouth[0]*=ease(t/.25)
      }
      if(act==='eat'){
        const down=ease(u/.6)*ease((stay-u)/.6),n=Math.sin(u*10)
        add('head',1,-21.5*down);add('head',0,4.6*down);add('neck',1,-12*down);add('neck',0,2.4*down);add('chest',1,-2*down);add('look',1,(-30+n*3)*down);add('look',0,Math.sin(u*1.3)*8*down);p.mouth[0]=(.16+.12*n)*down
        if(before.act==='toss'&&u<.5){prey.up=0;prey.spin=.5;out.prey=prey}
      }
      // The tail is never quite still; it is calm where one act ends and another begins.
      const wave=act==='dig'?[7,1]:act==='sleep'?[.9,.06]:act==='shake'?[0,0]:[1.5,.8],calm=moves?0:ease(t/.7)*ease((length-t)/.5)
      if(calm)for(let i=2;i<joints;i++){const w=Math.sin(time*wave[0]-i*.62)*(i-1)*wave[1]*calm;add('tail'+i,2,w);if(act!=='sleep')add('tail'+i,1,Math.sin(time*wave[0]*.7-i*.55+1)*(i-1)*wave[1]*.32*calm)}
      const flick=act==='watch'?sometimes(time,8.3,1.5,341,.7):-1
      if(flick>=0)for(let i=5;i<joints;i++)add('tail'+i,1,(i-4)*1.5*Math.sin(flick/1.5*Math.PI)**2*Math.abs(Math.sin(flick*4))*on)
      out.act=act;out.lift=0;out.shine=mix(1,.75,ease(values.sunUp*2))
      if(act==='leap')leap(p,data,t,length,out)
      else if(moves){
        const own=p.look[0]-rest
        let share
        if(act==='walk'){
          const {road,pace}=data,w=walk(p,road,t,pace,state=>posture(p,{...state,t,all:length},pace.nose))
          out.x=w.x;out.y=w.y;share=w.share
          // The head knows the way first.
          p.look[0]=mix(course(road,Math.min(road.length,w.done+30),pace.speed),w.turn,.3)
          // The tail follows the way that the body went.
          for(let i=1;i<joints;i++)swing(p,i,ways(w.turn,tailAt(road,w.done,i,pace.speed))*.8)
        }else{
          const w=pivot(p,data.at,data.from,data.turn,t,length,2.6),past=i=>{const k=clamp((t-i*.05)/length);return data.from+(data.turn-data.from)*mix(k,ease(k),.7)}
          out.x=data.at.x;out.y=data.at.y;share=w.share
          p.look[0]=data.from+(data.turn-data.from)*ease(t/length*1.9)
          for(let i=1;i<joints;i++)swing(p,i,(past(i)-past(0))*ease((length-t)/.35)*.9)
        }
        p.look[0]+=own*(1-2*share);p.look[2]*=1-2*share
        if(share>.5){p.ears=[p.ears[1],p.ears[0],p.ears[2]];p.eyes=[p.eyes[1],p.eyes[0],p.eyes[2],p.eyes[3]]}
      }else carry(p,out,step,t,rest,2.6)
      // After a bend the tail comes round when the body stands already.
      if(before.act==='walk'){
        const {road,pace}=before.data,left=1-ease(t/Math.min(.8,length)),last=course(road,road.length,pace.speed)
        if(left>0)for(let i=1;i<joints;i++)swing(p,i,ways(last,tailAt(road,road.length,i,pace.speed))*.8*left)
      }
      const {x,y}=out
      out.scale=scaleAt(y,ground)*size/100
      out.far=clamp((455-y)/60)*.16;out.rate=moves||t<move||/dig|aim|shake|scratch|call|toss|wash|eat/.test(act)?24:asleep>.95?6:12
      // Grass beside the rails, higher in the meadow far away.
      out.grass=x>330?y<428?11*ease((x-360)/16):6*ease((x-378)/12):y>500?.3+4.1*ease((284-x)/80):1.6
      out.width=Math.max(.34,.42/out.scale)
      return out
    },
    draw(b,{pose,x,y,scale,lift,shine,width,prey},sun){drawFox(b,pose,sun,{shine,width,prey,lift:lift/scale});if(x>378&&y<470)behind(b,x,y,scale)}}
}
// Bends the tail at its root.
function swing(p,i,angle){
  const [f,,s]=p.tail0,j=p['tail'+i],a=clamp(angle,-70,70)*Math.PI/180,c=Math.cos(a),d=Math.sin(a),x=j[0]-f,y=j[2]-s
  j[0]=f+x*c-y*d;j[2]=s+y*c+x*d
}
