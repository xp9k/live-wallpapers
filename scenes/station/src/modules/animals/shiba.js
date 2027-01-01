import {painter,under,curve,closed,blob,stroke,oval,flesh,outline,inked,melting,lit,shaded,deep,line} from './ink.js'
import {facing,aspect,skull,chain,clamp,mix,ease,hold,sometimes,between,chance,choose} from './body.js'
import {life,glance,welcome} from './life.js'
import {way,ways,legs,covered,lasting,place,here,where,axis,shade,mirrorShare} from './way.js'
import {steps,handed,brace,period,tread,transfer} from './shiba-legs.js'
import {scratchFoot,pawFrame} from './scratch.js'
import {catAt} from './cat.js'
import {platform} from '../layout.js'

// A black and tan shiba inu: a compact dog with a fox's face, a ring for a tail and a good temper.
const black='#41393a',saddle='#352f33',sheen='#695959',tan='#d98c4b',cream='#f9ebd3',ink='#201618',dark='#190f10',iris='#914c27',tongue='#e58f88',mouthy='#6e2f2f'

// Poses. The dog looks to the left; N is the side at the viewer, F the far side.
const stand={
  turn:[22.5],hip:[-14,30.4,0,8.3],mid:[0,30,0,8.3],chest:[12.5,29.4,0,9.4],neck:[18.6,38.4,0,7.9],
  thighN:[-14.5,29.4,4,7.6],kneeN:[-9.5,18.6,5.2,4.9],hockN:[-19.4,11.2,5.2,2.9],heelN:[-18.2,4.4,5.2,2.7],toeN:[-14.6,2.8,5.2,3.2],
  thighF:[-13,29.4,-4,7.6],kneeF:[-7.6,18.6,-5,4.8],hockF:[-17.4,11.2,-5,2.9],heelF:[-16.2,4.4,-5,2.7],toeF:[-12.6,2.8,-5,3.2],
  shoulderN:[14.5,25.9,4.2,5.6],elbowN:[10.6,18.4,4.8,3.9],wristN:[11.4,7.6,4.8,2.8],pawN:[13,2.8,4.8,3.3],
  shoulderF:[15.7,25.9,-4.2,5.6],elbowF:[12.8,18.4,-4.8,3.8],wristF:[13.6,7.6,-4.8,2.8],pawF:[15.2,2.8,-4.8,3.3],
  head:[22.6,47,0,1.1],look:[24,0,0],
  tail0:[-18.5,34.5,0,3.4],tail1:[-22.6,41,.4,3.9],tail2:[-19.4,48,1.6,4.2],tail3:[-11.6,48.6,3.4,4.2],tail4:[-8,42.6,5.8,3.7],tail5:[-11.6,38.4,7.6,1.8],
  eyes:[1,1,0,0],mouth:[0,0],ears:[0,0,0]}
// A tuck sit. The front paws remain on their standing prints. The hind
// pads tuck up beside the belly and stay there when the dog lies down.
const sit={...stand,
  hip:[-10.6,10.6,0,9.7],mid:[-2.7,21.5,0,9.3],chest:[8.4,29.9,0,9.4],neck:[12.4,39,0,7.9],
  thighN:[-9,10.4,5.2,7.6],kneeN:[.4,10.2,7.5,5.1],hockN:[-10,3.35,8.2,3],heelN:[-3.1,2.9,8.4,2.8],toeN:[.85,2.8,8.5,3.2],
  thighF:[-8,10.4,-5.2,7.6],kneeF:[1.4,10.2,-7.5,5.1],hockF:[-9,3.35,-8.2,3],heelF:[-2.1,2.9,-8.4,2.8],toeF:[1.85,2.8,-8.5,3.2],
  shoulderN:[11.6,26.6,4.2,5.6],shoulderF:[13.2,26.4,-4.2,5.6],
  head:[16.2,48,0,1.1],look:[42,0,0],
  tail0:[-18.2,11,0,3.4],tail1:[-24,15.6,.6,3.9],tail2:[-23.8,23.4,2,4.2],tail3:[-16.6,26,4.2,4.1],tail4:[-12.4,20.6,7.4,3.6],tail5:[-15.6,16.2,9.4,1.8]}
const down={...sit,
  hip:[-12.5,10.5,0,9.8],mid:[-.8,12,0,9.8],chest:[11.6,15,0,9.4],neck:[17.4,24,0,7.8],
  thighN:[-11.4,9.9,5.8,7.6],thighF:[-10.4,9.9,-5.8,7.6],
  shoulderN:[12,12.6,5,6.6],elbowN:[8.8,5.4,6.6,4],wristN:[20.9,3,5.6,2.9],pawN:[26,2.8,5,3.3],
  shoulderF:[12.6,12.6,-5,6.4],elbowF:[10.4,5.4,-6.2,4],wristF:[22.5,3,-4.8,2.9],pawF:[27.6,2.8,-4.2,3.3],
  head:[21,33,0,1.1],look:[38,0,0],
  tail0:[-22,12.6,0,3.4],tail1:[-27.4,17.4,.6,3.9],tail2:[-26.6,25,2,4.2],tail3:[-19,26.6,4.2,4.1],tail4:[-15.2,20.8,7.2,3.6],tail5:[-18.6,16.6,9.2,1.8]}
const curl={...down,
  turn:[22.5],hip:[-13,10.8,2,10],mid:[-1,12.6,-7,10.2],chest:[12,11.4,-3,9.6],neck:[17,10.4,5,7.6],
  thighN:[-12,9.6,7.6,8.6],kneeN:[-3,6.6,12,5.2],hockN:[-12.4,3.3,13,2.9],heelN:[-5.5,2.9,13.6,2.7],toeN:[-1.6,2.8,14,3.1],
  shoulderN:[13,9.6,4,6.8],elbowN:[11,4.6,9,4],wristN:[10,3.2,15,2.9],pawN:[5.6,2.8,17.6,3.2],
  shoulderF:[13,11,-5,6.4],elbowF:[12,5.6,0,4],wristF:[15,3.4,8,2.9],pawF:[13,2.8,12.6,3.2],
  head:[12.4,9.8,13,1.1],look:[136,-12,10],
  tail0:[-21.4,8,3,3.4],tail1:[-22.6,4.8,11,3.9],tail2:[-16,4.4,18.6,4.2],tail3:[-7,4.6,21.6,4.2],tail4:[1.6,5.4,21.4,3.8],tail5:[8,6.6,19.6,1.8],
  eyes:[0,0,0,0]}
const bow={...stand,
  turn:[22.5],hip:[-13,32,0,8.3],mid:[0,24.4,0,8.4],chest:[11.6,15.8,0,9.2],neck:[18.4,21.4,0,7.7],
  thighN:[-13.6,30.65,4,7.6],thighF:[-12.4,30.65,-4,7.6],
  shoulderN:[13,13.6,4.2,6.4],elbowN:[18.6,5.6,5,3.9],wristN:[26.9,3.1,5.2,2.8],pawN:[32,2.8,5.2,3.3],
  shoulderF:[14.6,13.6,-4.2,6.2],elbowF:[20.6,5.6,-5,3.8],wristF:[29.1,3.1,-5,2.8],pawF:[34.2,2.8,-5,3.3],
  head:[23.4,29.2,0,1.1],look:[20,6,0],
  tail0:[-17,37,0,3.4],tail1:[-20,44,.4,3.9],tail2:[-15.4,50.4,1.6,4.2],tail3:[-7.8,49.2,3.4,4.2],tail4:[-5.8,42.6,5.8,3.7],tail5:[-10,39.4,7.6,1.8]}
// A long stretch keeps the prints of the lying forepaws. The body
// draws back from them, the neck reaching along the line of the spine.
const stretch={...stand,
  hip:[-16.6,30.9,0,8.3],mid:[-6,21.6,0,8.5],chest:[5.6,14.7,0,9.3],neck:[13.6,17.1,0,7.6],
  thighN:[-17.1,29.9,4,7.6],thighF:[-15.6,29.9,-4,7.6],
  shoulderN:[6.35,13.3,4.7,6.1],shoulderF:[7.95,13.3,-4.7,6.1],
  wristN:down.wristN,wristF:down.wristF,pawN:down.pawN,pawF:down.pawF,
  head:[22,19.5,0,1.1],look:[24,-6,0],ears:[0,0,.24],
  tail0:[-21,35.2,0,3.4],tail1:[-25.1,41.8,0,3.9],tail2:[-21.1,48.9,1,4.2],tail3:[-12.8,49.2,3.2,4.2],tail4:[-9,43,5.4,3.7],tail5:[-12.3,38.2,7.5,1.8]}
const scratch={...sit,
  hip:[-9.6,10.6,-1.7,10],mid:[-5.3,21,-2.6,9.6],chest:[4.8,26.8,-1.6,9.4],neck:[6.85,31.9,2.85,7.9],
  shoulderN:[8.3,24,2.7,5.6],shoulderF:[9.8,24,-5.8,5.6],
  thighN:[-6.4,12.55,5.6,7.6],thighF:[-8,10.3,-6.5,7.6],
  kneeN:[-6.7,21.2,9.8,4.9],hockN:[1,18.6,18.2,2.9],heelN:[3.9,24.7,16.7,2.7],toeN:[6.2,27.3,14.9,3.1],
  head:[11.95,33.6,8.85,1.1],look:[39,11,34],eyes:[.02,.16,0,0],ears:[-.9,-.08,.42],
  tail0:[-18.5,10.9,-1.6,3.4],tail1:[-24.7,7.5,-5,3.9],tail2:[-29.7,12.4,-9.6,4.2],
  tail3:[-24.7,18.8,-11.2,4.1],tail4:[-18.2,15.4,-12.1,3.6],tail5:[-19.4,9.8,-12.4,1.8]}
// Lying with the head on the paws.
const flat={...down,
  chest:[11.8,13.8,0,9.4],neck:[16.4,19.5,0,7.6],head:[23.6,14.4,0,1.1],look:[32,-3,0],ears:[0,0,.12]}
export const poses={stand,sit,down,flat,curl,bow,stretch,scratch}

// The skin of a row of joints as places: s goes along them (0 the first, 1 the second ..., beyond the ends
// over their round caps), the angle round them: 0 is where "toward" shows, 90 the side of N. Places that
// look away from the viewer slip out over the rim, so a mark ends at the outline at every heading. "hand"
// is 1 or -1 and says on which side the angles grow.
function pelt(view,joints,toward,hand=1){
  const last=joints.length-1,o=view(0,0,0),rad=Math.PI/180,pick=(i,k)=>joints[i<0?0:i>last?last:i][k]
  const middle=s=>{
    const i=clamp(Math.floor(s),0,last-1),t=clamp(s,0,last)-i,c=[0,0,0,0]
    for(let k=0;k<4;k++){const a=pick(i-1,k),e=pick(i,k),g=pick(i+1,k),h=pick(i+2,k);c[k]=.5*(2*e+(g-a)*t+(2*a-5*e+4*g-h)*t*t+(3*e-a-3*g+h)*t*t*t)}
    return c
  }
  const frame=s=>{
    const i=clamp(Math.floor(s),0,last-1),t=clamp(s,0,last)-i,c=middle(s),d=[0,0,0]
    for(let k=0;k<3;k++){const a=pick(i-1,k),e=pick(i,k),g=pick(i+1,k),h=pick(i+2,k);d[k]=g-a+2*(2*a-5*e+4*g-h)*t+3*(3*e-a-3*g+h)*t*t}
    const l=Math.hypot(d[0],d[1],d[2])||1,f=d[0]/l,u=d[1]/l,w=d[2]/l,v=toward(f,u,w),along=v[0]*f+v[1]*u+v[2]*w
    v[0]-=along*f;v[1]-=along*u;v[2]-=along*w
    const m=Math.hypot(v[0],v[1],v[2])||1,x=v[0]/m,y=v[1]/m,z=v[2]/m
    return {c,t:[f,u,w],n:[x,y,z],b:[(y*w-z*u)*hand,(z*f-x*w)*hand,(x*u-y*f)*hand]}
  }
  const spot=(q,s,angle)=>{
    const over=(s<0?s:s>last?s-last:0)*90*rad,k=Math.cos(over),e=Math.sin(over),ca=Math.cos(angle*rad)*k,sa=Math.sin(angle*rad)*k
    const {c,t,n,b}=q,a=view(c[0],c[1],c[2]),d=view(n[0]*ca+b[0]*sa+t[0]*e,n[1]*ca+b[1]*sa+t[1]*e,n[2]*ca+b[2]*sa+t[2]*e)
    let x=d[0]-o[0],y=d[1]-o[1];const z=d[2]-o[2],r=q.c[3]
    if(z<0){const l=Math.hypot(x,y)||1e-6,size=Math.hypot(l,z),k=mix(l/size,1.4,Math.min(1,-z/size*4))*size/l;x*=k;y*=k}
    return [a[0]+x*r,a[1]+y*r,z]
  }
  const at=(s,angle)=>spot(frame(s),s,angle)
  const circle=(path,s,size)=>{const c=middle(s),a=view(c[0],c[1],c[2]);path.moveTo(a[0]+c[3]*size,a[1]);oval(a[0],a[1],c[3]*size,c[3]*size,0,path)}
  // The angle that looks at the viewer.
  const open=q=>Math.atan2(view(...q.b)[2]-o[2],view(...q.n)[2]-o[2])/rad
  return {at,middle,
    // A mark between two edges, rows of [s, from angle, to angle], with teeth of hair.
    band(rows,tooth=0,lean=-.06,parts=4){
      const a=curve(rows.flatMap(r=>[r[0],r[1]]),false,parts),z=curve(rows.flatMap(r=>[r[0],r[2]]),false,parts),path=new Path2D()
      let one=[],two=[],hidden,low=-100,high=100
      // A single row is no more than a hair.
      const end=()=>{if(two.length>2)closed([...one,...two],path);one=[];two=[]}
      for(let i=0;i<a.length;i+=2){
        const odd=i/2%2,s=a[i]+(tooth?odd*lean:0),q=frame(s),c=open(q),middle=(a[i+1]+z[i+1])/2-c,round=middle-Math.round(middle/360)*360,wide=(z[i+1]-a[i+1])/2+odd*tooth
        const from=clamp(round-wide,-100,100),to=clamp(round+wide,-100,100),x=spot(q,s,c+from),y=spot(q,s,c+to)
        if(from>high||to<low)end()
        low=from;high=to
        if(from===to){if(one.length)one.push(x[0],x[1]);end();hidden=x;continue}
        if(hidden){one.push(hidden[0],hidden[1]);hidden=null}
        one.push(x[0],x[1]);two.unshift(y[0],y[1])
      }
      end()
      return path
    },
    // The place round a part of the row, wider than the body, to cut with.
    round(from,to,size){const path=new Path2D();for(let s=from;s<=to+.01;s+=.125)circle(path,s,size);return path}}
}

export function drawShiba(b,p,sun,look){melting(b,p.turn[0],(as,b)=>paintShiba(b,p,sun,look,as))}
function paintShiba(b,p,sun,{wide=.62,shine=0,lick=0,pant=0}={},as){
  const {paint}=b,view=facing(p.turn[0]),paintPart=painter(b,sun,.44,ink),part=(limbs,how)=>paintPart(limbs,{colour:black,step:1,...how})
  const [across]=aspect(p.turn[0]),[beside,to]=aspect(as),near=beside>=0?'N':'F',far=near==='N'?'F':'N',seen=facing(as)
  // Which end of the body is before us: 1 the chest, -1 the rump, 0 it is seen from the side.
  const end=to>.77?1:to<-.77?-1:0
  const n=view(...p.chest),head=view(...p.head),names=[['thigh','knee','hock','heel','toe'],['shoulder','elbow','wrist','paw']]
  {
    const x=['pawN','pawF','toeN','toeF'].map(k=>view(...p[k])[0]),h=view(...p.hip)[0],w=p.hip[3]*.8,low=ease((19-p.hip[1])/8)
    const lift=Math.max(0,Math.min(p.pawN[1],p.pawF[1],p.toeN[1],p.toeF[1])-2.8)
    under(b,Math.min(...x,h-w,n[0]-w)-1.5,Math.max(...x,h+w,n[0]+w)+1.5,4.4+low,.6+low,lift)
    // Project every contact onto the stones, including the haunches and
    // folded hocks. Viewed from the front they land behind the forefeet.
    const contact=([f,u,z,r],alpha,depth)=>{
      if(alpha<=0)return
      const [x,y]=view(f,0,z)
      paint(oval(x,y,r*1.14,depth),'rgba(26,18,34,'+alpha+')','rgba(0,0,0,'+alpha+')')
    }
    contact(p.hip,.39*low,2.4)
    for(const key of ['pawN','pawF','toeN','toeF'])contact(p[key],.31*ease((5-p[key][1])/2.2),1.05)
    for(const key of ['elbowN','elbowF','hockN','hockF'])contact(p[key],.22*ease((p[key][3]+3-p[key][1])/3),1.3)
  }
  // Lay the shoulder and the haunch into the outline of the rib cage
  // and pelvis. Keep the lower legs separate so a crossing of the paws
  // cannot close the space under the belly.
  const muscles=[],coat=[],folds=[]
  const radius=(j,r)=>[j[0],j[1],j[2],r]
  const along=(a,d,t,r)=>[mix(a[0],d[0],t),mix(a[1],d[1],t),mix(a[2],d[2],t),r]
  const leg=(side,front,before)=>{
    const joints=names[front?1:0].map(name=>p[name+side])
    const [root,joint,ankle]=joints,pad=joints[joints.length-1],heel=joints[joints.length-2]
    const upper=chain(view,root,joint)
    // The hamstrings fill the hollow behind the stifle, tapering into the calf.
    if(!front)upper.push(...chain(view,along(root,joint,.18,6.4),along(joint,ankle,.63,2.85)))
    if(before){
      muscles.push(...upper)
      // Let the black guard hair cover the bib where the leg comes in front.
      const guard=front?chain(view,along(root,joint,-.34,.9),along(root,joint,.35,4.7-1.6*to*to),joint):upper
      coat.push(outline(flesh(guard,1.9,1)))
      // The short fold above a bent stifle turns with the femur.
      const bend=ease((23-root[1])/12),sign=across>0?1:-1
      const [x,y]=view(...joint),[a,d]=view(...root),k=joint[3]/(Math.hypot(x-a,y-d)||1)
      const dx=(x-a)*k,dy=(y-d)*k
      const arc=front?[[-1,.87],[-.54,1.08],[-.1,1.05],[.3,.98]]:[[-.74,1.14],[-.32,1.16],[.27,1.04],[.7,.76],[.94,.36]]
      const points=arc.flatMap(([t,r])=>[x+t*dx-r*dy*sign,y+t*dy+r*dx*sign])
      folds.push(stroke(points,(.13+.34*bend)*Math.abs(across),.03,.04))
    }
    const [f,u,z]=pad,weight=ease((5-u)/2.2)
    // Digits extend past the pad during swing too. As the carpus folds,
    // the toes point down. On contact the pad spreads along the ground.
    const roll=clamp((heel[0]-f+1.6)/4)*(1-weight)
    const flat=front?ease((3.5-Math.abs(heel[1]-u))/2.6):0
    const yaw=flat*Math.atan2(z-heel[2],f-heel[0]),lift=front?0:ease((u-8)/14)
    const reach=2.24-2*roll
    const tip=[f+reach*Math.cos(yaw),u-.85-roll*1.12,z+reach*Math.sin(yaw),1.77+.13*weight]
    const padAt=lift>0&&pawFrame(heel,pad,side,lift)
    if(padAt){
      const curled=padAt(1.53,-.42,0,1.78)
      for(let i=0;i<4;i++)tip[i]=mix(tip[i],curled[i],lift)
    }
    const palm=[f-.32,u-.1,z,2.48+.12*weight-.19*lift],pastern=radius(heel,1.93-.21*lift)
    const wrist=front?pastern:radius(ankle,2.48-.24*lift)
    const lower=[radius(joint,joint[3]-.77*lift),wrist]
    if(!front)lower.push(pastern)
    lower.push(palm,tip)
    const limbs=chain(view,...lower)
    if(!before)limbs.unshift(...upper)
    const focus=view(...joint)
    const end=view(...wrist),dx=end[0]-focus[0],dy=end[1]-focus[1],span=Math.hypot(dx,dy)||1
    const at=(t,x)=>[focus[0]+t*dx+x*dy/span,focus[1]+t*dy-x*dx/span]
    const sock=(bones,colour)=>paint(outline(flesh(chain(view,...bones),1,1)),colour)
    return ()=>{
      const path=part(limbs,{blend:1.55-.55*lift,inkInset:.6,seed:side==='N'?front?5:4:front?2:1,rim:false,
        share:before?shaded:ease((.78-Math.abs(across))/.34),
        fade:before?[focus[0],focus[1],joint[3]*(2.05-.78*lift)]:undefined,dye(){
          // Track the coat markings along the shin, even when it doubles
          // back on itself. The pale inside shows through on the far side.
          const border=front?.04:.43+.17*ease((21-root[1])/10)-.39*lift
          sock([along(joint,wrist,border+.31,3.8),...lower.slice(1).map(j=>radius(j,j[3]+1.12))],tan)
          const edge=[[-5,.08],[-3,0],[-1.9,.045],[-2.25,-.035],[-.35,.04],[-.7,-.04],[1.55,.058],[1.25,-.01],[3.3,.03],[5,.08]]
          const slant=(front?-.011:.038)*(side==='N'?1:-1)
          paint(closed([...at(border+.43,-5),...edge.flatMap(([x,t])=>at(border+t+x*slant,x)),...at(border+.43,5)]),tan)
          const inside=ease(((side==='N'?-1:1)*across-.21)/.65)
          if(inside>0){
            const r=inside*2.35
            sock([along(joint,wrist,border+.16,.32*r),radius(wrist,r),radius(pastern,r),radius(palm,r)],cream)
          }
          sock([along(pastern,palm,.66,3.24),radius(palm,3.5),radius(tip,3.05)],cream)
        }})
      // Indicate the front edge of the flexed knee against the ribcage.
      if(lift>.1){
        const s=side==='N'?1:-1
        paint(stroke([...at(.47,3.3*s),...at(.1,4.18*s),...at(-.24,3.6*s),...at(-.48,1.3*s)],.46*lift,.05,.04),ink,line)
      }
      if(lift>.1)b.within(path,()=>{
        for(const offset of [-.64,.64]){
          const toes=[[1.55,1.6],[2.43,1.28],[3.14,.36],[3.26,-.46]].flatMap(([x,y])=>view(...padAt(x,y,offset)).slice(0,2))
          paint(stroke(toes,.36*lift,.04,.65),ink,line)
        }
      })
      if(before&&weight>.1)b.within(path,()=>{
        for(const angle of [-39,0,39]){
          const c=Math.cos(yaw+angle*Math.PI/180),s=Math.sin(yaw+angle*Math.PI/180)
          if(view(c,0,s)[2]<.24)continue
          const line3=[[.35,.76],[-.7,.98],[-1.85,.94]].flatMap(([y,k])=>view(f+Math.cos(yaw)+c*2.7*k,u+y,z+Math.sin(yaw)+s*2.7*k).slice(0,2))
          paint(stroke(line3,.39*weight,.14,.4),ink,line)
        }
      })
    }
  }
  // The tail: a ring over the back. It is painted in two halves, the nearer one last.
  const ring=[p.tail0,p.tail1,p.tail2,p.tail3,p.tail4,p.tail5],lying=clamp((13-p.tail2[1])/7)
  const plume=pelt(view,ring,(f,u)=>[-u,f+lying*2,0],-1),half=(from,to,fade,seed)=>{
    const limbs=[]
    let last
    for(let i=0;i<=9;i++){const [f,u,s,r]=plume.middle(mix(from,to,i/9)),q=view(f,u,s);if(last)limbs.push(...last,q[0],q[1],r);last=[q[0],q[1],r]}
    part(limbs,{blend:1.6,seed,fade,dye(){
      paint(plume.band([[.1,-28,28],[.8,-69,69],[3,-79,79],[5.6,-89,89]],8,-.09,6),tan)
      paint(plume.band([[.55,-18,18],[1.2,-48,48],[3,-54,54],[5.6,-74,74]],7,-.08,6),cream)
    }})
  }
  const root=view(...ring[0]),knot=ring[4],tipNear=seen(knot[0],knot[1],knot[2])[2]>seen(knot[0],knot[1],0)[2]
  // Both halves reach beyond the seam; the upper one is cut there, so the seam is not seen.
  const base=()=>{const work=()=>half(.3,3.8,[root[0],root[1],7],3);tipNear?work():b.within(plume.round(-.2,3,1.4),work)}
  const rest=()=>{const work=()=>half(2.1,5,undefined,7);tipNear?b.within(plume.round(3,5,1.4),work):work()}

  const trunk=[p.hip,p.mid,p.chest,p.neck,[p.head[0],p.head[1],p.head[2],6]],skin=pelt(view,trunk,(f,u)=>[u,-f,0])
  // The light place under the tail.
  const below=()=>{
    const drop=(size,colour)=>paint(blob([[-.9,80],[-.72,56],[-.46,30],[-.2,8],[-.2,-8],[-.46,-30],[-.72,-56],[-.9,-80]].flatMap(([s,a])=>skin.at(-.86+(s+.86)*size,a*size).slice(0,2))),colour)
    drop(1,tan);drop(.62,cream)
  }
  // In sleep the head lies on the breast.
  const asleep=Math.abs(p.head[2]-p.chest[2])>9
  const torso=headFirst=>{
    const [cf,cu,cs,cr]=p.chest,hair=(f,u,a,c)=>chain(view,[cf+f*.6,cu+u*.6,cs,3],[cf+a,cu+c,cs,.2])
    const bib=asleep?[]:[...hair(cr*.8,2,cr*1.17,-cr*.16),...hair(cr*.82,0,cr*1.05,-cr*.46)]
    part([...chain(view,...trunk),...bib,...muscles],{blend:2.55,inkInset:.55,fade:headFirst?[head[0],head[1],13]:undefined,dye(){
      if(!end)paint(skin.band([[-.5,150,210],[.3,112,248],[1,104,256],[1.8,114,246],[2.5,146,214]],5),saddle)
      for(const [s,a] of asleep?[[.2,138],[.32,124]]:[[.2,138],[.32,124],[2.95,124],[3.05,112]])for(const side of [1,-1]){
        const e=skin.at(s,a*side);if(e[2]<.5)continue
        paint(stroke([...skin.at(s+.15,(a+1)*side).slice(0,2),e[0],e[1],...skin.at(s-.15,(a+1)*side).slice(0,2)],.5,.05,.05),sheen)
      }
      if(!end&&to<.2)below()
      if(!end&&p.hip[1]>18)paint(skin.band([[-.2,-40,40],[.6,-58,58],[1.4,-56,56],[2,-30,30]],6),tan),paint(skin.band([[-.2,-30,30],[.6,-42,42],[1.4,-40,40],[1.9,-20,20]],5),cream)
      if(to>-.7&&!asleep){
        if(!end)for(const s of [1,-1]){const tie=(...rows)=>skin.band(rows.map(([at,a,z])=>s>0?[at,a,z]:[at,-z,-a]),4);paint(tie([1.9,40,60],[2.26,3,72],[2.66,42,74]),tan);paint(tie([2.02,44,58],[2.3,9,68],[2.6,46,70]),cream)}
        paint(skin.band([[2.36,-6,6],[2.65,-39,39],[3.1,-64,64],[3.5,-76,76],[4.2,-70,70]],3,-.03,5),tan)
        paint(skin.band([[2.48,-6,6],[2.8,-36,36],[3.15,-55,55],[3.5,-66,66],[4.2,-60,60]],3,-.035,5),cream)
      }
      for(const path of coat)paint(path,black)
      for(const path of folds)paint(path,saddle,line)
    }})
  }
  const lifted=side=>p['toe'+side][1]>6.5
  const headFirst=to<-.35&&seen(...p.head)[2]<seen(...p.chest)[2]-2&&p.head[1]<p.chest[1]+14,lead=()=>drawHead(b,p,view,part,{wide,shine,pant,lick})
  const list=[()=>drawHead(b,p,view,part,{wide,shine,pant,mouth:true})]
  if(headFirst)list.push(lead)
  // Legs under the far end of the body or on its far side come first, whatever step they take.
  const legs=end?[[far,end<0,false],[near,end<0,false],[far,end>0,true],[near,end>0,true]]:to<0?[[far,true,false],[far,false,false],[near,true,true],[near,false,true]]:[[far,false,false],[far,true,false],[near,false,true],[near,true,true]]
  for(const [side,front,before] of legs)if(!before&&(front||!lifted(side)))list.push(leg(side,front,false))
  const tucked=!tipNear&&(ring[2][2]*across<0)
  if(end>0||tucked)list.push(...(tipNear?[base,rest]:[rest,base]))
  else if(!tipNear)list.push(rest)
  list.push(()=>torso(headFirst))
  const late=[]
  for(const [side,front,before] of legs){
    if(!front&&lifted(side)){
      // From the front the cheek hides the tips of the scratching toes.
      const layer=end>0?list:late
      layer.push(leg(side,false,true))
    }
    else if(before)list.push(leg(side,front,true))
  }
  if(end<0)list.push(below)
  // The tail lies over the head when it is nearer: seen from behind, and in sleep over the nose.
  const over=to<-.35||lying>.5,tail=()=>{if(end<=0&&!tucked)list.push(...(tipNear?[base,rest]:[base]))}
  if(!over)tail()
  if(!headFirst)list.push(lead)
  if(over)tail()
  for(const work of [...list,...late])work()
}

// "mouth": only the open mouth of a head that looks away from us. It lies beyond the neck and is painted before it.
function drawHead(b,p,view,part,{wide,shine,pant,lick,mouth}){
  const {paint,within}=b,centre=view(p.head[0],p.head[1],p.head[2]),z=p.head[3]
  const {to,flat:q,limb,depth}=skull(centre,p.look,z,7.4),ahead=depth(1,0,0),far=depth(0,0,1)<0?1:-1,jaw=clamp(p.mouth[0]*(1+pant*.16)),rad=Math.PI/180
  // Marks on the ball of the head: degrees to the side and up. What is behind is left out, there the mark
  // follows the rim.
  const mark=(list,colour,size=7.5)=>{
    const c=curve(list,true,3),seen=[],n=c.length/2
    for(let i=0;i<n;i++){
      const a=c[2*i]*rad,e=c[2*i+1]*rad,f=Math.cos(e)*Math.cos(a),u=Math.sin(e),s=Math.cos(e)*Math.sin(a)
      seen.push(depth(f,u,s)>0?q(f*size-.5,u*size,s*size):null)
    }
    const first=seen.findIndex((v,i)=>v&&!seen[(i+n-1)%n])
    if(first<0){if(seen[0])paint(closed(seen.flat()),colour);return}
    const out=[],turn=v=>Math.atan2(v[1]-centre[1],v[0]-centre[0])
    for(let i=0;i<n;i++){
      const v=seen[(first+i)%n]
      if(v){out.push(v[0],v[1]);continue}
      const from=turn(out.slice(-2)),to=turn(seen[(first+i+seen.slice(first).concat(seen).slice(i).findIndex(Boolean))%n]),way=Math.atan2(Math.sin(to-from),Math.cos(to-from))
      for(let j=0;j<=6;j++)out.push(centre[0]+Math.cos(from+way*j/6)*size*z*1.5,centre[1]+Math.sin(from+way*j/6)*size*z*1.5)
      while(i<n-1&&!seen[(first+i+1)%n])i++
    }
    paint(closed(out),colour)
  }
  const ear=side=>{
    const turn=p.ears[side>0?0:1],flat=p.ears[2]
    const base=[-1.65,5,side*4.35],tip=[.5-flat*6+turn*1.95,11.7-flat*3.4-.45*turn*turn,side*(6.05+flat*1.6+turn*.9)],m=base.map((v,i)=>mix(v,tip[i],.52)+(i===2?side*.3:0))
    part(limb([...base,3.55],[...m,2.1],[...m,2.1],[...tip,.51]),{blend:.9,seed:6+side,fade:[...centre.slice(0,2),8],inkInset:.5})
    if(depth(1,.1,side*.5+turn*.5)>.14){
      const c=[...q(base[0]+2.8,base[1]+1.4,base[2]-side*1.5),...q(m[0]+1.7,m[1],m[2]-side*1),...q(tip[0]+.3,tip[1]-1.5,tip[2]-side*.1),...q(m[0]+1.3,m[1]-.2,m[2]+side*.9),...q(base[0]+2.3,base[1]+.2,base[2]+side*1.7)]
      paint(blob(c),'#9e6053','#a80000')
      paint(blob([...q(base[0]+2.65,base[1]+1,base[2]-side*1.45),...q(m[0]+1.78,m[1],m[2]-side*.86),...q(tip[0]+.26,tip[1]-1.56,tip[2]),...q(m[0]+1.52,m[1]-.5,m[2]+side*.65)]),'#efae76')
      for(let i=0;i<3;i++)paint(stroke([...q(base[0]+2.9,base[1]+.6+i*.1,base[2]-side*(1.6-i*.8)),...q(m[0]+1.8,m[1]-.5-i*.5,m[2]-side*(.7-i*.55))],1.3,1,.05),cream,'#d00000')
    }
  }
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,side,r])=>[f,u,side*s,r]))
  const cover=ease((-.37-ahead)/.36),away=cover===1,ball=[-1,.3,0,6.9],nose=limb([3.4,-1.9,0,4.1],[9.7,-2.4,0,2.8],...both([7.6,-2.9,1.2,2.5],[7.6,-2.9,1.2,2.5]))
  // The muzzle: the black comes down on the bridge, the sides are light.
  const bridge=()=>{
    const skin=pelt(to,[[3.2,-1.9,0,4.2],[6.6,-2.1,0,3.6],[9.7,-2.4,0,2.8]],()=>[0,1,0],-1)
    paint(skin.band([[-.9,-80,80],[0,-76,76],[1,-60,60],[2,-44,44],[2.4,-30,30]],5),tan)
    paint(skin.band([[-.9,-60,60],[0,-54,54],[1,-38,38],[2,-28,28],[2.5,-20,20]],4),black)
    paint(blob([...q(1.6,4,0),...q(2.6,2.4,2.9),...q(5.2,1.6,2),...q(6.6,1.5,0),...q(5.2,1.6,-2),...q(2.6,2.4,-2.9)]),black)
  }
  const root=[...q(3,-1.8,0),9]
  const muzzle=()=>{
    const chin=q(3.4,-5,0);paint(oval(chin[0],chin[1],2.6*z,2.2*z),cream)
    const shape=flesh(nose,1,.6),front=outline(shape)
    paint(inked(shape,.36,[.3,.8],[...root,...q(10.5,-2.6,0),6.5],5),ink)
    paint(front,cream)
    within(front,bridge)
  }
  const mass=()=>{
    const ears=[1,-1].flatMap(s=>[...q(-1,6.4,s*4.4),6]),nape=q(-7,-3,0)
    part([...limb(ball,ball,...both([.4,1.6,2.6,5.2],[.4,1.6,2.6,5.2],[.3,-1.7,3.5,4.3],[.3,-1.7,3.5,4.3],[-.2,-1.4,4.6,3.1],[-1.6,-3.7,8.5,.24],[-.7,-1.1,5,2.25],[-2.8,-1.9,8.45,.24]),[1.4,-3.9,0,3.8],[4,-3,0,3]),...(away?[]:nose)],{blend:1.6,seed:9,fade:away?[...ears,...nape,9,...root]:[...ears,...nape,9],dye(){
      for(const s of [1,-1]){
        mark([14*s,6,24*s,5,36*s,7,54*s,9,72*s,8,90*s,2,104*s,-12,112*s,-34,106*s,-60,40*s,-88,-12*s,-62,-12*s,-24],tan)
        mark([14*s,-4,28*s,-3,42*s,-2,60*s,-1,78*s,-5,93*s,-15,103*s,-34,98*s,-60,40*s,-88,-12*s,-62,-12*s,-26],cream)
        mark([13*s,34,17*s,42,27*s,46,34*s,42,31*s,34,21*s,29],tan)
        mark([16*s,34,21*s,37,29*s,38,25*s,34,20*s,32],'#f6c184')
      }
      if(away)return
      if(!cover)return muzzle()
      // The near cheek progressively covers the bridge of the nose.
      const cheek=q(-18*(1-cover),0,0),rim=oval(cheek[0],cheek[1],9.2*z)
      rim.rect(99,-99,-198,198)
      within(rim,muzzle)
    }})
  }
  // The lower jaw: shut it is only the chin that looks out below the muzzle. Open it swings down, and in it
  // lies the tongue. That bends over the lip and hangs down from there by its weight, however the head is held.
  const lowerJaw=()=>{
    const swing=jaw*52*rad,low=(f,u,s)=>[2+f*Math.cos(swing)+u*Math.sin(swing),-3.6+u*Math.cos(swing)-f*Math.sin(swing),s],fade=[...q(3.4,-3.6,0),mix(9,4.6,clamp(jaw*3))]
    if(jaw<.05){part(limb([...low(1.6,-.2,0),3.1],[...low(6.4,-1,0),2]),{blend:1,colour:cream,seed:3,fade});return}
    part(limb([...low(1.4,-.7,0),2.5],[...low(6.7,-.6,0),1.5],...[1,-1].flatMap(s=>[[...low(2.2,-.6,s*1.6),2.1],[...low(6,-.6,s*.9),1.5]])),{blend:1,colour:cream,seed:3,fade})
    const rim=[[3.2,.5,2.9],[6.3,.8,2],[8,.8,0],[6.3,.8,-2],[3.2,.5,-2.9]].flatMap(p=>q(...low(...p)))
    paint(blob([...q(4.2,-2.6,-3.5),...q(8,-2.6,-2.2),...q(10.2,-2.6,0),...q(8,-2.6,2.2),...q(4.2,-2.6,3.5),...rim]),mouthy,deep)
    paint(stroke(rim,.34*z,.2,.2),ink,line)
    const out=clamp(p.mouth[1])
    if(out<.03)return
    // Over the lip: its place, half a centimetre of its breadth and of the way ahead on the picture.
    const lip=q(...low(7.6,1.1,0)),aside=q(...low(7.6,1.1,1)),front=q(...low(8.6,1.1,0)),wide=[aside[0]-lip[0],aside[1]-lip[1]],on=[front[0]-lip[0],0]
    const drop=out*z*(3.25+(p.mouth[0]-.55)*3.25),r=mix(.74,1,Math.abs(ahead))*z,hang=(s,w,f,d,r)=>[lip[0]+wide[0]*s*w+on[0]*f,lip[1]+wide[1]*s*w+d,r]
    const rails=[1,-1].flatMap(s=>{const a=[...q(...low(3.4,.7,s)),r*.8],b=hang(s,1.15,.2,0,r*.9),c=hang(s,1.25,.55,drop*.55,r),d=hang(s,.8,.4,drop,r*.95);return [...a,...b,...b,...c,...c,...d]})
    part(rails,{blend:1,colour:tongue,seed:2,rim:false})
    if(ahead>.25)paint(stroke([...hang(0,0,.2,-.3,0).slice(0,2),...hang(0,0,.55,drop*.5,0).slice(0,2),...hang(0,0,.4,drop*.85,0).slice(0,2)],.34*z,.3,.1),'#c66f6c')
  }
  const face=()=>{
    b.g.globalAlpha=b.m.globalAlpha=1-cover
    for(const s of [1,-1])if(depth(.5,-.1,s)>0)
      paint(stroke([...q(11.8,-3.4,0),...q(11.4,-4.4,s*.3),...q(9.4,-5.1,s*2),...q(6.8,-5,s*3.2),...q(4.4,-3.8,s*3.9)],.42*z,.6,.1),ink,line)
    b.g.globalAlpha=b.m.globalAlpha=1
    paint(blob([...q(12,-.5,1.4),...q(12.4,-.1,0),...q(12,-.5,-1.4),...q(12.4,-1.9,-1),...q(12.2,-2.8,0),...q(12.4,-1.9,1)]),dark,'#a00000')
    const o=q(11.4,-1,0),g=q(mix(11,12.5,ahead),-.75,far*-.35)
    paint(oval(o[0],o[1],1.15*z,1.1*z),dark,'#a00000');paint(oval(g[0],g[1],.5*z,.24*z),'#8b7f80',lit)
  }
  const eye=side=>{
    const open=clamp(p.eyes[side>0?0:1])
    const visible=ease((depth(1,0,side*.64)+.05)/.32)
    if(!visible)return
    // Lids that close lose their slant, or a sleepy dog would look angry.
    const slant=mix(.12,.48,ease(open*1.4)),glow=shine>.03?'rgb('+[[26,122],[16,126],[14,74]].map(([a,z])=>Math.round(mix(a,z,shine)))+')':dark
    const e=(x,y)=>{const u=x*1.76,v=(y*1.27+x*slant)*visible;return q(5.78-.54*u-(u*u+v*v)*.059,1.55+v,side*(3.4+.84*u))}
    const xs=[-1,-.75,-.4,0,.4,.75,1],rest=x=>-.48+.42*x*x
    const low=x=>mix(rest(x),-.81*Math.sqrt(1-x*x),open),high=x=>(1-x*x)*(.62-.18*x)+.35*Math.sqrt(1-x*x)
    const ring=size=>{const up=[],down=[];for(const x of xs){up.push(...e(x*size,mix(low(x),high(x),open)*size));down.unshift(...e(x*size,low(x)*size))}return closed([...curve(up),...curve(down)])}
    if(open>.14){
      paint(ring(1.24),dark,line)
      const hole=ring(1)
      paint(hole,iris,'rgb('+(shine?90:200)+','+Math.round(shine*200)+',0)')
      within(hole,()=>{
        const gx=p.eyes[2]*side*.32,gy=p.eyes[3]*.32,g=e(gx,gy+.12),h=e(gx+.1,gy+.12),broad=Math.hypot(h[0]-g[0],h[1]-g[1])*10
        paint(oval(g[0],g[1],broad*mix(.44,.8,wide),1.17*z),glow,shine>.03?'rgb(112,'+Math.round(shine*230)+',0)':line)
        const s=e(gx-side*.29,gy+.42)
        if(open>.45)paint(oval(s[0],s[1],Math.min(.44*z,broad*.38),.44*z),'#fffdf4','rgb(255,'+(96+Math.round(shine*159))+',0)')
      })
      paint(stroke(xs.flatMap(x=>e(x*1.27,mix(low(x),high(x),open)*1.12)),.48*z*visible,.15,.4),ink,line)
    }else{
      const lid=[];for(const x of xs)lid.push(...e(x*1.1,rest(x)))
      paint(stroke(lid,.56*z*visible,.22,.24),dark,line)
    }
  }
  if(mouth){if(cover>.5&&jaw>=.05)lowerJaw();return}
  if(away){
    part(nose,{blend:1,colour:cream,seed:5,fade:root,dye:bridge})
    if(ahead>-.86){const o=q(11.9,-1,0);paint(oval(o[0],o[1],.9*z,1.1*z),dark,'#a00000')}
  }
  ear(far);ear(-far)
  // All but a part of the muzzle.
  const beside=(...list)=>{const rest=new Path2D();rest.moveTo(-99,-99);rest.lineTo(-99,99);rest.lineTo(99,99);rest.lineTo(99,-99);rest.closePath();rest.addPath(outline(flesh(limb(...list),1,.8)));return rest}
  if(!away&&jaw<.05)lowerJaw()
  mass()
  if(away)return
  // An open mouth lies on the head, but under the upper lip.
  if(jaw>=.05&&cover<=.5)within(beside([5,-1.4,0,3.2],[9.7,-2.4,0,2.8],...both([7.6,-2.9,1.2,2.5],[7.6,-2.9,1.2,2.5])),lowerJaw)
  // The bridge of the nose covers a part of the far eye.
  within(beside([6,-1.9,0,3],[9.7,-2.4,0,2.8]),()=>eye(far))
  eye(-far)
  face()
  if(lick>.035){
    // Curl the tongue up and over the nose. Its tip travels on the surface
    // of the muzzle, unlike the tongue hanging below the jaw when panting.
    const tip=[12.15+1.05*Math.sin(lick*Math.PI),-4.9+4.4*lick,-far*1.08*lick]
    const base=[11,-4.55,-far*.75],mid=[12.5,-4.65+lick,tip[2]]
    part(limb([...base,.63*lick],[...mid,1.05*lick],[...mid,1.05*lick],[...tip,1.02*lick]),{blend:.38,colour:tongue,rim:false,step:.36})
  }
}

// Its day: it comes along the platform, sits down like one who waits for a train, looks down the
// track, rests with the tongue out, plays by itself, strolls to the far end and back and goes again. By night it sleeps under the lamp of the shelter.
const late={head:0,look:0,ears:0,eyes:0,mouth:0,tail0:.1,tail1:.12,tail2:.14,tail3:.16,tail4:.18,tail5:.2,hip:.12,turn:.05}
const size=1.3,rest=poses.stand.turn[0],spotAt=([x,y])=>place(x,y,platform.top,size)
// Beside the board, in the middle of the platform, before the shelter; under its roof. It comes from beyond the right edge of the picture.
const places=[[1180,588],[1088,553],[985,528],[738,520],[1010,578],[905,552],[1236,622],[812,522],[676,490]].map(spotAt),shelter=spotAt([712,469])
const exits=[[1350,672],[1350,636]].map(one=>({...spotAt(one),hides:true}))
// Close to the grass or to the edge: there it goes past the cat or steps aside for it.
const sides=[[770,531],[800,494],[850,553],[940,510],[1040,622],[1060,530],[1180,665],[1170,562]].map(spotAt)
// The far end of the platform. The way there leads past the front post of the shelter.
const end=spotAt([497,430]),post=[640,469]
// Where the stones are free: between the grass and the shelter behind and the edge before.
const back=[[640,458],[700,464],[800,490],[850,497],[944,507],[1009,515],[1143,541],[1280,583],[1360,606]],brink=[[560,474],[581,480],[760,540],[904,590],[1029,636],[1160,680],[1360,752]]
const high=(points,x)=>{let i=1;while(i<points.length-1&&points[i][0]<x)i++;const [a,b]=[points[i-1],points[i]];return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))}
const floor=(x,y)=>y>high(back,x)+2&&y<high(brink,x)-7
const roads=new WeakMap()
// The ways from one place to another: the two legs of it in either order.
function ways2(a,b){
  if(!roads.has(a))roads.set(a,new Map())
  const known=roads.get(a)
  if(!known.has(b)){
    if(a===end||b===end)known.set(b,[{...way([[a.x,a.y],post,[b.x,b.y]],platform.top,size),far:true}])
    else{
      const p=[a.x,a.y],q=[b.x,b.y],one=legs(p,q),two=one.length>1?[[a.x+b.x-one[0][0],a.y+b.y-one[0][1]],q]:null
      const all=[one,two].filter(Boolean).map(bends=>way([p,q],platform.top,size,[p,...bends]))
      const good=all.filter(road=>{for(let d=0;d<=road.length;d+=12){const {x,y}=road.at(d);if(!floor(x,y))return false}return true})
      known.set(b,good.length?good:all.slice(0,1))
    }
  }
  return known.get(b)
}
// A part of a way.
const cut=(road,from,to)=>({length:to-from,first:road.at(from).turn,last:road.at(to).turn,at:done=>road.at(from+clamp(done,0,to-from))})
const near=(a,b)=>{const s=(a.scale+b[2])/2;const x=(a.x-b[0])/(54*s),y=(a.y-b[1])/(23*s);return Math.sqrt(x*x+y*y)}
const night=hour=>hour>20.8||hour<5.4
// The cat at a moment, looked up four times a second.
const beat=.25
function cat(m,settings,n){
  m.cats??=new Map()
  if(!m.cats.has(n))m.cats.set(n,catAt(n*beat,m.clock,settings))
  return m.cats.get(n)
}
// Seconds from now until the cat comes too near to one who stays here, up to "length".
function free(m,settings,length){
  for(let n=Math.ceil(m.now/beat),t;(t=n*beat-m.now)<length;n++){const q=cat(m,settings,n);if(q&&near(m.at,q)<1)return t}
  return length
}
// The nearest that the cat comes on such a way and for "stay" seconds after it; it stops looking below "least".
function room(m,settings,{to,all,spot},stay,least=0){
  let most=9
  for(let n=Math.ceil(m.now/beat),long=all+(to.hides?0:stay),t;(t=n*beat-m.now)<long;n++){
    const q=cat(m,settings,n)
    if(q)most=Math.min(most,near(spot(t),q))
    if(most<least)break
  }
  return most
}
// How it goes this time: strolling, brisk, with the nose on the ground, or at a trot when it is far.
function pace(dice,length,far,hurry){
  const x=dice(),some=(a,b)=>a+(b-a)*dice()
  if(length>300&&!far&&(hurry||x<.62)){const speed=some(104,136);return {gait:steps.trot,speed,wide:18.3,lift:3.85,quick:true}}
  if(x>.86&&!hurry)return {gait:steps.walk,speed:some(34,42),wide:19,lift:3,nose:true}
  const speed=hurry?some(60,70):some(44,68)
  return {gait:steps.walk,speed,wide:12+speed*.13,lift:3.15}
}
// One way of getting somewhere: its steps, how long it takes, and where it is after so many seconds.
// other: in the other order of the legs; via: by another place; wait: seconds before it starts; plain: without a stop.
function tour(m,dice,to,{other=0,via,wait=0,plain=false,hurry=false}={}){
  const list=[],some=(a,b)=>a+(b-a)*dice()
  let at=m.at,turn=m.turn,all=0
  const add=(...step)=>{list.push([all,...step]);all+=step[1]+step[2]}
  const face=to=>{const sweep=ways(turn,to);if(Math.abs(sweep)>1)add('stand',0,.3+Math.abs(sweep)/96,'turn',{at,from:turn,turn:turn+sweep});turn=to}
  if(!at.hides)add('stand',.7,(hurry?.2:some(.2,1))+wait,'look',{at,turn})
  for(const goal of via?[via,to]:[to]){
    const roads=ways2(at,goal),road=roads[other%roads.length],how=pace(dice,road.length,road.far,hurry)
    at.hides?turn=axis(road.first):face(axis(road.first))
    let from=0
    const go=(until,at2)=>{const one=from||until<road.length?cut(road,from,until):road;add('stand',0,lasting(one.length,how.speed),'walk',{road:one,pace:how,at:at2,turn:one.last});at=at2;turn=axis(one.last);from=until}
    if(!plain&&road.length>150&&dice()<(how.quick?.2:.5)){
      // It stops on a straight piece, looks or sniffs, and goes on.
      const d=road.length*some(.3,.72),spot=road.at(d)
      if(road.at(d-30).turn===spot.turn&&road.at(d+30).turn===spot.turn){
        go(d,{x:spot.x,y:spot.y,scale:spot.scale,lean:0})
        const x=dice();x<.45?add('stand',.3,some(1,2.6),'look',{at,turn}):x<.85?add('stand',.3,some(1.4,3),'sniff',{at,turn}):add('stand',.3,some(2,3.4),'point',{at,turn})
      }
    }
    go(road.length,goal)
  }
  // Then it shows us its face, not always from the same side.
  if(!to.hides){
    const seen=to===end?[22.5]:[22.5,45,67.5,112.5,135,157.5].sort((a,b)=>Math.abs(ways(turn,a))-Math.abs(ways(turn,b)))
    face(seen[dice()<.6||seen.length<2?0:1])
  }
  return {to,turn,all,steps:list.map(one=>one.slice(1)),spot(t){let i=list.length-1;while(i&&list[i][0]>t)i--;const [start,,,,act,data]=list[i];return where({act,data},t-start)}}
}
const mixed=(dice,list)=>list.map(one=>[dice(),one]).sort((a,b)=>a[0]-b[0]).map(one=>one[1])
// A way to one of these places that does not meet the cat, with "stay" quiet seconds after it. When none is
// free now, it waits a little for one, as long as it can stay where it is ("calm"), or goes round.
function search(m,settings,dice,list,stay,calm,left=1e9){
  const goals=mixed(dice,list.filter(to=>to!==m.at)),good=one=>one.all<left&&room(m,settings,one,stay,1.15)>=1.15?one:null
  for(const to of goals){const one=good(tour(m,dice,to,{other:dice()<.5?0:1}));if(one)return one}
  for(let wait=0;wait<Math.min(24,calm);wait+=wait<6?1.5:3)for(const to of goals)for(const other of [0,1]){const one=good(tour(m,dice,to,{other,wait,plain:true,hurry:true}));if(one)return one}
  for(const wait of [0,3,7])if(wait<calm)for(const via of [...mixed(dice,places),...mixed(dice,sides)])if(via!==m.at)for(const to of goals.slice(0,3))if(via!==to)for(const other of [0,1]){const one=good(tour(m,dice,to,{via,other,wait,plain:true,hurry:true}));if(one)return one}
  return null
}
// None is free: the one that keeps the farthest from the cat.
function widest(m,settings,dice,list,calm,left=1e9){
  let best,most=-1
  for(const wait of [0,2,5])if(!wait||wait<calm)for(const via of [undefined,...places,...sides])for(const to of list)if(to!==m.at&&via!==m.at&&via!==to)for(const other of [0,1]){
    const one=tour(m,dice,to,{via,other,wait,plain:true,hurry:true})
    if(best&&one.all>left)continue
    const least=room(m,settings,one,10,most)
    if(least>most){most=least;best=one}
    if(most>=1.15)return best
  }
  return best
}
// The far end is narrow, nobody can step aside there: does the cat stay away from it until the dog is back?
function alone(m,settings){
  for(let t=0;t<75;t+=1){const q=cat(m,settings,Math.round((m.now+t)/beat));if(q&&q[0]<690)return false}
  return true
}
// Poses that are left and reached only by another one.
const by={curl:'down',flat:'down',scratch:'sit',bow:'stand',stretch:'stand'}
function hands(add,m){
  const next=(pose,move,stay,act)=>{add(pose,move,stay,act,here(m));m.pose=pose}
  const to=pose=>{
    if(m.pose!==pose&&by[m.pose])next(by[m.pose],by[m.pose]==='down'?1.3:.7,.4,by[m.pose]==='down'?'rest':'look')
    if(m.pose!==pose&&by[pose]&&m.pose!==by[pose])next(by[pose],1.1,.4,'look')
  }
  return {next,to,
    go(one){to('stand');for(const step of one.steps)add(...step);m.at=one.to;m.turn=one.turn;m.pose='stand';m.done=0},
    face(turn){if(Math.abs(ways(m.turn,turn))<1)return;to('stand');if(m.pose!=='stand')next('stand',.8,.2,'look');const sweep=ways(m.turn,turn);add('stand',0,.3+Math.abs(sweep)/96,'turn',{at:m.at,from:m.turn,turn:m.turn+sweep});m.turn=turn}}
}
function plan(add,dice,hour,m,settings){
  const some=(a,b)=>a+(b-a)*dice(),dark=night(hour),{next,to,go,face}=hands(add,m)
  if(!m.at){m.at=exits[0];m.turn=0;m.pose='stand';m.past=[];m.done=0}
  if(m.at.hides){
    next('stand',0,m.been?some(9,58):some(1,14),'away')
    if(!welcome(settings,'shiba',m.time))return
    m.at=exits[dice()<.7?0:1]
    const one=search(m,settings,dice,dark?[shelter]:places,12,0)
    if(one){m.been=true;go(one)}
    return
  }
  const calm=free(m,settings,dark?320:70),leave=()=>go(search(m,settings,dice,places,10,calm)||search(m,settings,dice,[...exits,shelter],10,calm)||widest(m,settings,dice,[...places,...sides,exits[0]],calm))
  // The cat wants to come here: it makes room before.
  if(calm<18){leave();return}
  const until=m.now+calm,left=calm-15,stay=(a,b)=>Math.min(some(a,b),left)
  if(m.at===shelter){
    if(!dark){leave();return}
    const x=dice()
    next('down',1.4,stay(3,8),'rest')
    if(calm>90){
      if(x<.4)to('flat'),next('flat',1.2,some(5,14),'doze'),next('down',1,1.2,'rest')
      next('curl',1.8,Math.min(some(90,240),until-m.now-34),'sleep');next('down',1.8,3.2,'wake')
      if(dice()<.6)next('down',.2,3.2,'yawn')
      next('stand',1.2,.4,'look');dice()<.5?next('stretch',1.3,2,'stretch'):next('stand',.2,1.9,'shake')
    }
    if(dice()<.35)leave()
    return
  }
  if(dark){const one=search(m,settings,dice,[shelter],20,calm);one?go(one):next('sit',1,stay(3,8),'look');return}
  // At the end of the platform it looks down the track for a while and comes back.
  if(m.at===end&&m.done>1){leave();return}
  if(m.at!==end&&m.done&&!(m.now-m.toured<240)&&alone(m,settings)){const one=search(m,settings,dice,[end],24,0);if(one){m.toured=m.now;go(one);return}}
  const low=m.pose==='down'||m.pose==='sit',warm=hour>9&&hour<17.4,eve=hour>16.6
  // What it likes to do now: [share, act, seconds that it needs].
  const list=[[3,'look',4],[warm?2.6:1,'pant',7],[eve||m.at===end?6:2.4,'wait',11],[2.2,'rest',12],[1.3,'doze',16],[m.done?1.3:5,'sniff',4],[low?1:.3,'yawn',4],[m.past[0]==='rest'||m.past[0]==='doze'?3:.4,'shake',4],
    [m.past[0]==='rest'||m.past[0]==='doze'?2.4:.2,'stretch',5],[.8,'scratch',6],[.7,'tilt',6],[.8,'point',6],[.7,'lick',2],[.35,'bark',4],[.4,'play',7],[m.past.includes('chase')?0:.16,'chase',8],[m.at===end?0:m.done*1.6,'go',0]]
  const what=choose(dice,list.filter(one=>one[2]<=left),m.past)
  m.past=[what,...m.past].slice(0,3);m.done++
  const settled=()=>low?m.pose:dice()<.8?'sit':'down'
  if(what==='go')leave()
  else if(what==='look'){const pose=dice()<.25?'stand':settled();next(pose,1,stay(2.5,9),'look')}
  else if(what==='pant'){const pose=settled();next(pose,1.1,stay(5,16),'pant')}
  else if(what==='wait'){if(m.turn>45)face(rest);next('sit',1,stay(6,18)-1.4,'wait')}
  else if(what==='rest')next('down',1.3,stay(9,26)-1.3,'rest')
  else if(what==='doze'){if(m.pose!=='down')next('down',1.3,some(1,3),'rest');next('flat',1.3,Math.min(some(9,28),left-6),'doze');next('down',1.1,some(.6,1.6),'look')}
  else if(what==='sniff')to('stand'),next('stand',.8,stay(1.8,3.6),'sniff')
  else if(what==='yawn')next(settled(),.9,3.1,'yawn')
  else if(what==='shake'){if(m.pose!=='stand')next('stand',1,.3,'look');next('stand',.2,some(1.6,2),'shake')}
  else if(what==='stretch'){next('stretch',1.3,2,'stretch');next('stand',.8,.5,'look')}
  else if(what==='scratch'){to('scratch');next('scratch',.82,some(1.48,3.08),'scratch');next('sit',.74,some(.46,1.46),'look')}
  else if(what==='tilt')next('sit',.9,4.2,'tilt')
  else if(what==='point'){if(m.pose!=='stand')next('stand',1,.2,'look');next('stand',.2,some(2.4,4.4),'point')}
  else if(what==='lick')next(m.pose==='flat'?'down':m.pose,.3,1.5,'lick')
  else if(what==='bark'){if(m.pose!=='stand')next('stand',1,.2,'look');next('stand',.2,some(1.5,2),'bark')}
  else if(what==='play'){if(m.pose!=='stand')next('stand',1,.2,'look');next('bow',.7,some(2.2,3.6),'play');next('stand',.7,some(.3,1),'look')}
  else if(what==='chase'){
    if(m.pose!=='stand')next('stand',1,.2,'look')
    const rounds=dice()<.6?1:2,side=dice()<.5?-1:1
    add('stand',0,.7+rounds*2.3,'chase',{at:m.at,from:m.turn,turn:m.turn+360*rounds*side})
    next('stand',.2,some(.6,1.4),'look')
  }
}
const close={time:78,whole:['walk','turn','shake','yawn','stretch','scratch','tilt','lick','bark','play','chase'],plan(add,dice,last,m,settings){
  m.at=last.data.at;m.turn=ways(0,axis(last.data.turn));m.pose=last.pose
  const {next,go}=hands(add,m)
  // It goes when the cat is out of the way, and steps aside until then.
  while(!m.at.hides){
    const calm=free(m,settings,40),left=m.end-m.now-1.2,out=search(m,settings,dice,exits,0,calm,left)
    if(out)go(out)
    else if(left<20)go(widest(m,settings,dice,exits,calm,left))
    else if(calm<8)go(search(m,settings,dice,places,5,calm,left-18)||widest(m,settings,dice,[...places,...sides,exits[0]],calm,left))
    else next(m.pose==='sit'?'sit':'stand',.8,Math.min(2.4,calm-7),'look')
  }
  add('stand',0,1,'away',here(m))
}}
const at=life(401,plan,{close})
// Where it is: x, y, pixels for a centimetre. Nothing while it is away.
export function shibaAt(time,clock,settings){
  const {step,time:t}=at(time,clock,settings)
  if(step.act==='away')return null
  const {x,y,scale}=where(step,t);return [x,y,scale]
}
// Rotate the neck from the breast instead of sliding the head down through
// the shoulders. The tip of the nose skims the stones in little sweeps.
function scent(p,q,time,weight){
  const sniff=Math.sin(time*23+.7*Math.sin(time*4)),sweep=Math.sin(time*2.7+.6*Math.sin(time*1.6))
  const angle=(1.74+.016*sniff)*weight,side=.22*sweep*weight
  p.chest[1]-=2.8*weight;p.mid[1]-=1.1*weight
  for(const key of ['neck','head']){
    const j=p[key],f=j[0]-q.chest[0],u=j[1]-q.chest[1],reach=f*Math.cos(angle)+u*Math.sin(angle)
    j[0]=p.chest[0]+reach*Math.cos(side)
    j[1]=p.chest[1]+u*Math.cos(angle)-f*Math.sin(angle)
    j[2]+=reach*Math.sin(side)
  }
  p.look[1]-=(46+sniff*1.6)*weight;p.look[0]+=sweep*16*weight;p.ears[2]+=.19*weight
}

// A wag rocks the whole curl at the sacrum. The tip lags behind the base.
// Keep each link at its own length even when the tail unrolls for sleep.
const tailLengths=[7.8,8.2,8.4,7.6,5.9]
function follow(p,q,wag,spring=0){
  const base=p.tail0
  for(let i=0;i<3;i++)base[i]+=p.hip[i]-q.hip[i]
  let prev=base
  for(let i=1;i<=5;i++){
    const a=q['tail'+(i-1)],b=q['tail'+i],j=p['tail'+i]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const sway=wag((i-1)*.018)
    const roll=sway*(.47-i*.048),pitch=sway*.12+spring*(.4+i*.12)
    const up=y*Math.cos(roll)-z*Math.sin(roll),side=z*Math.cos(roll)+y*Math.sin(roll)
    const f=x*Math.cos(pitch)+up*Math.sin(pitch),u=up*Math.cos(pitch)-x*Math.sin(pitch)
    const length=tailLengths[i-1],dy=Math.max(b[3]-prev[1],u*length/Math.hypot(f,u,side))
    const k=Math.sqrt(Math.max(0,length*length-dy*dy))/(Math.hypot(f,side)||1)
    j[0]=prev[0]+f*k;j[1]=prev[1]+dy;j[2]=prev[2]+side*k
    prev=j
  }
}
function neck(p){
  // Keep the head moving in an arc as it tucks against the breast.
  for(const [a,b,short,long] of [[p.chest,p.neck,7.2,11.4],[p.neck,p.head,7.8,10.4]]){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    if(l>long||l<short)for(let i=0;i<3;i++)b[i]=a[i]+(b[i]-a[i])*clamp(l,short,long)/l
  }
}
const scratching={ruff:[-4.48,-.28,8.32],foot:3.95,ankle:6.9,swing:6.1}
const q={},trunk=['hip','mid','chest','neck','head']
// The body at a moment: t seconds after the beginning of a step. Gives where it is.
export function moment(p,look,step,before,t,time){
  const {act,move,length,data,start}=step,walks=act==='walk',turns=act==='turn'||act==='chase'
  const from=poses[before.pose],target=poses[step.pose],progress=move?clamp(t/move):1
  between(p,from,target,key=>ease((progress-(late[key]??.1))/.7))
  if(from!==target&&progress<1)transfer(p,from,target,progress,poses)
  const u=t-move,stay=length-move,on=ease(clamp(Math.min(u/.6,(stay-u)/.6))),add=(key,i,v)=>{p[key][i]+=v},asked=n=>chance(Math.floor(start*24),n,461)
  between(q,p,p,0)
  const asleep=act==='sleep'?ease((t-move*.6)/4):before.act==='sleep'?1-ease(t/1.2):0,going=walks||turns?ease(t/.4)*ease((length-t)/.4):0
  // Blend two continuous rhythms. Changing the frequency of a clock that
  // has been running for hours would make the first pant jump randomly.
  const hot=act==='pant'?on:walks&&data.pace.quick?ease(t/.8)*ease((length-t)/.6):0
  const pant=time*15+.8*Math.sin(time*2),quiet=time*2.15+.36*Math.sin(time*.96)
  const breath=mix(mix(Math.sin(quiet),Math.sin(time*1.57),asleep),Math.sin(pant),hot)
  const rise=breath*mix(mix(.4,.68,asleep),.25,hot)
  add('mid',3,rise*.68);add('chest',3,rise);add('mid',1,rise*.28);add('chest',1,rise*.43)
  add('neck',1,rise*.55);add('head',1,rise*(.58-.5*asleep))
  let wag=()=>0,spring=0
  if(act==='sleep'){
    const twitch=sometimes(time,23,.9,407,.52)
    if(twitch>=0){
      const dream=hold(twitch,0,.12,.28,.9)*on
      spring=.095*dream*Math.sin(twitch*14)
      add('ears',0,-.8*dream)
    }
  }
  look.pant=hot;look.lick=0
  // The lids open more slowly than they close. Carry them through waking
  // and dozing rather than resetting them on the first frame of a new act.
  let open=1
  const blink=sometimes(time,3.9,.31,421,.85)
  if(blink>=0)open=1-hold(blink,0,.085,.13,.31)
  if(act==='rest')open*=mix(1,.6+.26*Math.sin(time*.83),on)
  if(act==='doze'){
    const peep=sometimes(u,9,2.4,Math.floor(start),.6)
    open*=mix(1,peep>=0?.55*hold(peep,0,.4,1.6,2.2)*on:0,ease(progress))
  }
  if(before.act==='doze')open*=ease(t/.65)
  if(act==='wake')open*=ease((t-.35)/1.8)
  if(act==='stretch'||act==='sleep')open*=1-ease(progress)
  if(before.act==='stretch')open*=ease(t/.45)
  for(const i of [0,1]){
    p.eyes[i]*=open
    const e=sometimes(time+i*2.1,5.3,.8,431+i,.8)
    if(e>=0)add('ears',i,(hold(e,0,.1,.23,.55)-.28*hold(e,.24,.46,.54,.8))*(1-asleep*.65))
  }
  if(hot>0){
    p.mouth[0]=hot*(.54+.105*Math.sin(pant));p.mouth[1]=hot*(.84+.13*Math.sin(pant-.85))
    add('look',1,.9*hot*Math.sin(pant-.6));add('ears',2,hot*.18)
  }
  let fold=0,stroke=0,away=0
  const gaze=(yaw,pitch,roll=0)=>{add('look',0,yaw*on);add('look',1,pitch*on);add('look',2,roll*on)}
  if(act==='look'||act==='rest'||act==='wake'||act==='pant'){
    // To one side more than to the other, each time anew.
    const a=act==='rest'?.4:act==='pant'?.75:1,to=mix(-14,22,asked(1))
    gaze(glance(time,4.7,441,0)*40*a+to*a,glance(time,4.7,441,1)*8*a,glance(time,4.7,441,2)*5*a)
    // Ears swivel and eyes acquire the target just before the head follows.
    const lead=glance(time+.14,4.7,441,0,.17),lag=glance(time,4.7,441,0)
    p.eyes[2]=clamp(lead-lag+.27*lead,-1,1)*on
    p.eyes[3]=glance(time+.1,4.7,441,1,.2)*.5*on
    add('ears',0,.6*lead*on);add('ears',1,-.6*lead*on)
    add('look',1,Math.sin(quiet-.4)*1.3*a*on)
    add('look',2,Math.sin(time*1.2)*1.7*a*on)
    // It is glad when it looks at us.
    wag=d=>Math.max(0,lag)*on*Math.sin((time-d)*11)*(act==='rest'?.3:.8)
  }
  if(act==='look'||act==='wait'||act==='pant'){
    // A small shift of weight across the planted front paws.
    const lean=glance(time,6.1,447,0,1.25)*on
    add('chest',2,lean*.86);add('mid',2,lean*.35);add('neck',2,lean);add('head',2,lean*1.17)
  }
  if(act==='wait'){
    // Down the track, where the trains came from. Now and then it asks us.
    const ask=sometimes(u,17,4,Math.floor(start),.7),back=ask>=0?hold(ask,0,.75,2.9,3.9):0
    gaze(mix(-34-data.turn+rest-p.look[0]+glance(time,8,451,0,.9)*8,34,back),mix(3+glance(time,8,451,1,.9)*3,2,back))
    wag=d=>back*Math.sin((time-d)*11)*.8;add('ears',0,.3*on);add('ears',1,.3*on)
  }
  if(act==='tilt'){
    // What was that? The head goes to one side, then to the other.
    const a=hold(u,.2,.45,1.6,1.85),b=hold(u,1.7,1.95,stay-.7,stay-.4)
    gaze(26,4);add('look',2,(a-b)*19);add('ears',0,.6*on);add('ears',1,.6*on)
  }
  if(act==='scratch'){
    // The leg leads, the ear and head give a little on contact.
    const beat=u*25+.65*Math.sin(u*4.2)
    const work=hold(u,0,.22,stay-.3,stay)*(1-.72*hold(u,1.1,1.3,1.42,1.59))
    stroke=Math.sin(beat)*work
    away=Math.max(0,Math.cos(beat))**1.5*work
    const nod=Math.sin(beat-.8)*work
    add('head',0,-.35*nod);add('head',1,.23*nod);add('look',2,1.45*nod);add('ears',0,-.31*nod)
    add('neck',2,.24*stroke);add('chest',2,-.18*stroke)
    p.mouth[0]=.24*on
  }
  const nose=act==='sniff'?on:walks&&data.pace.nose?ease(t/.8)*ease((length-t)/.8):0
  if(nose){scent(p,q,time,nose);wag=d=>Math.sin((time-d)*5)*.35*nose}
  if(act==='stretch'){
    // Load the pads, lengthen the back, then release the ribs before
    // lifting the shoulders. The chin lifts to clear the paws in a yawn.
    const draw=hold(u,0,.66,1.04,stay),y=hold(u,.29,.86,1.16,stay-.16)
    add('hip',0,-1.35*draw);add('hip',1,.6*draw)
    add('mid',0,-1.15*draw);add('mid',1,-.82*draw)
    add('chest',0,-1.05*draw);add('chest',1,-1.28*draw)
    add('neck',0,-.55*draw);add('neck',1,-1.2*draw+1.6*y)
    add('head',1,-1.4*draw+3.1*y);add('look',1,17*y)
    p.mouth[0]=.73*y;p.mouth[1]=.43*y
    wag=d=>Math.sin((time-d)*5)*.24*draw
  }
  if(act==='yawn'){
    const y=hold(u,.25,.95,1.7,2.4),lick=hold(u,2.35,2.5,2.6,2.8)
    p.mouth[0]=y+.2*lick;p.mouth[1]=.55*y;look.lick=lick;add('look',1,y*19);add('head',1,y*1.1);add('ears',2,y*.55);p.eyes[0]*=1-hold(u,.2,.7,2,2.8);p.eyes[1]=p.eyes[0]
  }
  if(act==='lick'){
    const l=hold(u,.1,.28,.36,.54)+hold(u,.62,.8,.88,1.06)
    p.mouth[0]=.15*l;look.lick=l;add('look',1,4*l);add('head',1,.3*l)
  }
  if(act==='doze'){add('head',1,Math.sin(time*1.9)*.18*on);add('look',0,glance(time,8,471,0,1.4)*5*on)}
  if(act==='shake'){
    // It begins at the nose, runs through the body and ends in the tail.
    const wave=d=>{const a=u-d;return a<0?0:Math.sin(a*22)*ease(a/.34)*(1-ease((u-stay+.85-d*1.3)/.4))},low=ease(u/.3)*ease((stay-u)/.4)
    add('look',2,wave(0)*25);add('head',2,wave(0)*1.5);add('neck',2,wave(.06)*1.7);add('chest',2,wave(.13)*1.7);add('mid',2,wave(.2)*2);add('hip',2,wave(.28)*1.9)
    for(const i of [0,1])add('ears',i,wave(.05)*(i?-1:1)*1.3);add('ears',2,.45*Math.abs(wave(.05))+.15*low)
    wag=d=>.66*wave(.34+d);spring=.16*wave(.4)
    for(const [key,v] of [['head',-6],['neck',-3.4],['chest',-1.6],['mid',-1.2],['hip',-1.2]])add(key,1,v*low)
    add('head',0,2.4*low);add('look',1,-12*low);p.eyes[0]*=1-.8*low;p.eyes[1]=p.eyes[0]
  }
  if(act==='bark'){
    // Two or three short jolts, the ears ahead.
    const count=stay>1.75?3:2
    let j=0,say=0
    for(let i=0;i<count;i++){const v=u-.3-i*(.44+.06*asked(i));j+=hold(v,0,.14,.17,.36);say+=hold(v,0,.13,.2,.34)}
    p.mouth[0]=.72*say;p.mouth[1]=.18*say
    add('head',0,2.2*j);add('head',1,1.6*j);add('neck',0,1.2*j);add('neck',1,1.2*j);add('chest',0,.9*j);add('chest',1,.9*j);add('hip',1,-.5*j);add('mid',1,.2*j);add('look',1,10*j-2*on)
    add('look',0,mix(-10,12,asked(7))*on);add('ears',0,.7*on);add('ears',1,-.7*on);wag=d=>Math.sin((time-d)*9)*.3*on
  }
  if(act==='point'){
    // One fore paw in the air: it listens and does not move.
    const r=hold(u,.13,.55,stay-.55,stay-.14),lean=hold(u,0,.36,stay-.35,stay)
    add('pawN',1,8.6*r);add('pawN',0,4.2*r);fold=.95*r
    add('chest',2,-2.1*lean);add('mid',2,-1.2*lean);add('neck',2,-1.6*lean);add('head',2,-1.1*lean);add('chest',0,.5*r);add('head',0,1.2*r);add('head',1,.8*r)
    gaze(mix(-16,14,asked(3))+glance(time,2.6,481,0,.16)*14,3);add('ears',0,.6*on);add('ears',1,-.6*on)
  }
  if(act==='play'){
    // The chest is down, the rump up: come on! Small bounces of the fore legs.
    const a=u%1.5,hop=hold(a,.3,.46,.5,.68)*on+hold(a,.68,.84,.88,1.06)*on,side=-Math.sin(u*Math.PI/1.5)
    add('chest',1,3*hop);add('neck',1,3.8*hop+1.6*on);add('mid',1,1.4*hop);add('head',1,4.4*hop+2.6*on);add('look',1,9*on);add('look',2,side*7*on*(1-hop));add('look',0,10*on)
    const push=hold(a,.15,.25,.27,.39)+hold(a,.53,.63,.66,.78)
    add('chest',1,-1.7*push*on);add('head',1,-1.25*push*on)
    add('pawN',1,1.7*hop);add('pawF',1,1.7*hop);spring=-.16*hop
    wag=d=>Math.sin((time-d)*15)*1.15*on;p.mouth[0]=.5*on;p.mouth[1]=.5*on;add('ears',2,.12*on)
  }
  if(from!==target&&u>0&&u<1.2&&move>.6){const dip=Math.exp(-4.5*u)*Math.sin(9*u);for(const key of trunk)add(key,1,-dip*.9)}
  if(walks){const w=ease(t/.6)*ease((length-t)/.5)*(1-nose);add('look',0,glance(time,2.9,414,0)*12*w);add('look',1,(glance(time,2.9,414,1)*5-2)*w)}
  if(!walks&&!turns){
    // Turn about the base of the skull, taking the neck and upper chest along.
    const yaw=(p.look[0]-q.look[0])*Math.PI/180
    add('head',0,4*(Math.cos(yaw)-1));add('head',2,5*Math.sin(yaw))
    add('neck',2,2.6*Math.sin(yaw));add('chest',2,.75*Math.sin(yaw))
    if(target===scratch||from===scratch){
      const lift=ease(((target===scratch?progress:1-progress)-.15)/.78)
      neck(p)
      scratchFoot(p,sit,lift,stroke,away,scratching)
      // The leg solver takes the two distal directions from the pose.
      for(const key of ['toeN','heelN','hockN'])for(let i=0;i<3;i++)q[key][i]=p[key][i]
    }
    const share=mirrorShare(data.turn)
    handed(p,data.turn,rest,share)
    handed(q,data.turn,rest,share)
    neck(p)
    follow(p,q,d=>wag(d)*(1-2*share),spring)
    brace(p,q,fold,share)
    return data.at
  }
  // On its way.
  const s=clamp(t/length),sweep=turns?data.turn-data.from:0,chase=act==='chase',body=s=>mix(s,ease(s),chase?.3:.7)
  const done=walks?covered(t,data.road.length,data.pace.speed):body(s),here2=walks?data.road.at(done):{...data.at,turn:data.from+sweep*done}
  const gait=walks?data.pace.gait:steps.pivot,rounds=Math.max(1,walks?Math.round(length*data.pace.speed*gait.duty/data.pace.wide):Math.ceil(Math.abs(sweep)/(chase?32:28)))
  const long=period(gait,rounds,length),phase=t/long,handy=chase?()=>mirrorShare(data.from):undefined
  handed(p,here2.turn,rest,handy?.())
  handed(q,here2.turn,rest,handy?.())
  const swing=(d,k)=>Math.cos((phase-d)*Math.PI*2*k)*going
  if(gait===steps.trot){
    // A diagonal pair leaves the stones just before the other lands.
    // At the apex, acceleration is gravity in centimetres per second squared.
    const bounce=Math.min(gait.bounce,981*(long/(4*Math.PI))**2)
    for(const key of trunk)add(key,1,(swing(.03,2)*bounce-going)*(key==='head'?.55:1))
  }
  else{
    // Each girdle crests as its supporting foot passes underneath.
    // The spine rolls toward the stance side before the toes leave.
    const lag=gait.order[1],crest=(1-gait.duty)/2
    const rear=swing(crest,2)*gait.bounce,front=swing(crest+lag,2)*gait.bounce
    add('hip',1,rear-.53*going);add('chest',1,front-.5*going);add('mid',1,(rear+front)*.4-.45*going)
    add('neck',1,front*.62-.28*going);add('head',1,-swing(crest+lag+.04,2)*.34)
    const side=turns&&sweep>0?1:-1
    add('hip',2,side*swing(crest-.04,1)*.86);add('mid',2,side*swing(crest+lag*.45,1)*.46)
    add('chest',2,side*swing(crest+lag-.04,1)*.74)
  }
  if(walks){
    // The head knows the way first.
    p.look[0]+=ways(here2.turn,data.road.at(Math.min(data.road.length,done+30)).turn)*.7*going
    const sniffWag=wag
    wag=d=>sniffWag(d)+swing(.25+d/long,1)*.35
    spring=swing(.17,2)*(gait===steps.trot?.15:.07)
    add('look',1,swing(.14,2)*(gait===steps.trot?2:1))
    add('ears',2,(going+swing(.23,2))*.065)
  }else{
    if(!chase){
      const lead=clamp(data.from+sweep*ease(s*1.9)-here2.turn,-68,68)
      p.look[0]+=lead
      add('head',2,5*Math.sin(lead*Math.PI/180));add('neck',2,2.1*Math.sin(lead*Math.PI/180))
    }
    if(chase){
      // Bent like a bow, the nose after the tail.
      const c=Math.sign(sweep)*ease(t/.55)*ease((length-t)/.7)
      for(const [key,v] of [['head',10],['neck',5.4],['chest',1.8],['mid',-.6],['hip',1.6]])add(key,2,v*c)
      add('head',0,-4*Math.abs(c));add('head',1,-3*Math.abs(c));p.look[0]+=78*c;p.mouth[0]=.45*Math.abs(c)
      wag=()=>.85*c;spring=.26*Math.abs(c)
    }
  }
  neck(p)
  follow(p,q,wag,spring)
  tread(p,q,stand,{at:walks?data.road.at:d=>({...data.at,turn:data.from+sweep*d}),gone:walks?t=>covered(t,data.road.length,data.pace.speed):t=>body(clamp(t/length)),length:walks?data.road.length:1,rounds,long,gait,lift:walks?data.pace.lift:3,handy},t,here2)
  return here2
}
export function shiba(){
  const p={},look={wide:.6,shine:0,lick:0,pant:0},out={x:0,y:0,scale:1,level:platform.top,rate:12,pose:p,look,now:1},lively=['walk','turn','chase','scratch','shake','bark','play','stretch','pant','lick','sniff']
  return {name:'shiba',from:1,box:[-49,-68,54,13],size:3.05,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act}=step
      if(act==='away')return null
      const {x,y,scale}=moment(p,look,step,before,t,time)
      out.x=x;out.y=y;out.scale=scale;out.act=act
      out.trot=act==='walk'&&step.data.pace.gait===steps.trot
      look.wide=mix(1,.6,values.sunUp);look.shine=1-ease(values.sunUp*3)
      out.rate=lively.includes(act)||t<step.move?24:act==='sleep'&&t>step.move+4?6:12
      out.now=shade(out,values)
      return out
    },
    draw(b,{pose,look},sun){drawShiba(b,pose,sun,look)}}
}
