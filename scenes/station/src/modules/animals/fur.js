import {clamp} from './body.js'
import {closed} from './ink.js'

// Marks that lie on a round body itself: turned to any side and bent in any pose it wears the same coat.
const rad=Math.PI/180
const spline=(joints,q)=>{
  const i=Math.min(joints.length-2,Math.floor(q)),t=q-i,at=n=>joints[clamp(n,0,joints.length-1)],a=at(i-1),b=at(i),c=at(i+1),d=at(i+2)
  return b.map((v,k)=>.5*(2*v+(c[k]-a[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(3*v-a[k]-3*c[k]+d[k])*t*t*t))
}
// Half of the breadth of a mark in degrees from the line of the back, at a place 0..1 of the body.
const breadth=(edge,s)=>{
  let i=1;while(i<edge.length-1&&edge[i][0]<s)i++
  const [x,a]=edge[i-1],[y,b]=edge[i],t=clamp((s-x)/(y-x))
  return s<edge[0][0]||s>edge[edge.length-1][0]?0:a+(b-a)*t*t*(3-2*t)
}
// joints: [forward, up, side, radius] from the hip to the neck; view: of body.js; base: colour of the fur.
// marks: [colour, [[place, half of the breadth], ..]]; places: 0 behind the tail, 1/4 the hip, 1 the neck.
// Gives a painter for "dye" of ink.js.
export function pelt(view,joints,base,marks){
  const last=joints.length-1,rings=[],deep=(f,u,s)=>view(f,u,s)[2]
  const ring=(q,back)=>{
    const c=spline(joints,q),a=spline(joints,Math.max(0,q-.06)),b=spline(joints,Math.min(last,q+.06))
    let tf=b[0]-a[0],tu=b[1]-a[1],ts=b[2]-a[2];const l=Math.hypot(tf,tu,ts)||1;tf/=l;tu/=l;ts/=l
    // Across the body: to its left side and to its back.
    let sf=-ts*tf,su=-ts*tu,ss=1-ts*ts;const m=Math.hypot(sf,su,ss)||1;sf/=m;su/=m;ss/=m
    const nf=su*ts-ss*tu,nu=ss*tf-sf*ts,ns=sf*tu-su*tf
    const lean=back||clamp((b[3]-a[3])/l,-.9,.9),r=back?c[3]*Math.sqrt(1-back*back):c[3],k=back?c[3]*back:0,f=c[0]-tf*k,u=c[1]-tu*k,s=c[2]-ts*k
    const dn=deep(nf,nu,ns),ds=deep(sf,su,ss),dt=deep(tf,tu,ts),wide=Math.hypot(dn,ds)*Math.sqrt(1-lean*lean),turn=Math.atan2(ds,dn)/rad
    const open=wide<1e-4?dt*lean<0?180:0:Math.acos(clamp(dt*lean/wide,-1,1))/rad,rim=1.05+.3*(1-Math.abs(dt))**2
    return {turn,open,dt,deep:deep(f,u,s),place:(1+q-(back||0)*.54)/(last+1),
      at(angle,out){const e=out?rim:1,x=Math.cos(angle*rad)*r*e,y=Math.sin(angle*rad)*r*e,p=view(f+nf*x+sf*y,u+nu*x+su*y,s+ns*x+ss*y);return [p[0],p[1]]}}
  }
  for(const back of [.995,.93,.75,.5,.25])rings.push(ring(0,back))
  for(let i=0;i<=24;i++)rings.push(ring(i/24*last,0))
  // A piece between two rings and two angles of each; at the rim of the body it goes on a little.
  const piece=(a,b,[from,to],[start,end],path)=>{
    const out=[],n=7
    for(let i=0;i<=n;i++)out.push(...a.at(from+(to-from)*i/n,i===0&&from<=a.turn-a.open+.5||i===n&&to>=a.turn+a.open-.5))
    for(let i=n;i>=0;i--)out.push(...b.at(start+(end-start)*i/n,i===0&&start<=b.turn-b.open+.5||i===n&&end>=b.turn+b.open-.5))
    closed(out,path)
  }
  const seen=(one,half,round)=>[Math.max(-half,one.turn+round-one.open),Math.min(half,one.turn+round+one.open)]
  const along=Math.max(...rings.map(r=>Math.abs(r.dt)))>.35,order=rings.slice(1).map((b,i)=>[rings[i],b]),jobs=[]
  // Seen along the body its near parts hide the far ones: then it is laid from the far end, fur and all.
  // One mark between two rings.
  const mark=([a,b],edge,path)=>{
    const p=breadth(edge,a.place),q=breadth(edge,b.place)
    if(p>.5||q>.5)for(const round of [-360,0,360]){
      let x=seen(a,p,round),y=seen(b,q,round)
      if(x[0]>=x[1]&&y[0]>=y[1])continue
      // It ends between the two.
      if(x[0]>=x[1])x=[0,0].fill(clamp((x[0]+x[1])/2,-180,180))
      if(y[0]>=y[1])y=[0,0].fill(clamp((y[0]+y[1])/2,-180,180))
      piece(a,b,x.map(v=>v-round),y.map(v=>v-round),path)
    }
  }
  if(!along)return paint=>{for(const [colour,edge] of marks){const path=new Path2D();for(const pair of order)mark(pair,edge,path);paint(path,colour)}}
  // The far ones first, each with the marks of its neighbours: so no seam shows between them.
  for(const i of order.map((_,i)=>i).sort((x,y)=>order[x][0].deep+order[x][1].deep-order[y][0].deep-order[y][1].deep)){
    const [a,b]=order[i]
    if(a.open>1||b.open>1){const path=new Path2D();piece(a,b,[a.turn-a.open,a.turn+a.open],[b.turn-b.open,b.turn+b.open],path);jobs.push([path,base])}
    for(const [colour,edge] of marks){
      const path=new Path2D()
      for(let k=Math.max(0,i-1);k<=Math.min(order.length-1,i+1);k++)mark(order[k],edge,path)
      jobs.push([path,colour])
    }
  }
  return paint=>{for(const [path,colour] of jobs)paint(path,colour)}
}
