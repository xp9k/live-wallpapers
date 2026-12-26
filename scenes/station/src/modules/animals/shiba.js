import {painter,under,curve,closed,blob,stroke,oval,flesh,outline,inked,lit,shaded,deep,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes} from './body.js'
import {life,travel,glance,welcome} from './life.js'
import {way,lasting,turning,place,here,face,go,open,where,carry,axis,shade,gaits} from './way.js'
import {catAt} from './cat.js'
import {platform} from '../layout.js'

// A black and tan shiba inu: a compact dog with a fox's face, a ring for a tail and a good temper.
const black='#4a403d',saddle='#3b3331',sheen='#695c56',tan='#d08a4b',cream='#f4e8d3',ink='#1f1513',dark='#1a100e',iris='#6b3d20',tongue='#e58f88',mouthy='#6e2f2f'

// Poses. The dog looks to the left; N is the side at the viewer, F the far side.
const stand={
  turn:[22.5],hip:[-14,30.4,0,8.3],mid:[0,30,0,8.3],chest:[12.5,29.4,0,9.4],neck:[18.6,38.4,0,7.9],
  thighN:[-14.5,26.5,4,8],kneeN:[-9.5,18.6,5.2,4.9],hockN:[-18.6,11.2,5.2,2.9],heelN:[-17.4,4.4,5.2,2.7],toeN:[-13.8,2.8,5.2,3.2],
  thighF:[-13,26.5,-4,7.6],kneeF:[-7.6,18.6,-5,4.8],hockF:[-16.4,11.2,-5,2.9],heelF:[-15.2,4.4,-5,2.7],toeF:[-11.6,2.8,-5,3.2],
  shoulderN:[12,26.5,4.2,6.6],elbowN:[10.6,18.4,4.8,3.9],wristN:[11.4,7.6,4.8,2.8],pawN:[13,2.8,4.8,3.3],
  shoulderF:[13.6,26.5,-4.2,6.2],elbowF:[12.8,18.4,-4.8,3.8],wristF:[13.6,7.6,-4.8,2.8],pawF:[15.2,2.8,-4.8,3.3],
  head:[22.6,47,0,1.1],look:[24,0,0],
  tail0:[-18.5,34.5,0,3.4],tail1:[-22.6,41,.4,3.9],tail2:[-19.4,48,1.6,4.2],tail3:[-11.6,48.6,3.4,4.2],tail4:[-8,42.6,5.8,3.7],tail5:[-11.6,38.4,7.6,1.8],
  eyes:[1,1,0,0],mouth:[0,0],ears:[0,0,0]}
const sit={...stand,
  turn:[22.5],hip:[-8.5,11.6,0,10.6],mid:[-4.6,21.4,0,9.6],chest:[3.8,30.4,0,9.4],neck:[8.4,39.8,0,7.9],
  thighN:[-4.6,10.6,6,8.6],kneeN:[4.4,9.8,8,5.2],hockN:[-4.4,3.6,8.2,3],heelN:[-1,2.9,8.6,2.8],toeN:[7,2.7,8.8,3.2],
  thighF:[-4.6,10.6,-6,8.4],kneeF:[4.4,9.8,-7.8,5],hockF:[-4.4,3.6,-8,3],heelF:[-1,2.9,-8.4,2.8],toeF:[7,2.7,-8.6,3.2],
  shoulderN:[5.2,26.4,4.2,6.4],elbowN:[5.6,17.6,4.8,4],wristN:[8.4,7.6,4.4,2.9],pawN:[10.2,2.8,4.4,3.3],
  shoulderF:[5.6,26.4,-4.2,6.2],elbowF:[6.4,17.6,-4.6,3.9],wristF:[9.4,7.6,-4,2.9],pawF:[11.4,2.8,-4,3.3],
  head:[12,49,0,1.1],look:[42,0,0],
  tail0:[-17.2,10,0,3.4],tail1:[-23,14.6,.6,3.9],tail2:[-22.8,22.4,2,4.2],tail3:[-15.6,25,4.2,4.1],tail4:[-11.4,19.6,7.4,3.6],tail5:[-14.6,15.2,9.4,1.8]}
const down={...sit,
  turn:[22.5],hip:[-14,11.4,0,10],mid:[-1,12,0,9.8],chest:[11.6,15,0,9.4],neck:[17.4,24,0,7.8],
  thighN:[-13,9.6,6,8.4],kneeN:[-3.8,6.8,8.8,5],hockN:[-10.5,3,9.6,2.9],heelN:[-7.4,2.8,10,2.7],toeN:[.6,2.7,10.2,3.1],
  thighF:[-13,9.6,-6,8.2],kneeF:[-3.8,6.8,-8.4,4.8],hockF:[-10.5,3,-9,2.9],heelF:[-7.4,2.8,-9.2,2.7],toeF:[.6,2.7,-9.4,3.1],
  shoulderN:[12,12.6,5,6.6],elbowN:[8.8,5.4,6.6,4],wristN:[19,3,5.6,2.9],pawN:[26,2.7,5,3.3],
  shoulderF:[12.6,12.6,-5,6.4],elbowF:[10.4,5.4,-6.2,4],wristF:[20.6,3,-4.8,2.9],pawF:[27.6,2.7,-4.2,3.3],
  head:[21,33,0,1.1],look:[38,0,0],
  tail0:[-22,12.6,0,3.4],tail1:[-27.4,17.4,.6,3.9],tail2:[-26.6,25,2,4.2],tail3:[-19,26.6,4.2,4.1],tail4:[-15.2,20.8,7.2,3.6],tail5:[-18.6,16.6,9.2,1.8]}
const curl={...down,
  turn:[8],hip:[-13,10.8,2,10],mid:[-1,12.6,-7,10.2],chest:[12,11.4,-3,9.6],neck:[17,10.4,5,7.6],
  thighN:[-12,9.6,7.6,8.6],kneeN:[-3,6.6,12,5.2],hockN:[-9,3,13,2.9],heelN:[-5.6,2.8,13.6,2.7],toeN:[2.4,2.7,14,3.1],
  shoulderN:[13,9.6,4,6.8],elbowN:[11,4.6,9,4],wristN:[9,3,14,2.9],pawN:[3.6,2.7,15.6,3.2],
  shoulderF:[13,11,-5,6.4],elbowF:[12,5.6,0,4],wristF:[14,3.4,8,2.9],pawF:[11,2.7,13,3.2],
  head:[12.4,9.8,13,1.1],look:[136,-12,10],
  tail0:[-21.4,8,3,3.4],tail1:[-22.6,4.8,11,3.9],tail2:[-16,4.4,18.6,4.2],tail3:[-7,4.6,21.6,4.2],tail4:[1.6,5.4,21.4,3.8],tail5:[8,6.6,19.6,1.8],
  eyes:[0,0,0,0]}
const bow={...stand,
  turn:[22.5],hip:[-13,32,0,8.3],mid:[0,24.4,0,8.4],chest:[11.6,15.8,0,9.2],neck:[18.4,21.4,0,7.7],
  thighN:[-14,27.6,4,8],
  shoulderN:[13,13.6,4.2,6.4],elbowN:[18.6,5.6,5,3.9],wristN:[28,3.1,5.2,2.8],pawN:[34.4,2.7,5.2,3.3],
  shoulderF:[14.6,13.6,-4.2,6.2],elbowF:[20.6,5.6,-5,3.8],wristF:[30.6,3.1,-5,2.8],pawF:[37,2.7,-5,3.3],
  head:[23.4,29.2,0,1.1],look:[20,6,0],
  tail0:[-17,37,0,3.4],tail1:[-20,44,.4,3.9],tail2:[-15.4,50.4,1.6,4.2],tail3:[-7.8,49.2,3.4,4.2],tail4:[-5.8,42.6,5.8,3.7],tail5:[-10,39.4,7.6,1.8],
  eyes:[.2,.2,0,0]}
const scratch={...sit,
  turn:[22],hip:[-8.5,11.2,-1,10.6],mid:[-5,21,-1.6,9.6],chest:[3,29.6,-1.4,9.4],neck:[8,38.4,.4,7.9],
  thighN:[-3.6,12.4,6.4,8.2],kneeN:[6,17,10.6,4.9],hockN:[.6,25.4,11.6,2.9],heelN:[5.6,31,10.6,2.7],toeN:[9.4,34.6,9.4,3.1],
  head:[12.2,45.8,3,1.1],look:[44,-10,26],eyes:[.1,.3,0,0],ears:[-.6,0,.35]}
export const poses={stand,sit,down,curl,bow,scratch}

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
    // All that lies beyond an edge "from", which comes "slant" sooner at the angle 90 than behind. After
    // the edge it is a row of rounds: they are right for a folded leg too.
    beyond(from,slant=0,tooth=0,grow=0,edge=true,parts=9){
      const c=open(frame(from)),top=[],one=[],two=[]
      for(let i=0;i<=parts;i++){const angle=c-100+200*i/parts;top.push(...at(from-slant*Math.sin(angle*rad)-(i%2)*tooth,angle).slice(0,2))}
      for(let s=from+.1;s<Math.min(from+.7,last+.9);s+=.2){const q=frame(s),m=open(q);one.push(...spot(q,s,m+100).slice(0,2));two.unshift(...spot(q,s,m-100).slice(0,2))}
      const rounds=new Path2D()
      if(!edge){const c=middle(from+.5),a=view(c[0],c[1],c[2]),ring=[];for(let i=0;i<22;i++){const r=c[3]*(i%2?1.3:1.1),w=i/11*Math.PI;ring.push(a[0]+Math.cos(w)*r,a[1]+Math.sin(w)*r)}closed(ring,rounds)}
      for(let s=Math.min(from+.5,last);s<=last+.01;s+=.167)circle(rounds,s,1.15+clamp((s-from-.3)*2,0,grow))
      return edge?[closed([...top,...one,...two]),rounds]:[rounds]
    },
    // The place round a part of the row, wider than the body, to cut with.
    round(from,to,size){const path=new Path2D();for(let s=from;s<=to+.01;s+=.125)circle(path,s,size);return path}}
}

export function drawShiba(b,p,sun,{wide=.62,shine=0,wag=0,pant=0}={}){
  const {paint}=b,view=facing(p.turn[0]),paintPart=painter(b,sun,.44,ink),part=(limbs,how)=>paintPart(limbs,{colour:black,step:1,...how})
  const across=Math.cos(p.turn[0]*Math.PI/180),toUs=Math.sin(p.turn[0]*Math.PI/180),near=across>=0?'N':'F',far=near==='N'?'F':'N'
  // Which end of the body is before us: 1 the chest, -1 the rump, 0 it is seen from the side.
  const end=toUs>.77?1:toUs<-.77?-1:0
  const n=view(...p.chest),open=ease((toUs-.2)/.6),head=view(...p.head),names=[['thigh','knee','hock','heel','toe'],['shoulder','elbow','wrist','paw']]
  {
    const x=['pawN','pawF','toeN','toeF'].map(k=>view(...p[k])[0]),h=view(...p.hip)[0],w=p.hip[3]*.8,low=p.hip[1]<16
    under(b,Math.min(...x,h-w,n[0]-w)-1.5,Math.max(...x,h+w,n[0]+w)+1.5,low?5.4:4.4,low?1.6:.6)
  }
  const cover=(paths,colour)=>{for(const path of paths)paint(path,colour)}
  const leg=(side,front,before)=>{
    const sign=side==='N'?1:-1,j=names[front?1:0].map((name,i)=>{const [f,u,s,r]=p[name+side];return front&&!i?[f,u-open*2.6,s+open*1.7*sign,r*(1-.32*open)]:[f,u,s,r]}),skin=pelt(view,j,()=>[0,0,-sign],-sign),r=j[0][3],root=view(j[0][0],j[0][1],j[0][2]),next=view(j[1][0],j[1][1],j[1][2]),l=Math.hypot(root[0]-next[0],root[1]-next[1])||1,loose=clamp((j[0][1]-12)/12)
    part(chain(view,...j),{blend:front?2.6:3,seed:side==='N'?front?5:4:front?2:1,rim:false,share:before?shaded:ease((.78-Math.abs(across))/.34),
      fade:before?[root[0]+(root[0]-next[0])/l*r*.8,root[1]+(root[1]-next[1])/l*r*.8,r*2.4]:undefined,dye(){
        if(front){
          cover(skin.beyond(.98,.16,.1),tan)
          paint(skin.band([[.6,-20,20],[1.1,-50,50],[2.2,-56,56],[3.6,-70,70]]),cream)
          cover(skin.beyond(2.5,.1,.08),cream)
        }else{
          if(loose>.1)paint(skin.band([[-.1,-8,8],[.4,-28,28],[1.1,-38,38],[2,-50,50]].map(([s,a,z])=>[s,270+a*loose,270+z*loose]),3),tan)
          cover(skin.beyond(1.5,.3,.1,loose*.6,loose>.25),tan)
          paint(skin.band([[.8,-20,20],[1.3,-48,48],[2.2,-56,56],[4.4,-70,70]]),cream)
          if(toUs>-.72)cover(skin.beyond(3.15,.2,.1),cream)
        }
      }})
    if(before)toes(j[j.length-1])
  }
  // Lines between the toes, round the front of the paw.
  const toes=a=>{
    if(a[1]>9)return
    const r=a[3]*.96,o=view(0,0,0)
    for(const angle of [-70,-35,0,35,70]){
      const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
      if(view(c,0,s)[2]-o[2]<.4)continue
      const line3=[[.5,.75],[.62,.88],[.45,.98],[.1,1]].flatMap(([u,k])=>view(a[0]+c*r*k*(u>.55?.8:1),a[1]+(u-.6)*r,a[2]+s*r*k*(u>.55?.8:1)).slice(0,2))
      paint(stroke(line3.slice(2),.36,.2,.3),ink,line)
    }
  }
  // The tail: a ring over the back. It is painted in two halves, the nearer one last.
  const ring=[0,1,2,3,4,5].map(i=>{const t=p['tail'+i];return [t[0],t[1],t[2]+wag*i*1.3,t[3]]}),lying=clamp((13-p.tail2[1])/7)
  const plume=pelt(view,ring,(f,u)=>[-u,f+lying*2,0],-1),half=(from,to,fade,seed)=>{
    const limbs=[]
    let last
    for(let i=0;i<=9;i++){const [f,u,s,r]=plume.middle(mix(from,to,i/9)),q=view(f,u,s);if(last)limbs.push(...last,q[0],q[1],r);last=[q[0],q[1],r]}
    part(limbs,{blend:1.6,seed,fade,dye(){
      paint(plume.band([[.2,-30,30],[.8,-74,74],[3,-80,80],[5.6,-84,84]],11,-.06,8),tan)
      paint(plume.band([[.6,-20,20],[1.2,-54,54],[3,-60,60],[5.6,-66,66]],11,-.06,8),cream)
    }})
  }
  const root=view(...ring[0]),knot=ring[4],tipNear=view(knot[0],knot[1],knot[2])[2]>view(knot[0],knot[1],0)[2]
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
    part([...chain(view,...trunk),...hair(cr*.8,2,cr*1.12,-cr*.16)],{blend:4.6,fade:headFirst?[head[0],head[1],13]:undefined,dye(){
      if(!end)paint(skin.band([[-.5,150,210],[.3,112,248],[1,104,256],[1.8,114,246],[2.5,146,214]],5),saddle)
      for(const [s,a] of asleep?[[.2,138],[.32,124]]:[[.2,138],[.32,124],[2.95,124],[3.05,112]])for(const side of [1,-1]){
        const e=skin.at(s,a*side);if(e[2]<.5)continue
        paint(stroke([...skin.at(s+.15,(a+1)*side).slice(0,2),e[0],e[1],...skin.at(s-.15,(a+1)*side).slice(0,2)],.5,.05,.05),sheen)
      }
      if(!end&&toUs<.2)below()
      if(!end&&p.hip[1]>18)paint(skin.band([[-.2,-40,40],[.6,-58,58],[1.4,-56,56],[2,-30,30]],6),tan),paint(skin.band([[-.2,-30,30],[.6,-42,42],[1.4,-40,40],[1.9,-20,20]],5),cream)
      if(toUs>-.7&&!asleep){
        for(const s of [1,-1]){const tie=(...rows)=>skin.band(rows.map(([at,a,z])=>s>0?[at,a,z]:[at,-z,-a]),4);paint(tie([1.9,40,60],[2.26,3,72],[2.66,42,74]),tan);paint(tie([2.02,44,58],[2.3,9,68],[2.6,46,70]),cream)}
        paint(skin.band([[2.86,-12,12],[3.1,-56,56],[3.5,-74,74],[4.2,-70,70]],5),tan);paint(skin.band([[2.95,-8,8],[3.15,-48,48],[3.5,-64,64],[4.2,-60,60]],4),cream)
      }
    }})
  }
  const lifted=side=>p['toe'+side][1]>14
  const headFirst=toUs<-.35&&head[2]<n[2]-2&&p.head[1]<p.chest[1]+14,lead=()=>drawHead(b,p,view,part,{wide,shine,pant})
  const list=[()=>drawHead(b,p,view,part,{wide,shine,pant,mouth:true})]
  if(headFirst)list.push(lead)
  // Legs under the far end of the body or on its far side come first, whatever step they take.
  const legs=end?[[far,end<0,false],[near,end<0,false],[far,end>0,true],[near,end>0,true]]:toUs<0?[[far,true,false],[far,false,false],[near,true,true],[near,false,true]]:[[far,false,false],[far,true,false],[near,false,true],[near,true,true]]
  for(const [side,front,before] of legs)if(!before)list.push(()=>leg(side,front,false))
  if(end>0)list.push(...(tipNear?[base,rest]:[rest,base]))
  else if(!tipNear)list.push(rest)
  list.push(()=>torso(headFirst))
  const late=[]
  for(const [side,front,before] of legs)if(before)(!front&&lifted(side)?late:list).push(()=>leg(side,front,true))
  if(end<0)list.push(below)
  // The tail lies over the head when it is nearer: seen from behind, and in sleep over the nose.
  const over=toUs<-.35||lying>.5,tail=()=>{if(end<=0)list.push(...(tipNear?[base,rest]:[base]))}
  if(!over)tail()
  if(!headFirst)list.push(lead)
  if(over)tail()
  for(const work of [...list,...late])work()
}

// "mouth": only the open mouth of a head that looks away from us. It lies beyond the neck and is painted before it.
function drawHead(b,p,view,part,{wide,shine,pant,mouth}){
  const {paint,within}=b,centre=view(p.head[0],p.head[1],p.head[2]),z=p.head[3]
  const {to,flat:q,limb,depth}=skull(centre,p.look,z,7.4),ahead=depth(1,0,0),far=depth(0,0,1)<0?1:-1,jaw=clamp(p.mouth[0]*(1+pant*.22)),rad=Math.PI/180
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
    const base=[-1.6,5,side*4.2],tip=[.2-flat*6+turn*1.6,11.5-flat*3.4,side*(6.1+flat*1.6+turn*.6)],m=base.map((v,i)=>mix(v,tip[i],.52)+(i===2?side*.3:0))
    part(limb([...base,3.3],[...m,1.95],[...m,1.95],[...tip,.4]),{blend:.8,seed:6+side,fade:[...centre.slice(0,2),8]})
    if(depth(1,.1,side*.5+turn*.5)>.14){
      const c=[...q(base[0]+2.8,base[1]+1.4,base[2]-side*1.5),...q(m[0]+1.7,m[1],m[2]-side*1),...q(tip[0]+.3,tip[1]-1.5,tip[2]-side*.1),...q(m[0]+1.3,m[1]-.2,m[2]+side*.9),...q(base[0]+2.3,base[1]+.2,base[2]+side*1.7)]
      paint(blob(c),'#cf9a72','#a80000')
      for(let i=0;i<3;i++)paint(stroke([...q(base[0]+2.9,base[1]+.6+i*.1,base[2]-side*(1.6-i*.8)),...q(m[0]+1.8,m[1]-.5-i*.5,m[2]-side*(.7-i*.55))],1.3,1,.05),cream,'#d00000')
    }
  }
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,side,r])=>[f,u,side*s,r]))
  const away=ahead<-.3,ball=[-1,.3,0,6.9],nose=limb([3.4,-1.9,0,4.1],[9.7,-2.4,0,2.8],...both([7.6,-2.9,1.2,2.5],[7.6,-2.9,1.2,2.5]))
  // The muzzle: the black comes down on the bridge, the sides are light.
  const bridge=()=>{
    const skin=pelt(to,[[3.2,-1.9,0,4.2],[6.6,-2.1,0,3.6],[9.7,-2.4,0,2.8]],()=>[0,1,0],-1)
    paint(skin.band([[-.9,-80,80],[0,-76,76],[1,-60,60],[2,-44,44],[2.4,-30,30]],5),tan)
    paint(skin.band([[-.9,-60,60],[0,-54,54],[1,-38,38],[2,-28,28],[2.5,-20,20]],4),black)
    paint(blob([...q(1.6,4,0),...q(2.6,2.4,2.9),...q(5.2,1.6,2),...q(6.6,1.5,0),...q(5.2,1.6,-2),...q(2.6,2.4,-2.9)]),black)
  }
  const root=[...q(3,-1.8,0),9]
  const mass=()=>{
    const ears=[1,-1].flatMap(s=>[...q(-1,6.4,s*4.4),6]),nape=q(-7,-3,0)
    part([...limb(ball,ball,...both([.4,1.6,2.6,5.2],[.4,1.6,2.6,5.2],[.3,-1.7,3.5,4.3],[.3,-1.7,3.5,4.3],[-.2,-1.4,4.6,2.8],[-1.4,-3.9,7.3,.3]),[1.4,-3.9,0,3.8],[4,-3,0,3]),...(away?[]:nose)],{blend:1.6,seed:9,fade:[...ears,...nape,9],dye(){
      for(const s of [1,-1]){
        mark([14*s,6,24*s,5,36*s,7,54*s,9,72*s,8,90*s,2,104*s,-12,112*s,-34,106*s,-60,40*s,-88,-12*s,-62,-12*s,-24],tan)
        mark([14*s,-4,28*s,-3,42*s,-2,60*s,-1,78*s,-5,93*s,-15,103*s,-34,98*s,-60,40*s,-88,-12*s,-62,-12*s,-26],cream)
        mark([13*s,34,17*s,43,25*s,45,31*s,39,29*s,31,20*s,28],tan)
      }
      if(away)return
      const chin=q(3.4,-5,0);paint(oval(chin[0],chin[1],2.6*z,2.2*z),cream)
      const shape=flesh(nose,1,.6),front=outline(shape)
      paint(inked(shape,.36,[.3,.8],[...root,...q(10.5,-2.6,0),6.5],5),ink)
      paint(front,cream)
      within(front,bridge)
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
    const drop=out*z*(2.9+(p.mouth[0]-.6)*5),r=mix(.74,1,Math.abs(ahead))*z,hang=(s,w,f,d,r)=>[lip[0]+wide[0]*s*w+on[0]*f,lip[1]+wide[1]*s*w+d,r]
    const rails=[1,-1].flatMap(s=>{const a=[...q(...low(3.4,.7,s)),r*.8],b=hang(s,1.15,.2,0,r*.9),c=hang(s,1.25,.55,drop*.55,r),d=hang(s,.8,.4,drop,r*.95);return [...a,...b,...b,...c,...c,...d]})
    part(rails,{blend:1,colour:tongue,seed:2,rim:false})
    if(ahead>.25)paint(stroke([...hang(0,0,.2,-.3,0).slice(0,2),...hang(0,0,.55,drop*.5,0).slice(0,2),...hang(0,0,.4,drop*.85,0).slice(0,2)],.34*z,.3,.1),'#c66f6c')
  }
  const face=()=>{
    for(const s of [1,-1])if(depth(.5,-.1,s)>0)
      paint(stroke([...q(11.8,-3.4,0),...q(11.4,-4.4,s*.3),...q(9.4,-5.1,s*2),...q(6.8,-5,s*3.2),...q(4.4,-3.8,s*3.9)],.42*z,.6,.1),ink,line)
    paint(blob([...q(12,-.5,1.4),...q(12.4,-.1,0),...q(12,-.5,-1.4),...q(12.4,-1.9,-1),...q(12.2,-2.8,0),...q(12.4,-1.9,1)]),dark,'#a00000')
    const o=q(11.4,-1,0),g=q(mix(11,12.5,ahead),-.75,far*-.35)
    paint(oval(o[0],o[1],1.15*z,1.1*z),dark,'#a00000');paint(oval(g[0],g[1],.5*z,.24*z),'#8b7f80',lit)
  }
  const eye=side=>{
    const open=clamp(p.eyes[side>0?0:1])
    if(depth(1,0,side*.5)<.12)return
    // Lids that close lose their slant, or a sleepy dog would look angry.
    const slant=mix(.16,.5,ease(open*1.4)),glow=shine>.03?'rgb('+[[26,196],[16,226],[14,140]].map(([a,z])=>Math.round(mix(a,z,shine)))+')':dark
    const e=(x,y)=>{const u=x*1.6,v=y*1.4+x*slant;return q(5.9-.45*u-(u*u+v*v)*.07,1.5+v,side*(3.2+.88*u))}
    const xs=[-1,-.75,-.4,0,.4,.75,1],low=x=>-.8*Math.sqrt(1-x*x*.95),high=x=>(1-x*x)*(.62-.12*x)+.36*Math.sqrt(1-x*x*.98),rest=x=>-.5+.4*x*x
    const ring=size=>{const up=[],down=[];for(const x of xs){up.push(...e(x*size,mix(low(x),high(x),open)*size));down.unshift(...e(x*size,low(x)*size))}return closed([...curve(up),...curve(down)])}
    if(open>.14){
      paint(ring(1.24),dark,line)
      const hole=ring(1)
      paint(hole,iris,'rgb('+(shine?90:200)+','+Math.round(shine*200)+',0)')
      within(hole,()=>{
        const gx=p.eyes[2]*.36,gy=p.eyes[3]*.3,g=e(gx,gy+.12),h=e(gx+.1,gy),broad=Math.hypot(h[0]-g[0],h[1]-g[1])*10
        paint(oval(g[0],g[1],broad*mix(.42,.84,wide),1.25*z),glow,shine>.03?'rgb(112,'+Math.round(shine*230)+',0)':line)
        const s=e(gx-side*.3,gy+.42);if(open>.45)paint(oval(s[0],s[1],Math.min(.44,broad*.3)*z,.44*z),'#fffdf4','rgb(255,'+(96+Math.round(shine*159))+',0)')
      })
    }else{
      const lid=[];for(const x of xs)lid.push(...e(x*1.1,rest(x)))
      paint(stroke(lid,.6*z,.25,.25),dark,line)
    }
  }
  if(mouth){if(away&&jaw>=.05)lowerJaw();return}
  if(away){
    part(nose,{blend:1,colour:cream,seed:5,fade:root,dye:bridge})
    if(ahead>-.5)face()
    else if(ahead>-.86){const o=q(11.9,-1,0);paint(oval(o[0],o[1],.9*z,1.1*z),dark,'#a00000')}
  }
  ear(far);ear(-far)
  // All but a part of the muzzle.
  const beside=(...list)=>{const rest=new Path2D();rest.moveTo(-99,-99);rest.lineTo(-99,99);rest.lineTo(99,99);rest.lineTo(99,-99);rest.closePath();rest.addPath(outline(flesh(limb(...list),1,.8)));return rest}
  if(!away&&jaw<.05)lowerJaw()
  mass()
  if(away)return
  // An open mouth lies on the head, but under the upper lip.
  if(jaw>=.05)within(beside([5,-1.4,0,3.2],[9.7,-2.4,0,2.8],...both([7.6,-2.9,1.2,2.5],[7.6,-2.9,1.2,2.5])),lowerJaw)
  // The bridge of the nose covers a part of the far eye.
  within(beside([6,-1.9,0,3],[9.7,-2.4,0,2.8]),()=>eye(far))
  eye(-far)
  face()
}

// Its day: it comes along the platform, sits down like one who waits for a train, looks down the
// track, rests with the tongue out, strolls to the far end and back and goes again. By night it sleeps under the lamp of the shelter.
const late={head:0,look:0,ears:0,eyes:0,mouth:0,tail0:.1,tail1:.12,tail2:.14,tail3:.16,tail4:.18,tail5:.2,hip:.12,turn:.05}
const feet=['pawN','pawF','wristN','wristF','toeN','toeF','heelN','heelF','hockN','hockF']
const size=1.3,rest=poses.stand.turn[0],stroll={speed:56,wide:31,lift:4.4},run={gait:gaits.trot,speed:128,wide:38,lift:6}
// Beside the board, twice in the middle of the platform, before the shelter, under its roof. It comes from beyond the right edge of the picture.
const places=[[1180,588],[1088,553],[985,528],[738,520],[712,469]].map(([x,y])=>place(x,y,platform.top,size)),shelter=places[4]
const outside={...place(1350,672,platform.top,size),hides:true}
// The far end of the platform. The way there leads past the front post of the shelter.
const end=place(497,430,platform.top,size),post=[640,469]
const roads=new Map()
function road(a,b){
  const key=[a.x,a.y,b.x].join()
  if(!roads.has(key)){
    const far=a===end||b===end
    roads.set(key,{...way([[a.x,a.y],...far?[post]:[],[b.x,b.y]],platform.top,size),far})
  }
  return roads.get(key)
}
const pace=road=>road.length>330&&!road.far?run:stroll,apart=(a,b)=>{const s=(a.scale+b[2])/2;return Math.hypot((a.x-b[0])/(54*s),(a.y-b[1])/(23*s))}
const night=hour=>hour>20.8||hour<5.4
// Seconds from now until the cat comes too near to one who is at spot(seconds), up to "length".
function free(m,settings,spot,length){
  for(let t=0;t<length;t+=.4){const cat=catAt(m.now+t,m.clock,settings);if(cat&&apart(spot(t),cat)<1)return t}
  return length
}
// How long a way takes with the turn before it, and where it is on it.
function trip(m,to){
  const one=road(m.at,to),begin=m.at.hides?0:1+turning(m.turn,one.first),all=begin+lasting(one.length,pace(one).speed)
  return {all,spot:t=>one.at(Math.max(0,t-begin-.27)*pace(one).speed)}
}
// Is the way free, and the place for "stay" seconds after it?
const clear=(m,settings,to,stay)=>{
  const {all,spot}=trip(m,to),long=all+(to.hides?0:stay)
  return to!==m.at&&free(m,settings,t=>t<all?spot(t):to,long)>=long
}
// The far end is narrow, nobody can step aside there: does the cat stay away from it until the dog is back?
function alone(m,settings){
  const long=trip(m,end).all+40
  for(let t=0;t<long;t+=.4){const cat=catAt(m.now+t,m.clock,settings);if(cat&&cat[0]<690)return false}
  return true
}
// The place on the way to which it keeps the farthest from the cat, when none is free.
function widest(m,settings){
  let best=outside,most=-1
  for(const to of [outside,...places])if(to!==m.at){
    const {all,spot}=trip(m,to)
    let least=9
    for(let t=0;t<all;t+=.4){const cat=catAt(m.now+t,m.clock,settings);if(cat)least=Math.min(least,apart(spot(t),cat))}
    if(least>most){most=least;best=to}
  }
  return best
}
function visit(add,m,to){
  const one=road(m.at,to)
  if(m.at.hides)m.turn=axis(one.first);else add('stand',.7,.3,'look',here(m))
  go(add,m,one,pace(one),to)
  if(!to.hides)face(add,m,open(m.turn))
}
function plan(add,dice,hour,m,settings){
  const some=(a,b)=>a+(b-a)*dice(),next=(pose,move,stay,act)=>add(pose,move,stay,act,here(m)),dark=night(hour)
  if(!m.at){m.at=outside;m.turn=0}
  // Where it can go without meeting the cat, and be left alone there for a while.
  const find=(list,stay)=>list.map(one=>[dice(),one]).sort((a,b)=>a[0]-b[0]).map(one=>one[1]).find(to=>clear(m,settings,to,stay)),day=places.filter(one=>one!==shelter)
  if(m.at.hides){
    next('stand',0,m.been?some(14,50):some(2,14),'away')
    if(!welcome(settings,'shiba',m.time))return
    const to=find(dark?[shelter]:day,12)
    if(to){m.been=true;visit(add,m,to)}
    return
  }
  const track=(...step)=>{if(m.turn>90){next('stand',.8,.2,'look');face(add,m,rest)}next(...step)}
  const calm=free(m,settings,()=>m.at,dark?320:70),leave=()=>visit(add,m,find(day,10)||find([outside,shelter],10)||widest(m,settings))
  // The cat wants to come here: it makes room before.
  if(calm<14){leave();return}
  const stay=(a,b)=>Math.min(some(a,b),calm-11)
  if(m.at===shelter){
    if(!dark){leave();return}
    next('down',1.4,Math.min(5,calm-11),'rest')
    if(calm>45){next('curl',1.8,Math.min(some(110,260),calm-27),'sleep');next('down',1.8,3.2,'wake');next('bow',1.2,2.2,'stretch')}
    if(dice()<.35)leave()
    return
  }
  if(dark){const to=find([shelter],20);to?visit(add,m,to):next('sit',1,stay(3,8),'look');return}
  // At the end of the platform it looks down the track for a while and comes back.
  if(m.at===end&&m.sat===end){leave();return}
  if(m.sat===m.at&&!(m.now-m.toured<240)&&clear(m,settings,end,24)&&alone(m,settings)){m.toured=m.now;visit(add,m,end);return}
  const x=dice()
  if(m.sat!==m.at){
    // Whoever arrives has a sniff first, then sits down.
    m.sat=m.at
    if(dice()<.6)next('stand',.2,some(2,3.6),'sniff')
    hour>16.6||m.at===end?track('sit',.9,Math.min(some(7,16),calm-13),'wait'):next('sit',.9,Math.min(some(7,16),calm-13),dice()<.6?'pant':'look')
  }else if(x<.24)calm>21&&dice()<.7?track('sit',.9,stay(6,16)-1,'wait'):next('sit',.9,stay(4,10),'look')
  else if(x<.31)next('sit',.6,Math.min(4.2,calm-11),'tilt')
  else if(x<.38&&calm>19){next('scratch',.7,some(1.8,3.2),'scratch');next('sit',.6,stay(2,5),'look')}
  else if(x<.54&&calm>29){next('down',1.3,stay(10,26),dice()<.6?'pant':'rest');next('bow',1.1,2.2,'stretch');next('stand',.8,.5,'look')}
  else leave()
}
const close={time:62,whole:['walk','turn'],plan(add,dice,last,m,settings){
  m.at=last.data.at;m.turn=axis(last.data.turn)
  if(!m.at.hides){
    if(last.pose==='curl')add('down',1.8,1.6,'wake',here(m))
    // It goes when the cat is out of the way, and steps aside until then.
    while(!m.at.hides){
      const late=m.now>m.end-20,round=places.slice(0,2).includes(m.at)?null:places.find((to,i)=>i<2&&clear(m,settings,to,3))
      if(late||clear(m,settings,outside,0))visit(add,m,outside)
      // Round the cat that sits before the way out, past the board.
      else if(round)visit(add,m,round)
      else if(free(m,settings,()=>m.at,6)<6)visit(add,m,places.find(to=>clear(m,settings,to,4))||widest(m,settings))
      else add('stand',.6,1.4,'look',here(m))
    }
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
export function shiba(){
  const p={},look={wide:.6,shine:0,wag:0,pant:0},out={x:0,y:0,scale:1,level:platform.top,rate:12,pose:p,look,now:1}
  return {name:'shiba',from:1,box:[-49,-68,54,13],size:3.05,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step
      if(act==='away')return null
      travel(p,poses[before.pose],poses[step.pose],move?clamp(t/move):1,late,feet)
      const u=t-move,stay=length-move,on=ease(clamp(Math.min(u/.6,(stay-u)/.6))),add=(key,i,v)=>{p[key][i]+=v}
      const asleep=act==='sleep'?ease((t-move*.6)/4):before.act==='sleep'?1-ease(t/1.2):0
      // The tongue is out after a run and in the warm sun.
      const hot=act==='pant'?on:act==='walk'&&data.pace===run?ease(t/.8):0,beat=Math.sin(time*mix(2.4,17,hot)),deep=mix(mix(.35,.8,asleep),.3,hot)
      add('mid',3,beat*deep);add('chest',3,beat*deep*.7);add('mid',1,beat*deep*.4);add('head',1,beat*(.1+.16*hot))
      look.wag=0;look.pant=hot
      // Eyes and ears.
      let open=1
      const blink=sometimes(time,3.9,.32,421,.85)
      if(blink>=0)open=1-hold(blink,0,.1,.16,.32)
      if(act==='rest')open*=.5+.25*Math.sin(time*.23)
      if(act==='wake')open*=ease((u-.1)/1.6)*.85
      if(act==='stretch'||act==='sleep')open=0
      p.eyes[0]=Math.min(p.eyes[0],1)*open;p.eyes[1]=p.eyes[0]
      for(const i of [0,1]){
        const e=sometimes(time+i*2.1,5.3,.8,431+i,.8)
        if(e>=0)add('ears',i,(i?-1:1)*.8*hold(e,0,.12,.5,.8)*(1-asleep*.4))
      }
      if(hot>.02){p.mouth[0]=Math.max(p.mouth[0],hot*(.6+.08*beat));p.mouth[1]=hot;add('ears',2,hot*.18)}
      const gaze=(yaw,pitch,roll=0)=>{add('look',0,yaw*on);add('look',1,pitch*on);add('look',2,roll*on)}
      if(act==='look'||act==='rest'||act==='wake'||act==='pant'){
        const a=act==='rest'?.4:act==='pant'?.75:1
        gaze(glance(time,4.7,441,0)*42*a+10*a,glance(time,4.7,441,1)*8*a,glance(time,4.7,441,2)*5*a)
        p.eyes[2]=glance(time+.15,4.7,441,0,.2)*.5*on
        // It is glad when it looks at us.
        look.wag=Math.max(0,glance(time,4.7,441,0))*on*Math.sin(time*11)*(act==='rest'?.3:.8)
      }
      if(act==='wait'){
        // Down the track, where the trains came from. Now and then it asks us.
        const ask=sometimes(u,17,4,Math.floor(step.start),.7),back=ask>=0?hold(ask,0,.5,3,3.8):0
        gaze(mix(-34-p.look[0]+glance(time,8,451,0,.9)*8,34,back),mix(3+glance(time,8,451,1,.9)*3,2,back))
        look.wag=back*Math.sin(time*11)*.8;add('ears',0,.3*on);add('ears',1,.3*on)
      }
      if(act==='tilt'){
        // What was that? The head goes to one side, then to the other.
        const a=hold(u,.2,.45,1.6,1.85),b=hold(u,1.7,1.95,stay-.7,stay-.4)
        gaze(26,4);add('look',2,(a-b)*19);add('ears',0,.6*on);add('ears',1,.6*on)
      }
      if(act==='scratch'){
        // Quick strokes of the hind leg behind the ear, the head leans into them.
        const s=Math.sin(u*31)*on
        add('toeN',1,s*1.5);add('toeN',0,-s*1.1);add('heelN',1,s*1.2);add('heelN',0,-s*.9);add('hockN',1,s*.8);add('kneeN',1,s*.3)
        add('head',1,s*.35);add('look',2,s*1.6);add('ears',0,s*.3)
      }
      if(act==='sniff'){
        const n=Math.floor(time*12)%3
        add('head',1,-17*on);add('head',0,4*on);add('neck',1,-9*on);add('neck',0,2*on);add('chest',1,-1.5*on)
        add('look',1,(-30+n*1.6)*on);add('look',0,Math.sin(u*2)*13*on);look.wag=Math.sin(time*5)*.4*on
      }
      if(act==='stretch'){const y=hold(u,.5,.9,1.4,1.9);p.mouth[0]=.8*y;p.mouth[1]=.6*y;add('look',1,10*y);add('pawN',0,1.4*on);add('pawF',0,on);look.wag=Math.sin(time*9)*.4*on}
      if(u>0&&u<1.2&&move>.6){const dip=Math.exp(-4.5*u)*Math.sin(9*u);for(const key of ['hip','mid','chest','neck','head'])add(key,1,-dip*.9)}
      look.wide=mix(1,.6,values.sunUp);look.shine=1-ease(values.sunUp*3)
      if(act==='walk'){add('look',0,glance(time,2.9,414,0)*9);add('look',1,glance(time,2.9,414,1)*5-2)}
      const steps=carry(p,out,step,t,rest,3)
      if(steps)look.wag=Math.sin(steps.phase*Math.PI*2)*.35*steps.going
      out.rate=act==='walk'||act==='turn'||act==='scratch'?24:asleep>.95?6:12
      out.now=shade(out,values)
      return out
    },
    draw(b,{pose,look},sun){drawShiba(b,pose,sun,look)}}
}
