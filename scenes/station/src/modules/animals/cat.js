import {leaning,painter,under,curve,closed,blob,stroke,oval,lit,shaded,deep,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes,chance} from './body.js'
import {pelt} from './fur.js'
import {life,travel,glance} from './life.js'
import {way,ledge,place,here,face,go,open,where,carry,axis,toward,shade,hedge,mirrorShare} from './way.js'
import {behind} from './tree.js'
import {limbRoad,balance,branchShadow} from './cat-climb.js'
import {platform} from '../layout.js'

// The cat of the station: a calico with a short face and a long memory for warm stones.
const fur='#f5eddd',ginger='#db9650',dark='#54433f',pink='#e8a294',rose='#cf8171',ink='#38241a',iris='#dcc24c',mouthy='#7d3a35'

// Poses. The cat looks to the left; N is the side at the viewer, F the far side.
const stand={
  turn:[22.5],hip:[-12,19.6,0,6.5],mid:[0,18.4,0,6.9],chest:[10.5,19.4,0,6.7],neck:[16.5,25,0,4.6],
  thighN:[],kneeN:[],hockN:[],heelN:[],toeN:[-11.6,1.7,3.4,1.9],
  thighF:[],kneeF:[],hockF:[],heelF:[],toeF:[-7.4,1.7,-3.2,1.9],
  shoulderN:[9.5,17,3,4.4],elbowN:[8.2,10.5,3.4,2.6],wristN:[9.6,4.4,3.4,1.8],pawN:[10.8,1.9,3.4,2.1],
  shoulderF:[11.5,17,-3,4],elbowF:[11.5,10.5,-3.2,2.5],wristF:[13,4.4,-3.2,1.8],pawF:[14.2,1.9,-3.2,2.1],
  head:[21,30.5,0,1],look:[28,0,0],
  tail0:[-17,21.5,0,2],tail1:[-22.5,22.5,0,1.9],tail2:[-27,27,0,1.9],tail3:[-28.5,33,0,1.9],tail4:[-26.5,38.5,0,1.8],tail5:[-22.5,41.5,0,1.4],
  eyes:[1,1,0,0],mouth:[0,0],ears:[0,0,0]}
hindStep(stand,'N');hindStep(stand,'F')
const sit={...stand,
  turn:[28],hip:[-8,8.8,0,8.5],mid:[-5,15.6,0,7.8],chest:[1.8,21.6,0,6.9],neck:[5.2,28,0,4.8],
  thighN:[-5,7.6,5,6.6],kneeN:[2,6.4,6.6,3.6],hockN:[-3,2.2,6.8,2],heelN:[-1,1.8,7,1.8],toeN:[6,1.7,7.2,2],
  thighF:[-5,7.6,-5,6.4],kneeF:[2,6.4,-6.4,3.4],hockF:[-3,2.2,-6.6,2],heelF:[-1,1.8,-6.8,1.8],toeF:[6,1.7,-7,2],
  shoulderN:[2.8,18.5,3.4,4.6],elbowN:[3.4,11.5,3.4,2.9],wristN:[6.4,5,2.9,1.9],pawN:[7.8,1.9,2.9,2.2],
  shoulderF:[3,18.5,-3.2,4.4],elbowF:[4,11.5,-2.8,2.8],wristF:[7.2,5,-2,1.9],pawF:[8.8,1.9,-2,2.2],
  head:[8,34.5,0,1],look:[42,-2,0],
  tail0:[-13.5,3.6,1,2.3],tail1:[-15.5,2.2,6,2.2],tail2:[-9,1.9,12,2.1],tail3:[-1,1.8,14,2],tail4:[6,1.8,12.5,1.9],tail5:[10.5,1.9,9,1.4]}
const loaf={...sit,
  turn:[16],hip:[-9.5,8.2,0,8],mid:[0,8.8,0,8.3],chest:[8.5,9.2,0,7.3],neck:[13,14.8,0,5],
  thighN:[-8,6.6,4.5,6.4],kneeN:[-1,4.6,6.6,3.4],hockN:[-6,2,7,1.9],heelN:[-4,1.8,7.4,1.8],toeN:[2,1.7,7.6,2],
  thighF:[-8,6.6,-4.5,6.2],kneeF:[-1,4.6,-6,3.2],hockF:[-6,2,-6,1.9],heelF:[-4,1.8,-6,1.8],toeF:[2,1.7,-6,2],
  shoulderN:[9,8,3.6,5],elbowN:[6.5,3.6,5,2.9],wristN:[12.5,2.2,4,2],pawN:[16.5,1.9,3.2,2.2],
  shoulderF:[9.5,8,-3.4,4.8],elbowF:[8,3.6,-4.4,2.9],wristF:[13.5,2.2,-3,2],pawF:[17.5,1.9,-2,2.2],
  head:[16.5,20.5,0,1],look:[40,-2,0],
  tail0:[-16.5,4.5,1,2.3],tail1:[-17.5,2.2,6,2.2],tail2:[-11,1.9,11.5,2.1],tail3:[-3,1.8,13,2],tail4:[4.5,1.8,12.4,1.9],tail5:[10,1.9,10.6,1.4]}
const curl={...loaf,
  turn:[8],hip:[-8,7.4,2,7.6],mid:[-.5,8.8,-4,8.4],chest:[8,7.8,-1.5,7.2],neck:[11.5,7,4,5],
  thighN:[-8.5,6.8,5,6.6],kneeN:[-1.5,5,8,3.8],hockN:[-6,2,8.6,1.9],heelN:[-3,1.8,9,1.8],toeN:[3,1.7,9.4,2],
  shoulderN:[9.5,6.4,3,4.8],elbowN:[7.5,3,6,2.8],wristN:[11,1.9,9.5,2],pawN:[15.5,1.8,10,2.1],
  shoulderF:[9,8,-3,4.6],elbowF:[8,4,0,2.9],wristF:[10,2.4,5,2],pawF:[12,1.9,8,2.1],
  head:[10.5,6.8,8,1],look:[60,-16,-14],
  tail0:[-15.5,4.2,3,2.3],tail1:[-16,2,9,2.2],tail2:[-10,1.9,13.5,2.1],tail3:[-2,1.8,15,2.1],tail4:[5,1.9,15,2],tail5:[11,2,14,1.5],
  eyes:[0,0,0,0]}
const bow={...stand,
  turn:[8],hip:[-11,20.5,0,6.5],mid:[-2,14.6,0,6.3],chest:[8.5,8.8,0,6.1],neck:[14,11.6,0,4.5],
  thighN:[-12,16,3,5.6],kneeN:[-9.5,10.5,3.8,3.2],hockN:[-14.5,6.4,4,1.8],
  shoulderN:[10,8,3.4,4.4],elbowN:[15,3.6,3.8,2.5],wristN:[21.5,2.1,4,1.8],pawN:[25.5,1.8,4,2.2],
  shoulderF:[11.5,8,-3.4,4.2],elbowF:[17,3.6,-3.6,2.5],wristF:[24,2.1,-3.6,1.8],pawF:[28,1.8,-3.6,2.2],
  head:[18.5,15.5,0,1],look:[24,14,0],
  tail0:[-15.5,23,0,2],tail1:[-19.5,27,0,1.9],tail2:[-21,33,0,1.9],tail3:[-19,38.5,0,1.9],tail4:[-14.5,41,0,1.8],tail5:[-10.5,39.5,0,1.4],
  eyes:[0,0,0,0]}
const wash={...sit,
  shoulderN:[4,19,3.6,4.6],elbowN:[9.5,13.5,5.4,2.8],wristN:[14,18.5,4,2],pawN:[13.8,23.4,2.6,2.2],
  head:[10.5,30.5,1,1],look:[42,-26,8],eyes:[0,0,0,0]}
const moon={...sit,turn:[14],look:[14,24,0],head:[7,35.4,0,1]}
export const poses={stand,sit,loaf,curl,bow,wash,moon}

// Its coat: ginger over the shoulders, dark over the rump, the rest is white.
const marks=[[ginger,[[.295,0],[.33,58],[.42,84],[.52,73],[.6,88],[.7,66],[.745,0]]],[dark,[[0,180],[.12,150],[.17,100],[.22,83],[.27,60],[.305,0]]]]
export function drawCat(b,p,sun,look={}){
  const {paint}=b,view=facing(p.turn[0]),paintPart=painter(b,sun,.31,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,...how})
  const across=Math.cos(p.turn[0]*Math.PI/180),toUs=Math.sin(p.turn[0]*Math.PI/180),near=across>=0?'N':'F',far=near==='N'?'F':'N'
  const back=ease((-toUs-.45)/.45)
  const n=view(...p.chest),coat=pelt(view,[p.hip,p.mid,p.chest,p.neck],fur,marks),dye=()=>coat(paint)
  const leg=(side,front)=>{
    const j=front?['shoulder','elbow','wrist','paw']:['thigh','knee','hock','heel','toe']
    return chain(view,...j.map(name=>p[name+side]))
  }
  const toes=(side,name)=>{
    if(toUs<-.45)return
    const a=p[name+side],z=view(a[0],a[1],a[2]),r=a[3],dir=view(a[0]+1,a[1],a[2]),dx=dir[0]-z[0]
    for(const o of [-.32,.38])paint(stroke([z[0]+dx*r*.75+o*r,z[1]-r*.05,z[0]+dx*r*.95+o*r*1.05,z[1]+r*.35,z[0]+dx*r*.8+o*r,z[1]+r*.85],.24,.2,.3),ink,line)
  }
  const joint=(name,r)=>{const q=view(p[name][0],p[name][1],p[name][2]);return [q[0],q[1],r]}
  // Where the thigh flows into the back.
  const behind=side=>{const a=view(...p['thigh'+side]),k=view(...p['knee'+side]),dx=a[0]-k[0],dy=a[1]-k[1],l=Math.hypot(dx,dy)||1,r=p['thigh'+side][3];return [a[0]+dx/l*r,a[1]+dy/l*r,r*1.9]}
  const shadow=view(...p.hip)[0],span=p.hip[3]*.8
  const bounds=[shadow-span,shadow+span]
  for(const key of ['pawN','pawF','toeN','toeF'])bounds.push(view(...p[key])[0])
  if(!look.branch)under(b,Math.min(...bounds)-1.5,Math.max(...bounds)+1.5,2.6,p.tail3[1]<4?1.6:.4)
  if(back>0)for(const toe of [p.toeN,p.toeF,p.pawN,p.pawF]){
    const [x,y]=view(toe[0],0,toe[2]),weight=back*(1-ease((toe[1]-toe[3])/2))
    if(weight>0)paint(oval(x,y,2.4,.85),`rgba(26,20,44,${.32*weight})`,`rgba(0,0,0,${.32*weight})`)
  }
  // Far legs in the shade of the body.
  const dim=ease((.62-Math.abs(across))/.34)
  // Seen from the front all four legs stand before the body, else the far ones behind it. A lifted paw comes before the face.
  const front=toUs>0&&Math.abs(across)<.32,up=side=>!look.branch&&p['paw'+side][1]>6,arm=side=>{
    if(up(side)){
      // Raised: only the upper arm here, the forearm comes later before the face.
      const [f,u,v,r]=p['shoulder'+side],s=[f,u,front&&side===far?v*.35:v,r],e=p['elbow'+side],a=view(...s)
      part(chain(view,s,[e[0],e[1],e[2],e[3]*.95]),{blend:2.2,seed:5,rim:false,dye,fade:[a[0],a[1],s[3]*1.9]});return
    }
    const j=leg(side,true);if(front&&side===far&&!up(side)){const s=p['shoulder'+side],q=view(s[0],s[1],s[2]*.35);j[0]=q[0];j[1]=q[1]}part(j,{blend:2.2,seed:5,rim:false,dye,fade:[j[0],j[1],p.shoulderN[3]*2.1]});toes(side,'paw')}
  // The raised forearm: slim at the wrist, with a round paw and its toes.
  const raise=side=>{
    const e=p['elbow'+side],w=p['wrist'+side],a=p['paw'+side],l=Math.hypot(a[0]-w[0],a[1]-w[1],a[2]-w[2])||1,t=[0,1,2].map(i=>(a[i]-w[i])/l),r=a[3]
    const on=(k,j)=>[a[0]+t[0]*k,a[1]+t[1]*k,a[2]+t[2]*k,j],q=view(e[0],e[1],e[2]),tip=view(...a)
    // Pointed at us the paw keeps its whole outline.
    part(chain(view,[e[0],e[1],e[2],e[3]*.92],[w[0],w[1],w[2],w[3]*.92],on(-.5,r*.98),on(r*.62,r*.86)),{blend:1.1,seed:7,rim:false,fade:[q[0],q[1],.01+e[3]*1.7*ease((Math.hypot(tip[0]-q[0],tip[1]-q[1])/(Math.hypot(a[0]-e[0],a[1]-e[1],a[2]-e[2])||1)-.5)/.2)]})
    // Its back looks away from the face when it washes, and up when it reaches out.
    const wash=t[1]>.6,n=wash?[t[1],-t[0],0]:[-t[1],t[0],0],c=on(r*.62),o=view(...c),deep=v=>view(c[0]+v[0],c[1]+v[1],c[2]+v[2])[2]-o[2],facing=Math.atan2(deep(n),deep(t)),middle=-.42+.62*facing
    for(const s of [-.36,.36]){
      const spot=x=>{const k=Math.cos(x)*r*.86,j=Math.sin(x)*r*.86;return view(c[0]+t[0]*k+n[0]*j,c[1]+t[1]*k+n[1]*j,c[2]+t[2]*k+n[2]*j+s*r).slice(0,2)}
      paint(stroke([...spot(middle-.55),...spot(middle),...spot(middle+.5)],.26,.3,.2),ink,line)
    }
  }
  const rear=toUs<-.8
  if(!front&&!rear)part(leg(far,false),{share:dim,seed:1,rim:false})
  // Both forelegs are in the body's shade when the cat walks away.
  if(rear){
    for(const side of [far,near])part(leg(side,true),{share:.25,blend:1,seed:2,rim:false,fade:joint('shoulder'+side,7)})
  }else if(!front&&(!up(far)||toUs<=0))part(leg(far,true),{share:dim,seed:2,rim:false,fade:joint('shoulder'+far,7)})
  const way=[],tail=[];for(const k of ['tail0','tail1','tail2','tail3','tail4','tail5'])way.push(...view(p[k][0],p[k][1],p[k][2]).slice(0,2))
  const c=curve(way,false,4),count=c.length/2-1
  // From where on the tail lies before the body: what comes earlier is hidden behind it.
  const depths=curve(['tail0','tail1','tail2','tail3','tail4','tail5'].flatMap(k=>[view(p[k][0],p[k][1],p[k][2])[2],0]),false,4),body=view(p.mid[0],p.mid[1],p.mid[2])[2]
  let first=count;while(first>0&&depths[2*first-2]>body)first--
  // Seen from the front it comes out beside the haunches, never through them.
  if(front){
    const round=['hip','thighN','thighF','kneeN','kneeF'].map(k=>[view(...p[k])[0],p[k][3]]),left=Math.min(...round.map(([x,r])=>x-r)),right=Math.max(...round.map(([x,r])=>x+r))
    while(first<count&&c[2*first]>left+.6&&c[2*first]<right-.6)first++
  }
  for(let i=0;i<count;i++){const r=j=>{const n=Math.min(5,j/4),a=Math.min(4,Math.floor(n));return mix(p['tail'+a][3],p['tail'+(a+1)][3],n-a)};tail.push(c[2*i],c[2*i+1],r(i),c[2*i+2],c[2*i+3],r(i+1))}
  const drawTail=from=>part(tail.slice(from*6),{blend:.6,seed:3,colour:dark,fade:from?[c[2*from],c[2*from+1],5]:[way[0],way[1],7],dye(){
    // Rings with slanting edges.
    for(const [a,z] of [[.36,.58]]){
      const i=Math.round(a*count)*2,j=Math.round(z*count)*2,dx=c[j]-c[i],dy=c[j+1]-c[i+1],l=Math.hypot(dx,dy)||1,x=-dy/l*3,y=dx/l*3,s=.28
      paint(blob([c[i]+x+dx*s,c[i+1]+y+dy*s,c[i]-dx*.1,c[i+1]-dy*.1,c[i]-x-dx*s*.4,c[i+1]-y-dy*s*.4,c[j]-x-dx*s*.4,c[j+1]-y-dy*s*.4,c[j]+dx*.1,c[j+1]+dy*.1,c[j]+x+dx*s,c[j+1]+y+dy*s]),ginger)
    }
  }})
  if(first>0)drawTail(0)
  const headFirst=toUs<-.35&&view(...p.head)[2]<n[2]-2
  if(headFirst)drawHead(b,p,view,part,look)
  // A little hair stands out at the chest.
  const [cf,cu,cs,cr]=p.chest,hair=(f,u,a,c)=>chain(view,[cf+f*.6,cu+u*.6,cs,2],[cf+a,cu+c,cs,.15])
  part([...chain(view,p.hip,p.mid,p.chest,p.neck,...(headFirst?[]:[[p.head[0],p.head[1],p.head[2],4]])),...hair(cr*.7,0,cr*.96,-cr*.72),...hair(cr*.8,2,cr*1.14,-cr*.2)],{blend:3.4,dye})
  // Hind leg: only its front line shows, the thigh flows into the body.
  const sits=p.hip[1]<12&&toUs>.55,blend=mix(2.4,1.65,back)
  // Looking straight away, the two thighs share an outline. When the feet
  // overlap in projection keep the nearer leg's edge in front of the other.
  if(rear&&Math.abs(across)<.24&&view(...p.toeF)[0]-view(...p.toeN)[0]>4.5){
    part([...leg('N',false),...leg('F',false)],{blend,dye,seed:4,rim:false,fade:joint('hip',10.5)})
  }else for(const side of front||rear?[far,near]:[near]){
    part(leg(side,false),{blend,dye:sits?undefined:dye,seed:4,rim:false,fade:behind(side)})
    toes(side,'toe')
  }
  if(front||toUs>0&&up(far))arm(far)
  if(!rear)arm(near)
  if(first<count)drawTail(first)
  if(!headFirst)drawHead(b,p,view,part,look)
  for(const side of [far,near])if(up(side)&&(side===near||toUs>0))raise(side)
}

function drawHead(b,p,view,part,{wide=.62,shine=0}){
  const {paint,within}=b,centre=view(p.head[0],p.head[1],p.head[2]),z=p.head[3]*1.06
  const {flat:q,limb,depth,round}=skull(centre,p.look,z,6.9,.3),jaw=p.mouth[0]
  const far=depth(0,0,1)<0?1:-1
  // Ears: cones, the inner side shows when it is turned to the viewer.
  const ear=side=>{
    const turn=p.ears[side>0?0:1],flat=p.ears[2]
    const base=[-.9,3.6,side*3.5],tip=[-.5-flat*3.4+turn*1.5,10.2-flat*3.6,side*(5.3+flat*2.6+turn*.7)]
    const mid=[mix(base[0],tip[0],.5)-.1,mix(base[1],tip[1],.5),mix(base[2],tip[2],.5)+side*.45]
    part(limb([...base,3.3],[...mid,1.95],[...mid,1.95],[...tip,.3]),{blend:.8,colour:side>0?ginger:dark,seed:6+side,fade:[...centre.slice(0,2),6]})
    if(depth(1,.1,side*.6+turn*.5)>.12){
      const c=[...q(base[0]+2.6,base[1]+1.7,base[2]-side*1.5),...q(mid[0]+1.5,mid[1]+.5,mid[2]-side*.95),...q(tip[0]+.3,tip[1]-1,tip[2]-side*.05),...q(mid[0]+1.2,mid[1],mid[2]+side*.95),...q(base[0]+2.1,base[1]+.2,base[2]+side*1.8)]
      paint(blob(c),pink,'#a80000')
      // Hair at the inner edge.
      for(let i=0;i<3;i++)paint(stroke([...q(base[0]+2.7,base[1]+1+i*.2,base[2]-side*(1.6-i*.5)),...q(mid[0]+1.7,mid[1]-.6-i*.5,mid[2]-side*(.7-i*.55))],.75,1,.05),fur,'#d00000')
    }
  }
  ear(far)
  ear(-far)
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,side,r])=>[f,u,side*s,r]))
  const ball=[-.6,.6,0,5.7]
  const mass=limb(ball,ball,...both([.6,-1.5,3,3.5],[.6,-1.5,3,3.5],[1.6,.9,1.5,4.2],[1.6,.9,1.5,4.2],[4.5,-2,1,1.9],[4.5,-2,1,1.9],
    // Hair of the cheeks.
    [.4,-2.4,3.6,2.2],[-.7,-4.3,6,.2],[.2,-1.4,4,2.2],[-1.2,-2.4,7.1,.2]),
    [4.1-jaw*.8,-3.3-jaw*2.4,0,1.5],[3,-2.6,0,2.4],[2.4,1,0,2.8],[5.2,-.9,0,1.5])
  const spot=(list,colour)=>{const out=[];for(let i=0;i<list.length;i+=2)out.push(...round(list[i],list[i+1]));paint(blob(out),colour)}
  // The ears grow out of the head: no line between.
  const root=[1,-1].flatMap(s=>[...q(-.2,5.3,s*3.4),5.6])
  part(mass,{blend:1.5,seed:9,fade:root,dye(){
    spot([24,84,9,60,11,38,20,17,34,10,50,7,66,-4,86,-3,112,12,130,50],ginger)
    spot([-24,84,-12,62,-17,42,-32,30,-56,22,-84,12,-112,18,-130,50],dark)
  }})
  // Face.
  for(const side of [far,-far]){
    const open=clamp(p.eyes[side>0?0:1])
    if(depth(1,0,side*.45)<.1)continue
    // Points on the bulge of the eye, x from the nose outwards.
    const e=(x,y)=>{const u=x*1.6,v=y*1.6+x*.12,back=(u*u+v*v)*.1;return q(5.25-.42*u-.9*back,.15+v,side*(2.95+.9*u-.42*back))}
    const xs=[-1.02,-.8,-.4,.1,.6,.9,1.03],low=x=>-.95*Math.sqrt(1-x*x*.9)+.04,high=x=>1.02*Math.sqrt(1-x*x*.88)-.04+.05*x,rest=x=>-.62+.42*x*x
    const ring=(size,raise)=>{
      const up=[],down=[]
      for(const x of xs){up.push(...e(x*size,mix(mix(rest(x),low(x),Math.min(1,open*2)),high(x),open)*size+raise));down.unshift(...e(x*size,low(x)*size+raise))}
      const c=curve(up);const d=curve(down);return closed([...c,...d])
    }
    if(open>.14){
      paint(ring(1.14,.05),ink,line)
      const hole=ring(1,-.04)
      paint(hole,iris,`rgb(${shine?60:225},${Math.round(shine*255)},0)`)
      within(hole,()=>{
        const gx=p.eyes[2]*.38,gy=p.eyes[3]*.32,g=e(gx,gy),h=e(gx+.1,gy),broad=Math.hypot(h[0]-g[0],h[1]-g[1])*10
        const lid=[];for(const x of xs)lid.push(...e(x,mix(low(x),high(x),open)-.1))
        paint(stroke(lid,1*z,1,1),'#a88f38',line)
        paint(oval(g[0],g[1],broad*Math.max(wide,.4)*.72,1.18*z),'#1f1410',line)
        const s=e(gx-side*.3-.05,gy+.38);if(open>.5)paint(oval(s[0],s[1],Math.min(.36,broad*.33)*z,.36*z),'#fffdf4',`rgb(255,${96+Math.round(shine*159)},0)`)
      })
    }else{
      const lid=[];for(const x of xs)lid.push(...e(x*1.08,rest(x)))
      paint(stroke(lid,.46*z,.25,.25),ink,line)
    }
  }
  if(depth(1,-.2,0)>-.25){
    if(jaw>.05){
      const m=[...q(6,-2.5,0),...q(5.4,-2.7,1.5),...q(4.8,-3.2-jaw*1.2,1.7),...q(5,-3.3-jaw*2.6,.9),...q(5.1,-3.4-jaw*2.8,0),...q(5,-3.3-jaw*2.6,-.9),...q(4.8,-3.2-jaw*1.2,-1.7),...q(5.4,-2.7,-1.5)]
      paint(blob(m),mouthy,deep)
      if(jaw>.35){
        paint(blob([...q(5,-3-jaw*1.2,.8),...q(5.5,-3-jaw*2.3,.5),...q(5.5,-3-jaw*2.4,-.5),...q(5,-3-jaw*1.2,-.8)]),pink,shaded)
        for(const s of [1,-1])paint(closed([...q(5.7,-2.7,s*1.25),...q(5.8,-2.8-jaw*.9,s*.95),...q(5.9,-2.6,s*.65)]),'#fffaf0',lit)
      }
    }
    for(const s of [1,-1])if(depth(1,-.3,s*.55)>0)paint(stroke([...q(6.5,-1.8,0),...q(6.45,-2.5,s*.12),...q(6,-2.95,s*.9),...q(5.35,-2.8,s*1.7)],.27*z,.6,.1),ink,line)
    paint(closed(curve([...q(6.3,-.75,.95),...q(6.55,-.62,0),...q(6.3,-.75,-.95),...q(6.55,-1.7,-.12),...q(6.55,-1.7,.12)],true)),rose,lit)
  }
  for(const s of [1,-1])if(depth(.5,0,s)>-.05)for(let i=0;i<3;i++)
    paint(stroke([...q(5.2,-1.9-i*.4,s*2.2),...q(4.4,-1.6-i*.8,s*5.6),...q(3.2,-1.9-i*1.3,s*9)],.12,1,.1),'#fffaf0',lit)
}

// Its day: it strolls over the platform from place to place, sits, washes, watches and naps. Now and then
// it goes through the grass to the tree, climbs it out of sight, comes over the big limb to the roof of
// the shelter and sleeps there in the ivy.
const late={head:0,look:0,ears:0,eyes:0,mouth:0,tail0:.1,tail1:.14,tail2:.18,tail3:.22,tail4:.26,tail5:.3,hip:.12,turn:.05}
const feet=['pawN','pawF','wristN','wristF','toeN','toeF','heelN','heelF','hockN','hockF']
// Change the stagger of each leg with its own footprint, never under a planted foot.
const fore=['shoulder','elbow','wrist','paw'],hind=['toe']
function stance(p,side,front,heading){
  const share=mirrorShare(heading),other=side==='N'?'F':'N'
  for(const name of front?fore:hind){
    const j=p[name+side],twin=stand[name+other]
    for(let i=0;i<4;i++)j[i]=mix(j[i],i===2?-twin[i]:twin[i],share)
  }
}
// Roll the heel off the ground as the hip passes the footprint. The knee bends
// forward at the intersection of two spheres around the hip socket and hock.
function hindStep(p,side,crouch=0){
  const toe=p['toe'+side],heel=p['heel'+side],hock=p['hock'+side],knee=p['knee'+side],thigh=p['thigh'+side]
  const [x,y,centre]=p.hip,z=centre+(side==='N'?2.6:-2.6)
  // Fold a lifted foot under the belly, but stand on tiptoe when the
  // front paws have reached the fork and the hind paw is still on the roof.
  const stretch=crouch*ease((-toe[1]-1)/5)
  const roll=.17+.78*ease((x-toe[0]+1)/8)-crouch*(.28+.5*ease((toe[1]-2)/4))+stretch
  heel[0]=toe[0]-3*Math.cos(roll);heel[1]=toe[1]+3*Math.sin(roll);heel[2]=toe[2]
  const lean=clamp((x-heel[0])*.33-1.5+crouch*.85+stretch,-3.6,3.6)
  hock[0]=heel[0]+lean;hock[1]=heel[1]+Math.sqrt(4.4**2-lean**2);hock[2]=heel[2]
  const dx=hock[0]-x,dy=hock[1]-y,dz=hock[2]-z,d2=dx*dx+dy*dy+dz*dz
  const femur=9.6,shin=7.8,along=(d2+femur**2-shin**2)/(2*d2)
  const bend=Math.sqrt(Math.max(0,femur**2-d2*along**2)/(dx*dx+dy*dy))
  knee[0]=x+dx*along-dy*bend;knee[1]=y+dy*along+dx*bend;knee[2]=z+dz*along
  thigh[0]=mix(x,knee[0],.35)-1.4;thigh[1]=mix(y,knee[1],.45);thigh[2]=mix(z,knee[2],.4)
  thigh[3]=5.15;knee[3]=3.05;hock[3]=1.85;heel[3]=1.65
}
const size=1.3,rest=poses.stand.turn[0],stroll={speed:42,wide:17,lift:3},climb={speed:27,wide:13.75,lift:2.6,gait:{duty:.625,bounce:.35}}
// The stones before us, the middle of the platform, before the shelter, its edge, beside the front post, the far end.
const low=[[1068,637],[894,528],[792,527],[978,598],[648,467],[562,441]].map(([x,y])=>place(x,y,platform.top,size))
const grass={...place(1224,546,platform.top,size),hides:true}
// Before the grass it stops and turns to it: from here the way in is straight, along an axis.
const gate=(([x,y])=>place(1224-x*140,546-y*140,platform.top,size))(toward(-112.5))
// The ledge from behind the trunk over the limb and along the roof to its ridge; the places on it by their number.
const ridge=[[1238,224],[1186,195],[1165,181],[1150,169.5],[1137,158.5],[1124,144],[1111,131],[1097,128],[1084,139],[1068,144],[1040,147],[1000,150.5],[960,152],[920,156],[890,162.5],[868,167],[850,159],[830,152.5],[810,146],[790,136],[772,127],[745,123.5],[720,119],[700,115.5],[684,110.5],[671,106.5]],tall=1.1
const upon=(i,lean)=>({x:ridge[i][0],y:ridge[i][1],scale:tall,lean,high:true,i})
const trunk={...upon(0,0),hides:true},roof=[upon(10,-4),upon(12,-3),upon(24,10)]
const roads=new Map()
function road(a,b){
  const key=[a.x,a.y,b.x].join()
  if(!roads.has(key)){
    const path=a.high?ledge(a.i<b.i?ridge.slice(a.i,b.i+1):ridge.slice(b.i,a.i+1).reverse(),tall):way([[a.x,a.y],[b.x,b.y]],platform.top,size)
    roads.set(key,a===trunk||b===trunk?limbRoad(path):path)
  }
  return roads.get(key)
}
const part=hour=>hour>18.9||hour<5?'night':hour>16.5?'dusk':'day'
// Where a span of its life begins: the one before it ends there.
const home=(n,hour)=>{const x=chance(n,811);return part(hour)!=='night'||x<.35?low[0]:x<.75?roof[1]:low[2]}
const walkTo=(add,m,to)=>{if(m.at!==to)go(add,m,road(m.at,to),m.at===trunk||to===trunk?climb:stroll,to)}
// To another place, and there to a side from which we see its face. To the roof and down it goes by the
// tree: into the grass, up behind the trunk where nobody sees it, out on the limb.
function visit(add,m,to){
  if(m.at===to)return
  if(!m.at.hides)add('stand',1.1,.4,'look',here(m))
  if(!!m.at.high!==!!to.high){
    if(!m.at.high)walkTo(add,m,gate)
    walkTo(add,m,m.at.high?trunk:grass)
    m.at=m.at.high?grass:trunk;m.turn=m.at.high?0:-22.5
    add('stand',0,6.5,'away',here(m))
    if(m.at===grass)walkTo(add,m,gate)
  }
  walkTo(add,m,to)
  face(add,m,open(m.turn))
}
function plan(add,dice,hour,m){
  const some=(a,b)=>a+(b-a)*dice(),now=part(hour)
  const next=(pose,move,stay,act)=>add(pose,move,stay,act,here(m)),left=()=>{if(m.turn>90){next('stand',1,.3,'look');face(add,m,22.5)}}
  const sleep=(a,b)=>{next('loaf',1.7,some(5,11),'rest');next('curl',2.2,some(a,b),'sleep')}
  const wake=()=>{
    next('loaf',2,some(3,6),'wake');next('loaf',.3,3.6,'yawn')
    next('stand',1.2,.5,'');next('bow',1.1,2.6,'stretch');next('stand',1,some(.6,1.6),'look')
  }
  // Another of the places in a list.
  const other=list=>{const rest=list.filter(one=>one!==m.at);return rest[Math.floor(dice()*rest.length)]}
  if(!m.at){
    m.at=home(m.n,hour);m.turn=22.5
    if(now==='night'&&m.at.high)sleep(40,90),wake()
    else next(now==='day'?'sit':'moon',1.3,some(6,11),now==='night'?'fireflies':now==='dusk'?'sun':'look')
  }
  const x=dice()
  if(m.at.high){
    // On the roof it sleeps, looks round from the ridge and goes down again.
    if(now==='dusk'){visit(add,m,roof[2]);left();next('moon',1.4,some(30,70),'sun');if(dice()<.6)visit(add,m,low[0]);return}
    if(!m.slept){if(m.at===roof[2])visit(add,m,roof[dice()<.5?0:1]);m.slept=true;sleep(now==='night'?90:50,now==='night'?200:120);wake();return}
    if(x<.45&&m.at!==roof[2]){visit(add,m,roof[2]);left();next(now==='night'?'moon':'sit',1.3,some(8,18),now==='night'?'moon':'look');if(dice()<.4)next('wash',1,some(7,11),'wash'),next('sit',.9,2,'look')}
    m.slept=false
    visit(add,m,other(low.slice(0,3)))
    return
  }
  if(now==='night'){
    // By night it looks at the lights in the grass or at the moon, makes its round and sleeps.
    if(x<.62){
      visit(add,m,other(low));left()
      const lights=dice()<.6;next(lights?'sit':'moon',1.4,some(9,20),lights?'fireflies':'moon')
    }else if(x<.8){visit(add,m,roof[1])}
    else{sleep(60,130);wake()}
  }else if(now==='dusk'){
    // It sits upright and looks at the sun, here or from the ridge of the roof.
    if(x<.3){visit(add,m,roof[2]);return}
    if(x<.7)visit(add,m,other(low))
    left();next('moon',1.4,some(18,40),'sun')
    if(dice()<.4)next('sit',1.2,some(2,4),'look'),next('wash',1,some(7,11),'wash'),next('sit',.9,2,'look')
  }else if(x<.16&&!m.slept)visit(add,m,roof[dice()<.5?0:1])
  else if(x<.28){next('loaf',1.7,some(9,20),'rest');next('loaf',.4,3.6,'yawn');next('stand',1.2,.5,'');next('bow',1.1,2.6,'stretch')}
  else{
    visit(add,m,other(low))
    const y=dice()
    if(y<.3)next('sit',1.2,some(1,3),'look'),next('wash',1,some(7,12),'wash'),next('sit',.9,some(1,3),'look')
    else if(y<.6)next('sit',1.2,some(7,13),'butterfly')
    else if(y<.85)next('sit',1.2,some(4,10),'look')
    else next('stand',.6,some(1,2.4),'look')
  }
}
// The end of a span: it gets up, goes to where the next one begins and sits down.
const close={time:72,whole:['walk','turn','away'],plan(add,dice,last,m){
  m.at=last.data.at;m.turn=axis(last.data.turn)
  const to=home(m.n+1,m.clock(m.end))
  if(last.pose==='curl')add('loaf',2,1.6,'wake',here(m))
  visit(add,m,to)
  if(Math.abs(m.turn-22.5)>1){add('stand',.8,.2,'look',here(m));face(add,m,22.5)}
  add('sit',1.3,3,'look',here(m))
}}
const at=life(11,plan,{close,part})
// Where it is, for those who keep out of its way: x, y, pixels for a centimetre. Nothing while it is away
// or not there where they ask: on the platform, or with "high" on the limb and the roof.
export function catAt(time,clock,settings,high=false){
  const {step,time:t}=at(time,clock,settings)
  if(step.act==='away'||!!step.data.at.high!==high)return null
  const {x,y,scale}=where(step,t);return [x,y,scale]
}
export function cat(){
  const p={},out={x:0,y:0,scale:1,lean:0,level:platform.top,rate:12,pose:p,wide:.6,shine:0,flat:false,deep:0}
  return {name:'cat',from:1,box:[-51,-55,54,22],size:2.85,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step
      if(act==='away')return null
      travel(p,poses[before.pose],poses[step.pose],move?clamp(t/move):1,late,feet)
      // Between carried high and laid round the paws the tail swings round the body, not through it.
      if(move&&t<move&&(poses[before.pose].tail3[1]>20)!==(poses[step.pose].tail3[1]>20))for(let i=2;i<6;i++){
        const from=late['tail'+i],k=clamp((t/move-from)/(1-from));p['tail'+i][2]+=Math.sin(ease(k)*Math.PI)*(i-1)*2.4
      }
      const u=t-move,stay=length-move,full=clamp(Math.min(u/.6,(stay-u)/.6)),on=ease(full)
      const add=(key,i,v)=>{p[key][i]+=v}
      // Breath, slower and deeper in sleep.
      const asleep=act==='sleep'?ease((t-move*.6)/4):before.act==='sleep'?1-ease(t/1.2):0
      const breath=Math.sin(time*mix(2.6,1.75,asleep)),deepness=mix(.5,1.1,asleep)
      add('mid',1,breath*.22*deepness);add('mid',3,breath*.2*deepness);add('chest',3,breath*.12*deepness);add('chest',1,breath*.1);add('hip',3,breath*.1*deepness)
      add('head',1,breath*.12)
      // The weight settles after a move.
      if(u>0&&u<1.2&&move>.8){const dip=Math.exp(-4.5*u)*Math.sin(9*u);for(const key of ['hip','mid','chest','neck','head'])add(key,1,-dip*.9)}
      // Eyes.
      let open=1
      const blink=sometimes(time,4.3,.34,21,.8),slow=sometimes(time,17,2.2,22,.7)
      if(blink>=0)open=1-hold(blink,0,.1,.17,.34)
      if(slow>=0)open=Math.min(open,1-hold(slow,0,.6,1,2.1))
      if(act==='rest')open*=.42+.2*Math.sin(time*.21)-.4*ease(t/length-.55)
      if(act==='wake')open*=ease((u-.2)/2.2)*.8
      if(act==='stretch'||act==='sleep')open=0
      p.eyes[0]=Math.min(p.eyes[0],1)*open;p.eyes[1]=p.eyes[0]
      if(asleep>0&&before.act!=='sleep'&&t<move*.7)p.eyes[0]=p.eyes[1]=(1-ease(t/move*1.8))*.4
      // Ears turn to sounds, one by one, and shake off the wind.
      for(const i of [0,1]){
        const e=sometimes(time+i*1.7,6.1,.9,31+i,.75),f=sometimes(time+i,9.3,.45,35+i,.6)
        if(e>=0)add('ears',i,(i?-1:1)*.9*hold(e,0,.14,.6,.9)*(1-asleep*.5))
        if(f>=0)add('ears',2,.35*Math.abs(Math.sin(f*21))*(1-f/.45))
      }
      // The tip of the tail has a life of its own.
      const calm=mix(1,.35,asleep),flick=sometimes(time,7.7,1.6,41,.8),lazy=Math.sin(time*.9)+.5*Math.sin(time*.53+1)
      const swing=flick>=0?Math.sin(flick*7.5)*Math.sin(flick/1.6*Math.PI):0
      if(step.pose!=='stand'&&step.pose!=='bow'){
        add('tail5',1,(Math.max(0,lazy)*.7+Math.abs(swing)*4.2)*calm);add('tail5',0,(lazy*.5+swing*2.4)*calm)
        add('tail4',1,Math.abs(swing)*1.7*calm);add('tail4',0,swing*.9*calm)
      }else for(let i=2;i<6;i++){const w=Math.sin(time*3-i*.7)*(i-1)*.55;add('tail'+i,0,w);add('tail'+i,2,w*1.4)}
      // The head.
      if(act==='look'||act==='rest'||act===''||act==='wake'){
        const a=act==='rest'?.35:1
        const yaw=glance(time,5.3,51,0)*34*a,pitch=glance(time,5.3,51,1)*9*a
        add('look',0,(yaw+6)*on);add('look',1,pitch*on);add('look',2,glance(time,5.3,51,2)*7*on*a)
        p.eyes[2]=glance(time+.15,5.3,51,0,.2)*.5*on
        add('ears',0,.3*on);add('ears',1,.3*on)
      }
      if(act==='walk'){
        const weight=ease(Math.min(t,length-t)/.3)
        add('look',1,(glance(time,2.7,54,1)*6-3)*weight);add('look',0,glance(time,2.7,54,0)*12*weight)
      }
      if(act==='sun'){
        // The warm light on the face: eyes half closed, a slow breath, sometimes a look at us.
        p.eyes[0]*=.62;p.eyes[1]*=.62
        add('look',0,(-13+glance(time,9,55,0,1.2)*5)*on);add('look',1,(-14+glance(time,9,55,1,1.2)*3)*on)
        const turnTo=sometimes(u,24,4,56,.6)
        if(turnTo>=0)add('look',0,hold(turnTo,0,.6,3.1,3.9)*on*56)
      }
      if(act==='fireflies'){
        // Small lights drift by in the grass below; it follows one, then another, and leans after them.
        const n=glance(time,3.4,57,0,1.6),high=glance(time,3.4,57,1,1.6)
        add('look',0,(n*30-4)*on);add('look',1,(high*13-3)*on);add('look',2,-n*5*on)
        p.eyes[2]=n*.45*on;p.eyes[3]=(high*.4-.1)*on;add('ears',0,.5*on);add('ears',1,.5*on);add('head',0,(.8+n*.4)*on);add('head',1,high*.7*on)
        const bat=sometimes(u,11,1.1,Math.floor(step.start),.6)
        if(bat>=0){const h=hold(bat,0,.22,.5,1.1);add('pawN',1,h*12);add('pawN',0,h*7);add('wristN',1,h*8.5);add('wristN',0,h*5);add('elbowN',1,h*3);add('elbowN',0,h*3)}
      }
      if(act==='butterfly'){
        // It follows something small that flutters by.
        const fy=Math.sin(u*1.1)*.6+Math.sin(u*2.7+1)*.35,fx=Math.sin(u*.63+2)*.8+Math.sin(u*1.9)*.2
        add('look',0,(fx*36+4)*on);add('look',1,(fy*13+9)*on);add('look',2,-fx*6*on)
        p.eyes[2]=fx*.5*on;p.eyes[3]=.4*on
        add('ears',0,.5*on);add('ears',1,.5*on);add('head',0,.7*on);add('head',1,.8*on)
        const bat=sometimes(u,8,1.1,Math.floor(step.start),.7)
        if(bat>=0){const h=hold(bat,0,.22,.5,1.1);add('pawN',1,h*13);add('pawN',0,h*6);add('wristN',1,h*9);add('wristN',0,h*4.5);add('elbowN',1,h*3);add('elbowN',0,h*2.5)}
      }
      if(act==='moon'){
        add('look',0,glance(time,11,52,0,1)*7*on);add('look',1,glance(time,11,52,1,1)*4*on)
        const turnTo=sometimes(u,30,4.5,53,.7)
        if(turnTo>=0){const h=hold(turnTo,0,.6,3.7,4.4)*on;add('look',0,h*48);add('look',1,-h*24)}
      }
      if(act==='wash'){
        // Licks the paw, then draws it over the ear, again and again.
        const round=4.6,k=u%round,lick=hold(k,0,.3,2.4,2.8)*on,rub=hold(k,2.5,2.9,4.1,4.6)*on,n=Math.sin(k*9.5)
        add('look',1,n*4.5*lick-7*rub);add('head',1,n*.5*lick-.6*rub);add('look',2,14*rub)
        add('pawN',1,n*-.5*lick);p.mouth[0]=.16*lick*(n>0?1:.4);p.mouth[1]=lick*clamp(n+.4)
        const r=rub*(.5-.5*Math.cos((k-2.7)*4.6)),way=hold(k,2.5,2.9,4.1,4.6)*on
        add('pawN',1,way*2+r*7);add('pawN',2,way*5);add('pawN',0,-way*2-r*3.5);add('wristN',2,way*4);add('wristN',1,way*1.5+r*3.5);add('elbowN',1,way*1.5+r*2)
      }
      if(act==='yawn'){
        const y=hold(u,.3,1.1,1.9,2.7)
        p.mouth[0]=y;add('look',1,y*17);add('ears',2,y*.6);add('head',1,y*1.2);p.eyes[0]*=1-hold(u,.2,.8,2.3,3.1);p.eyes[1]=p.eyes[0]
      }
      if(act==='stretch'){add('pawN',0,1.6*on);add('pawF',0,1.2*on);add('chest',1,-.8*on);add('look',1,6*on);add('hip',1,.6*on);const y=hold(u,.6,1.1,1.6,2.1);p.mouth[0]=.55*y}
      const steps=carry(p,out,step,t,rest,2.4,stance),high=!!data.at.high,goes=act==='walk'||act==='turn'
      out.branch=steps&&data.road.grip?data.road.on:null
      const crouch=out.branch?balance(p,steps,out.branch):0
      if(out.branch)out.done=steps.distance
      if(goes){
        const sway=(p.toeF[1]-p.toeN[1])*.21
        p.hip[2]+=sway;p.mid[2]+=sway*.45;p.tail0[2]+=sway;p.tail1[2]+=sway
        hindStep(p,'N',crouch);hindStep(p,'F',crouch)
        const side=1-2*mirrorShare(p.turn[0])
        for(let i=2;i<6;i++)p['tail'+i][2]*=side
      }
      // The tail is carried high and swings with the steps.
      if(steps)for(let i=2;i<6;i++){const w=Math.sin(steps.phase*Math.PI*2-i*.6)*(i-1)*.55*steps.going;add('tail'+i,2,w*1.2);add('tail'+i,1,steps.going*(i-1)*.5)}
      out.lean=mix(before.act==='away'?out.lean:where(before,before.length).lean||0,out.lean,ease(t/.5))
      out.rate=goes?24:asleep>.95?6:12
      out.high=high;out.flat=high;out.far=high?.03:0
      out.deep=high?0:hedge(out.x,out.y)
      out.wide=mix(1.05,.52,values.sunUp);out.shine=1-ease(values.sunUp*3)
      // The roof lies in the sun, the limb in the shade of the leaves.
      out.now=high?mix(.55,1,ease((1100-out.x)/50)):shade(out,values)
      return out
    },
    draw(b,state,sun){
      const {pose,wide,shine,lean,high,x,y,scale,branch}=state
      if(branch)branchShadow(b,state)
      leaning(b,sun,lean,sun=>drawCat(b,pose,sun,{wide,shine,branch}))
      if(high&&x>1090)behind(b,x,y,scale,-1)
    }}
}
