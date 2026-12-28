import {painter,coat,curve,closed,blob,stroke,oval,lit,shaded,deep,line as shadow,under} from './ink.js'
import {climbing,skull,chain,clamp,mix,ease,between,chance,choose} from './body.js'
import {life,welcome} from './life.js'
import {way,ledge,ways,shade,hedge} from './way.js'
import {edges,behind,trunk} from './tree.js'
import {bounds,leaps,acting,cling} from './squirrel-moves.js'
import {catAt} from './cat.js'
import {shibaAt} from './shiba.js'
import {platform} from '../layout.js'

// A red squirrel on the big tree behind the board.
const fur='#b9703a',pale='#f1e4cb',dusky='#8a4f2c',ink='#38241a',nutty='#c79a55'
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
// Upright on the hind feet, the fore paws before the breast.
const tall={...sit,hip:[-1.6,5.6,0,4.1],mid:[-.8,10.8,0,3.5],chest:[.4,15.2,0,2.9],neck:[1.2,17.8,0,2.2],head:[2.6,20.2,0,1],look:[2,0],
  thighN:[-.6,4.6,2.5,3.2],kneeN:[2.2,3.6,3.2,1.6],thighF:[-.6,4.6,-2.5,3.2],kneeF:[2.2,3.6,-3.2,1.6],
  shoulderN:[1.4,15,1.6,1.8],elbowN:[3.4,12.4,2.3,1.1],pawN:[5,13.6,1.2,.9],shoulderF:[1.4,15,-1.6,1.8],elbowF:[3.4,12.4,-2.3,1.1],pawF:[5,13.6,-1.2,.9],
  tail0:[-4.8,3.2,0],tail1:[-9.8,3.4,0],tail2:[-14.2,6.4,0],tail3:[-16.6,11.6,0],tail4:[-21.6,14.6,0]}
// The face goes down to the paws.
const wash={...sit,chest:[1.6,11.6,0,3],neck:[3,13.8,0,2.3],head:[4.8,15.4,0,1],look:[-26,0],
  elbowN:[4.8,10.4,2.6,1.1],pawN:[7.8,13.2,1.3,.9],elbowF:[4.8,10.4,-2.6,1.1],pawF:[7.8,13.2,-1.3,.9]}
// The hind foot at the viewer reaches the neck, the head leans to it.
const scratch={...sit,hip:[-2,4.4,.6,4.2],mid:[-.6,8.2,.4,3.7],chest:[1.4,11,0,3],neck:[3,12.8,-.4,2.3],head:[5,14.2,-.8,1],look:[-10,-24],
  thighF:[.2,5,-2.8,3.2],kneeF:[3.5,6,-4.4,1.6],heelF:[.3,9,-5.2,1],toeF:[2.3,13.4,-4.3,1],
  elbowN:[4,7.4,1.9,1.1],pawN:[5.6,4.4,1.4,.9],elbowF:[3.8,7.6,-1.7,1.1],pawF:[5.8,4.8,-1,.9]}
// Alarm: the head is up, the tail stands over the back.
const flag={...run,chest:[5,5.2,0,3.1],neck:[7.6,7.4,0,2.3],head:[9.4,9.6,0,1],look:[6,0],shoulderN:[5,4.4,1.6,2],shoulderF:[5,4.4,-1.6,2],
  tail0:[-8,6,0],tail1:[-11.2,10.4,0],tail2:[-10.8,16,0],tail3:[-8.2,21,0],tail4:[-12.6,25.4,0]}
// Nose and fore paws at the ground.
const dig={...run,hip:[-5.4,6.2,0,3.9],mid:[-.2,6.2,0,3.5],chest:[4.4,4.6,0,3.1],neck:[7.2,4.4,0,2.3],head:[9.2,4.2,0,1],look:[-40,0],
  thighN:[-5,5,2.2,3],thighF:[-5,5,-2.2,3],shoulderN:[4.6,3.9,1.6,2],shoulderF:[4.6,3.9,-1.6,2],
  tail0:[-8,7,0],tail1:[-11.4,10.2,0],tail2:[-15.8,11.6,0],tail3:[-20.4,10.4,0],tail4:[-25,12.8,0]}
// Head down on the bark: the breast comes off it, the nose looks out.
const hang={...run,mid:[.2,5.2,0,3.4],chest:[5,6.4,0,3.1],neck:[7.4,9,0,2.3],head:[8.8,11.8,0,1],look:[34,0],shoulderN:[5,5.2,1.6,2],elbowN:[6,2.8,2.3,1.1],shoulderF:[5,5.2,-1.6,2],elbowF:[6,2.8,-2.3,1.1]}
export const poses={run,sit,long,short,tall,wash,scratch,flag,dig,hang}

// The brush: thin at the root, broad in the middle. It is a round body with tufts of hair all about it that lie towards
// the tip, so it stays soft from every side: long from aside, a round bush where it points at us.
const hairs=24,wide=t=>mix(1.1,4.2,ease(t/.5))*(1-.9*ease((t-.6)/.42))
const tufts=[],lines=[]
for(let k=0;k<7;k++)for(let j=0;j<12;j++)tufts.push([.17+k*.118+(chance(k,j,61)-.5)*.07,(j+k%2*.5+(chance(k,j,64)-.5)*.5)*Math.PI/6,(.5+.8*chance(k,j,62))*(1-k*.06),.7+.5*chance(k,j,65)])
for(let k=0;k<6;k++)for(let j=0;j<4;j++)lines.push([.18+k*.115+(chance(k,j,63)-.5)*.08,(j+k*.38+chance(k,j,66)*.5)*Math.PI/2,(k+j)%2?'#6e3c22':'#cf8a4e'])
function brush(b,p,view,sun,width){
  const {paint}=b,keys=['tail0','tail1','tail2','tail3','tail4'],flat=curve(keys.flatMap(k=>[p[k][0],p[k][1]]),false,hairs/4),aside=curve(keys.flatMap(k=>[p[k][2],0]),false,hairs/4)
  // The middle line, and two directions across it that go along without turning about it.
  const line=[],unit=([x,y,z])=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]}
  let real=0,seen=0,across=null
  for(let i=0;i<=hairs;i++){
    const c=[flat[2*i],flat[2*i+1],aside[2*i]],k=Math.min(i,hairs-1),way=unit([flat[2*k+2]-flat[2*k],flat[2*k+3]-flat[2*k+1],aside[2*k+2]-aside[2*k]])
    const n=across||[-way[1],way[0],0],d=n[0]*way[0]+n[1]*way[1]+n[2]*way[2]
    across=unit(n.map((v,j)=>v-way[j]*d))
    line.push({c,way,n:across,m:[way[1]*across[2]-way[2]*across[1],way[2]*across[0]-way[0]*across[2],way[0]*across[1]-way[1]*across[0]],at:view(...c),r:wide(i/hairs)})
    if(i){const q=line[i-1];real+=Math.hypot(c[0]-q.c[0],c[1]-q.c[1],c[2]-q.c[2]);seen+=Math.hypot(line[i].at[0]-q.at[0],line[i].at[1]-q.at[1])}
  }
  // A place of the brush: t along it, turned by so much about it, so far from its middle, in shares of its breadth and centimetres.
  const spot=(t,turn,share,out=0)=>{
    const f=clamp(t)*hairs,i=Math.min(hairs-1,Math.floor(f)),u=f-i,q=line[i],w=line[i+1],r=wide(t)*share+out,x=Math.cos(turn)*r,y=Math.sin(turn)*r,more=Math.max(0,t-1)*20
    return view(...[0,1,2].map(j=>mix(q.c[j]+q.n[j]*x+q.m[j]*y,w.c[j]+w.n[j]*x+w.m[j]*y,u)+w.way[j]*more))
  }
  // All pieces go round the same way, so they make one shape.
  const piece=(path,points)=>{let area=0;for(let i=0;i<points.length;i++){const [x,y]=points[i],[u,v]=points[(i+1)%points.length];area+=x*v-u*y}closed((area<0?points.reverse():points).flat(),path)}
  const body=(path,size,x=0,y=0,grow=()=>1)=>{
    let last=null
    line.forEach(({at,r},i)=>{
      const q=[at[0]+x*r,at[1]+y*r,size(r,i/hairs)*grow(i)]
      if(q[2]>.02){
        path.moveTo(q[0]+q[2],q[1]);path.arc(q[0],q[1],q[2],0,Math.PI*2);path.closePath()
        if(last){const dx=q[0]-last[0],dy=q[1]-last[1],l=Math.hypot(dx,dy);if(l>.05){const u=-dy/l,v=dx/l;piece(path,[[last[0]+u*last[2],last[1]+v*last[2]],[q[0]+u*q[2],q[1]+v*q[2]],[q[0]-u*q[2],q[1]-v*q[2]],[last[0]-u*last[2],last[1]-v*last[2]]])}}
      }
      last=q[2]>.02?q:null
    })
    return path
  }
  // Where it points at us the tufts are short and broad and lie round the edge.
  const long=clamp(seen/real),slim=ease((long-.55)/.37),path=body(new Path2D(),r=>r)
  const tuft=(from,to,w)=>{
    const dx=to[0]-from[0],dy=to[1]-from[1],l=Math.hypot(dx,dy)
    if(l<.1)return
    const u=-dy/l*w,v=dx/l*w,x=from[0]+dx*.55,y=from[1]+dy*.55
    piece(path,[[from[0]+u,from[1]+v],[x+u*.62,y+v*.62],[to[0],to[1]],[x-u*.62,y-v*.62],[from[0]-u,from[1]-v]])
  }
  const most=mix(.5,2.6,slim)
  for(const [t,turn,reach,w] of tufts){
    const from=spot(t,turn,mix(.35,.72,slim)),to=spot(t+.15,turn+.5*(1-slim),1,reach*mix(.5,1,slim))
    // How far it looks out of the brush.
    let out=99;for(const {at,r} of line)out=Math.min(out,Math.hypot(to[0]-at[0],to[1]-at[1])-r)
    if(out<.04)continue
    const k=out>most?1-(out-most)*.85/Math.hypot(to[0]-from[0],to[1]-from[1]):1
    tuft(from,[mix(from[0],to[0],k),mix(from[1],to[1],k)],w*mix(1.8,1,slim))
  }
  for(const [t,turn,out] of [[1.09,0,0],[1.03,0,.55],[1.03,2.1,.6],[1.03,4.2,.6]])tuft(spot(.9,turn,out?.4:0),spot(t,turn,.4,out),.45)
  const middle=body(new Path2D(),(r,t)=>mix(.62,.42,ease((long-.3)/.5))*r*Math.min(1,.3+2.2*t)*mix(ease((t-.12)/.3)*ease((.98-t)/.4),1,slim),sun.x*.2,sun.y*.16)
  // Lines of hair on the side that we see; they are lost where they would point at us.
  const drawn=[]
  for(const [t,turn,colour] of lines){
    const a=spot(t,turn,.8),c=spot(t,0,0),facing=ease(((a[2]-c[2])/(wide(t)*.8)-.25)/.45)
    if(facing<.05)continue
    const m=spot(t+.07,turn,.8),e=spot(t+.14,turn,.84),l=Math.hypot(e[0]-a[0],e[1]-a[1]),w=.5*facing*ease((l/(real*.14)-.45)/.35)
    if(w>.03)drawn.push([stroke([a[0],a[1],m[0],m[1],e[0],e[1]],w,.2,.05),colour])
  }
  const inside=()=>{paint(middle,fur);for(const [path,colour] of drawn)paint(path,colour)}
  const all=new Path2D(),bright=new Path2D();all.rect(-99,-99,198,198);bright.addPath(path,new DOMMatrix([1,0,0,1,sun.x*sun.m*2.6,sun.y*sun.m*2.6]))
  const draw=()=>{
    // The short brush gets a soft hem, so no ink is caught between its tufts.
    const hem=.55*(1-slim)
    for(const [g,colour,fill] of [[b.g,ink,dusky],[b.m,shadow,shaded]]){
      g.lineJoin='miter';g.miterLimit=mix(1.2,3,slim)
      for(const [style,size] of [[colour,width*1.7+hem],[fill,hem]])if(size>.02){g.strokeStyle=style;g.lineWidth=size;g.stroke(path)}
    }
    paint(path,dusky,shaded)
    b.within(path,()=>{
      inside()
      b.g.globalCompositeOperation='multiply';b.g.fillStyle='#e9e2f6';b.g.fill(all);b.g.globalCompositeOperation='source-over'
      b.within(bright,()=>{paint(all,dusky,lit);inside()})
    })
  }
  return {line,draw,body}
}

export function drawSquirrel(b,p,sun,{forward,up,yaw=0,food=0,nut=0,paws=false,leg=false,width=.42,bend}){
  const {paint}=b,view=bend||climbing(forward,up),paintPart=painter(b,sun,width,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,step:.5,...how})
  const near=view(0,0,1)[2]>=0?'N':'F',far=near==='N'?'F':'N',back=view(0,1,0)[2]
  const h=view(...p.hip),m=view(...p.mid),n=view(...p.chest),o=view(...p.neck)
  const hind=side=>{const t=view(...p['thigh'+side]);part(chain(view,p['thigh'+side],p['knee'+side],p['heel'+side],p['toe'+side]),{blend:1.2,seed:4,share:side===far&&back<.6?deep:shaded,fade:side===near&&back<.8?[t[0],t[1]-1.5,4.2]:undefined})}
  const fore=side=>{const s=view(...p['shoulder'+side]);part(chain(view,p['shoulder'+side],p['elbow'+side],p['paw'+side]),{blend:1,seed:5,share:side===far&&back<.6?deep:shaded,fade:[s[0],s[1],3.6]})}
  const mark=coat([h[0]*2-m[0],h[1]*2-m[1],h[0],h[1],m[0],m[1],n[0],n[1],o[0],o[1]],[p.hip[3],p.hip[3],p.mid[3],p.chest[3],p.neck[3]].map(r=>r*(view(0,1,0)[1]*(o[0]-h[0])-view(0,1,0)[0]*(o[1]-h[1])>0?1:-1)))
  const belly=()=>{
    // Darker along the back.
    if(back>.3)paint(mark([-.05,-.5,.4,-.6,.8,-.45,1.1,0,.8,.45,.4,.6,-.05,.5]),'#ad6635')
    if(back<.5)paint(mark([.1,-.6,.3,-.35,.6,-.3,.85,0,1,0,1,-1.9,.5,-1.9,.1,-1.9]),pale)
  }
  const spine=chain(view,p.hip,p.mid,p.chest,p.neck,[p.head[0],p.head[1],p.head[2],2])
  // The tail lies behind the body, and those parts of it that are nearer to us lie over it.
  const tail=brush(b,p,view,sun,width),trunkLine=curve([h,m,n,o].flatMap(j=>[j[0],j[1]]),false,3),trunkDeep=curve([h,m,n,o].flatMap(j=>[j[2],0]),false,3)
  const nearer=tail.line.map(({at,r})=>{let best=1e9,deep=0;for(let i=0;i<trunkLine.length;i+=2){const l=Math.hypot(at[0]-trunkLine[i],at[1]-trunkLine[i+1]);if(l<best){best=l;deep=trunkDeep[i]}}return ease((at[2]-deep-.4)/1.1)})
  const over=()=>{if(nearer.some(w=>w>.02))b.within(tail.body(new Path2D(),r=>r+2.4,0,0,i=>nearer[i]),tail.draw)}
  if(back>.6){
    // Seen from above, back, haunches and shoulders are one shape with a waist, the feet come out from under it.
    tail.draw()
    for(const s of 'FN'){part(chain(view,p['knee'+s],p['heel'+s],p['toe'+s]),{blend:.8,seed:4});part(chain(view,p['elbow'+s],p['paw'+s]),{blend:.8,seed:5})}
    const [dx,dy]=[o[0]-h[0],o[1]-h[1]],l=Math.hypot(dx,dy)||1
    part([...spine,...['thighN','kneeN','thighF','kneeF','shoulderN','elbowN','shoulderF','elbowF'].flatMap((_,i,all)=>i%2?[]:chain(view,p[all[i]],p[all[i+1]]))],{blend:2.6,seed:3,dye(){
      belly()
      // The pen shows where a haunch lies on the body.
      for(const s of 'FN'){
        const t=view(...p['thigh'+s]),k=view(...p['knee'+s]),side=(t[0]-h[0])*-dy+(t[1]-h[1])*dx>0?1:-1
        const at=(along,out)=>[t[0]+(dx*along-dy*side*out)/l,t[1]+(dy*along+dx*side*out)/l]
        paint(stroke([...at(-1.6,-1.7),...at(.9,-1.8),...at(2.6,-.6),k[0]+dx/l*1.5,k[1]+dy/l*1.5],.42,.1,.3),'#6e3c22',shadow)
      }
    }})
    over()
  }else{
    hind(far);fore(far)
    tail.draw()
    part(spine,{blend:2,dye:belly})
    if(leg){fore(near);hind(near)}else{hind(near);if(food<=.02&&!paws)fore(near)}
    over()
  }
  // What it carries home between the teeth.
  const load=()=>{const c=q(4.7,-1.5,0);part([c[0],c[1],.3+nut*.9,c[0],c[1]+.7,.9*nut],{colour:nutty,seed:2,blend:.5})}
  const face=climbing(forward,up),centre=view(p.head[0],p.head[1],p.head[2]),tilt=Math.cos(yaw*Math.PI/180),slant=Math.sin(yaw*Math.PI/180)
  const {flat:q,limb,depth,round}=skull(centre,[0,p.look[0],p.look[1]],1.12,3,0,(f,u,s)=>face(f*tilt-s*slant,u,f*slant+s*tilt))
  const away=depth(0,0,1)<0?1:-1
  // Seen from above the ears lie on the head, turned back and to the sides.
  const above=ease((depth(0,1,0)-.35)/.4),ears=()=>{for(const side of [away,-away]){
    const back=above*1.5,out=side*above*1.3
    part(limb([-.7-back*.2,1.8,side*1.4,1],[-1.1-back*.6,4,side*1.9+out*.6,.55+above*.3],[-1.1-back*.5,3.6,side*1.9+out*.5,.6+above*.3],[-1.5-back,6,side*2.2+out,.12]),{blend:.6,seed:7,colour:dusky,fade:[...q(-.4-back*.2,.8+above,side*(.8+above*.6)),2.6-above]})
  }}
  if(nut>.05&&depth(1,0,0)<=-.3)load()
  if(above<.5)ears()
  const both=(...j)=>[1,-1].flatMap(s=>j.map(([f,u,z,r])=>[f,u,z*s,r]))
  part(limb([0,0,0,2.8],[0,0,0,2.8],...both([1,-.8,.9,1.9],[1,-.8,.9,1.9]),[2.2,-.2,0,1.6],[3.2,-.8,0,1.1]),{blend:1.1,seed:9,fade:[...q(-.8,2.2,1.4),2.2,...q(-.8,2.2,-1.4),2.2],dye(){
    // From behind and above the pale cheeks draw back under the chin.
    const shown=ease((depth(1,-.3,0)+.6-Math.max(0,back-.25)*1.6)/.2)
    if(shown>.02){const out=[];for(const [a,e] of [[0,-16],[30,-18],[60,-34],[100,-54],[180,-88],[-100,-54],[-60,-34],[-30,-18]])out.push(...round(a,mix(-88,e,shown)));paint(blob(out),pale)}
  }})
  if(above>=.5)ears()
  for(const side of [away,-away]){
    if(depth(.4,.15,side*.9)<.15)continue
    const e=q(1.35,.75,side*2.45),x=q(2.35,.75,side*2.05),wide=clamp(Math.hypot(x[0]-e[0],x[1]-e[1]),.45,1)
    if(p.eyes[0]>.4){paint(oval(e[0],e[1],1.12*wide+.1,1.15),pale);paint(oval(e[0],e[1],.86*wide,.9),'#20130e',shadow);paint(oval(e[0]-.25,e[1]-.35,.27),'#fffdf4','#ff6000')}
    else paint(stroke([...q(.6,.8,side*2.6),...q(1.4,.5,side*2.5),...q(2.2,.8,side*2.1)],.4,.4,.4),ink,shadow)
  }
  if(nut>.05&&depth(1,0,0)>-.3)load()
  if(depth(1,0,0)>-.3)paint(oval(...q(4.1,-.45,0),.42),ink,shadow)
  if(food>.02){
    const c=view(8.1,12.2,0);part([c[0],c[1],.9+food*.5,c[0],c[1]-.9*food,.6+food*.3],{colour:nutty,seed:2,blend:.5});fore(near)
  }else if(paws&&back<=.6){if(view(1,0,0)[2]>.4)fore(far);fore(near)}
}

const awake=(m,settings)=>{const hour=m.clock(m.time);return hour>6.6&&hour<17.6&&welcome(settings,'squirrel',m.time)}
// The cat is on the roof, or comes over the limb: then it leaves the high places to it. "from": as far to the right as x.
const roofed=(m,settings,from)=>{for(let t=0;t<64;t+=1){const q=catAt(m.now+t,m.clock,settings,true);if(q&&q[0]>from)return true}return false}
// It has three haunts, for a while each: the trunk, the roof of the shelter, the platform.
const haunt=time=>{const a=chance(Math.floor(time/240),139);return a<.66?0:a<.85?1:2}
// It comes there only when it cannot be on its way in another one any more.
const moved=time=>haunt(time)!==haunt(time-62)
const rad=Math.PI/180
// A run: quick from the first bound, softer at its ends.
const sped=s=>ease(s)*.45+clamp(s)*.55
const twist=(from,to)=>.17+Math.abs(ways(from,to))/340
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
// So many bounds for a way: none is longer than the squirrel can leap.
const count=(dice,long)=>Math.max(1,Math.ceil(long/(27+6*dice())))
// Something of the list by lot, and it is kept in mind.
const lot=(dice,m,list)=>{const one=choose(dice,list,m.past??=[]);m.past.unshift(one);m.past.length=Math.min(3,m.past.length);return one}
// What it does where it sits, some things one after the other; "until": when it must be off again.
function sitting(add,dice,m,until,here,list){
  const some=(a,b)=>a+(b-a)*dice(),x=dice(),most=x<.4?1:x<.8?2:3
  for(let k=0;k<most&&m.now<until;k++){
    const what=lot(dice,m,list)
    if(what==='eat')add('sit',0,some(4,13),'eat',here())
    else if(what==='seat')add('sit',0,some(1.5,5),'seat',here())
    else if(what==='wash')add('wash',.35,2.9*Math.floor(some(1,3.9))+some(.2,.5),'wash',here())
    else if(what==='scratch')add('scratch',.35,1.7*Math.floor(some(1,2.9)),'scratch',here())
    else add('tall',.4,some(1.4,4.2),'tall',here())
    add('sit',what==='eat'||what==='seat'?0:.35,some(.3,1.6),'seat',here())
  }
}

// On the trunk: it lies between the back plate with the tree and the bush, the sign and the fence before it.
// The bark is a sheet that is rolled up: round, degrees about the trunk (-90 its left edge, 0 before us,
// 90 its right edge, 180 behind), and y. The squirrel runs on this sheet along one of the sixteen axes
// (0 to the right, 90 up, 180 to the left): so its way winds round the tree, and its body lies along it.
const bark=.44,bush=402,seat=[1149.5,166.5],fork=[-22,184]
// How a body lies on the round trunk: bent, so that head and tail go round with it. a: cosine, b: sine of
// its axis; slope: how far the edge of the trunk leans, pixels to the right for one down.
// thick: the trunk from its middle to its edge there. "pinned": what lies behind the edges is laid on them.
const edge=Math.PI/2,even=bark/rad
function bent(angle,a,b,slope,thick,pinned){
  const s0=Math.sin(angle),c0=Math.cos(angle)
  return (f,u,side)=>{
    const over=(f*a+side*b)/thick,high=f*b-side*a,to=pinned?clamp(angle+over,-edge,edge):angle+over,rest=(angle+over-to)*thick,s=Math.sin(to),c=Math.cos(to)
    return [thick*(s-s0)+u*s+rest*c-high*slope,-high,thick*(c-c0)+u*c-rest*s]
  }
}
// The trunk itself, seen from somebody at x, y.
function bole(x,y,scale){
  const path=new Path2D(),n=trunk.length-1,line=k=>[[trunk[0][k],60],...trunk.map(one=>[one[k],one[0]]),[trunk[n][k],440]].map(([px,py])=>[(px+(k===1?-1.2:1.2)-x)/scale,(py-y)/scale])
  for(const p of [...line(1),...line(2).reverse()])path.lineTo(...p)
  path.closePath()
  return path
}
export function climber(){
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),day=awake(m,settings)&&haunt(m.time)===0&&!roofed(m,settings,1090)
    if(!day){add('run',0,m.time?4:.5,'away');return}
    add('run',0,m.been?some(4,16):some(1,6),'away')
    if(haunt(m.now)!==0||moved(m.now)||roofed(m,settings,1090))return
    m.been=true
    const begun=m.now,here=more=>({from:[m.round,m.y],to:[m.round,m.y],old:m.axis,axis:m.axis,...more})
    const face=axis=>{if(Math.abs(ways(m.axis,axis))>1)add('run',0,twist(m.axis,axis),'twist',here({axis:m.axis+ways(m.axis,axis)}));m.axis=axis}
    const wait=(a,b)=>add('run',0,some(a,b),'cling',here())
    // Runs along an axis up or down to a height, every time at a pace of its own.
    const dash=(axis,y)=>{
      face(axis)
      const long=(m.y-y)/Math.sin(axis*rad),data=here({long,n:count(dice,long)});m.round+=Math.cos(axis*rad)*long/bark;m.y=y;data.to=[m.round,m.y]
      add('run',0,Math.max(.24,long/some(58,96)),'dash',data)
    }
    // A stop on the bark: it waits, hangs head down, scolds, or runs back a bit and comes again.
    const stop=(axis,brief)=>{
      const what=brief?'cling':lot(dice,m,[[5,'cling'],[2.6,'hang'],[1.1,'alarm'],[1.3,'back']])
      if(what==='hang'){face(-90);add('hang',.35,some(1.6,4.6),'hang',here());add('run',.35,some(.1,.5),'cling',here())}
      else if(what==='alarm'){add('flag',.25,.7*Math.floor(some(2,5)),'alarm',here());add('run',.3,some(.2,.8),'cling',here())}
      else if(what==='back'){
        const y=clamp(m.y+Math.sin(axis*rad)*some(16,40),226,338)
        wait(.2,.7)
        if(m.y>210&&(y-m.y)*Math.sin(axis*rad)>10){dash(axis>0?axis-180:axis+180,y);wait(.3,1.4)}
      }else if(brief)wait(.12,.5)
      else wait(.4,2.2)
    }
    // Round and round between two heights, with stops on our side of the trunk: some in the middle, some at its
    // edge, where it is seen from the side. Now and then in short bursts. Gives false when it has had enough half way.
    const wind=(axis,y,often,enough=0)=>{
      const turn=360*bark*Math.abs(Math.tan(axis*rad)),way=Math.sin(axis*rad)<0?1:-1,side=Math.cos(axis*rad)>0?1:-1,y0=m.y,round=m.round,burst=dice()<.3
      face(axis)
      for(let k=0;k<12;k++){
        // Places of this round, the first one that it passes first.
        const all=(burst?[some(-62,-30),some(-14,14),some(30,62)]:[dice()<.55?some(-35,30):(dice()<.5?-1:1)*some(48,64)]).sort((a,b)=>(a-b)*side)
        for(const at of all){
          const high=y0+way*(((at-round)*side%360+360)%360/360+k)*turn
          if(high>=345||high<=196||(high-m.y)*way<14||(y-high)*way<24||dice()>(burst?.75:often))continue
          dash(axis,high);stop(axis,burst&&dice()<.7)
          if(enough&&high>222&&dice()<enough)return false
        }
      }
      dash(axis,y)
      return true
    }
    const steep=()=>{const x=dice();return x<.5?22.5:x<.88?45:67.5}
    // Down head first, the same way round or the other one: that begins below the limb.
    const home=()=>{
      const b=steep(),often=some(.15,.6)
      if(dice()<.6&&m.y>=fork[1]-1)wind(-b,bush,often)
      else{if(m.y<222)dash(-90,some(222,230));if(dice()<.5)wait(.3,1.2);wind(b-180,bush,often)}
    }
    // Up out of the bush. The winding ends where the big limb begins; so it passes the left edge below the limb.
    const a=steep()
    m.axis=180-a;m.y=bush;m.round=fork[0]+(bush-fork[1])/Math.tan(a*rad)/bark
    if(!wind(180-a,fork[1],some(.2,.7),.16)){home();return}
    if(dice()<.35){dash(90,some(146,158));stop(90);dash(-90,fork[1])}
    if(dice()<.66&&m.now-begun<24){
      const limb=()=>here({limb:true})
      face(135)
      add('sit',.55,some(.5,1.5),'seat',here({limb:true,mount:true}))
      sitting(add,dice,m,begun+34,limb,[[5,'eat'],[2,'wash'],[1.6,'tall'],[1.1,'scratch'],[1.2,'seat']])
      m.axis=-45;add('run',.5,.3,'leave',here({limb:true}))
    }else stop(90)
    home()
  }
  const at=life(131,plan,{span:300}),p={},frame={forward:[0,1,0],up:[0,0,1],yaw:0,food:0,nut:0,paws:false,leg:false,width:.42},place={pose:p,frame,x:0,y:0,scale:1.3,level:-.2,flat:true,now:.62,far:.04,rate:12,front:true,back:false,whole:null}
  return {name:'squirrel',from:1,box:[-36,-36,36,36],size:1.3,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,length,move,data}=step
      if(act==='away')return null
      const s=act==='dash'?sped(t/length):0,{from,to,long=0}=data,round=mix(from[0],to[0],s)*rad,y=mix(from[1],to[1],s),[l,r]=edges(y),sin=Math.sin(round),cos=Math.cos(round)
      const axis=mix(data.old,data.axis,act==='twist'?ease(t/length):1)*rad,a=Math.cos(axis),b=Math.sin(axis)
      place.x=(l+r)/2+(r-l)/2*sin;place.y=y
      let ahead=[a*cos,b,-a*sin],up=[sin,0,cos],g=0
      // The trunk leans and grows thicker: the way on the picture says where the nose goes.
      const [m,n]=edges(y-16),[j,k]=edges(y+16),slope=((j+k)/2-(m+n)/2+((k-j)-(n-m))/2*sin)/32
      ahead[0]-=ahead[1]*slope
      // Counted from the middle that we see, -180..180. From the tip of the tail to the nose it reaches round the trunk.
      const angle=round-Math.round(round/Math.PI/2)*Math.PI*2,thick=(r-l)/2/place.scale,tail=-29*a/thick,nose=13*a/thick,wide=8*Math.abs(b)/thick,low=angle+Math.min(tail,nose)-wide,high=angle+Math.max(tail,nose)+wide
      place.front=low<edge&&high>-edge;place.back=high>edge||low<-edge
      place.whole=bent(angle,a,b,slope,thick,false);place.pinned=bent(angle,a,b,slope,thick,true)
      frame.bend=place.whole
      if(data.limb){
        // To the big limb and back: there it turns round first.
        g=data.mount?ease(t/move):act==='leave'?1-ease((t-.3)/(length-.3)):1
        const q=act==='leave'?ease(t/.28)*Math.PI:0,on=[-.97*Math.cos(q),.08*Math.cos(q),.2+.8*Math.sin(q)],lies=frame.bend
        place.x=mix(place.x,seat[0],g);place.y=mix(place.y,seat[1],g)-Math.sin(g*Math.PI)*3
        ahead=unit(ahead.map((v,i)=>mix(v,on[i],g)));up=unit(up.map((v,i)=>mix(v,[-.05,1,.05][i],g)))
        const sits=climbing(ahead,up),share=ease(g/.4)
        frame.bend=g>=.4?null:(f,u,s)=>{const x=lies(f,u,s),y=sits(f,u,s);return [0,1,2].map(i=>mix(x[i],y[i],share))}
        place.front=true;place.back=false
      }
      frame.forward=ahead;frame.up=up;place.act=act;place.rate=/dash|twist|leave|alarm|scratch|wash/.test(act)||t<move?24:12
      between(p,poses[before.pose]||run,poses[step.pose],move?ease(t/move):1)
      let wave=time*2,strong=ease(clamp(Math.min(t,length-t)/.25))
      if(act==='dash'){
        // Where the trunk is thinner than the sheet is wide, the prints lie closer together, so they stay on their places.
        const q=long*s,less=(thick/even-1)*ease(Math.min(q,long-q)/5),[on,beat]=bounds(p,q,long,data.n,poses,.45,(print,up)=>[(print-q)*(1+a*a*less),up,(print-q)*a*b*less])
        frame.yaw=frame.food=0;frame.paws=frame.leg=false;wave=beat*Math.PI*2;strong=on
      }else acting(p,frame,step,before,t,time,g>.5?climbing(ahead,up)(0,0,1)[2]>=0?'N':'F':'F',1-g)
      cling(p,1-g,wave,strong)
      return place
    },
    draw(b,{pose,frame,front,back,whole,pinned,x,y,scale},sun){
      if(!back)return drawSquirrel(b,pose,sun,frame)
      // Round the edge: first all that looks out beside the trunk, then what lies on our side of it.
      drawSquirrel(b,pose,sun,{...frame,bend:whole})
      behind(b,x,y,scale)
      if(front)b.within(bole(x,y,scale),()=>drawSquirrel(b,pose,sun,{...frame,bend:pinned}))
    }}
}

// Over the limb and with a leap to the roof, or out of the grass over the platform. The ways are pixels of the painting.
const high=ledge([[1236,222],[1186,192],[1158,180],[1136,163],[1116,142],[1099,130],[1081,141.5],[1052,145],[1020,149],[1000,150.5],[960,152],[920,156],[904,159]],1.25)
const floors=[[[1224,546],[1194,573],[1112,559],[1064,548]],[[1224,546],[1206,584],[1150,590]]].map(points=>way(points,platform.top,1.3))
// Centimetres of the way until x.
const until=(road,x)=>{let d=0;while(d<road.length&&road.at(d).x>x)d+=.5;return d}
// Between these two it leaps from the end of the limb to the roof.
const limb=until(high,1107),roof=until(high,1069)
const low=.225
// The slope of the limb under a body, without its small bends.
const slant=d=>{let sum=0;for(let k=-8;k<=8;k+=4)sum+=high.at(d+k).lean;return sum/5}
// Where the nose points on a way: a sharp corner is taken in a few steps, not in one.
const heading=(road,d)=>{let sum=0;for(let k=-15;k<=15;k+=5)sum+=road.at(d+k).turn;return sum/7}
export function squirrel(){
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),haunts=haunt(m.time)
    if(!awake(m,settings)||haunts===0){add('run',0,m.time?4:.5,'away');return}
    add('run',0,m.been?some(6,28):some(1,6),'away')
    if(haunt(m.now)!==haunts||moved(m.now))return
    // It does not run past the nose of the dog or the cat: only when the platform stays empty it comes there.
    const met=()=>{for(let t=0;t<46;t+=1)for(const who of [shibaAt,catAt]){const q=who(m.now+t,m.clock,settings);if(q&&q[0]>930&&q[0]<1290&&q[1]>400&&q[1]<660)return true}return false}
    const down=!met()&&(haunts===2||dice()<.55)
    if(!down&&roofed(m,settings,0))return
    m.been=true
    const up=!down,road=up?high:floors[dice()<.6?0:1],begun=m.now,course=(d,back)=>heading(road,d)+(back?180:0)
    let d=0,turn=course(0,false),nut=false
    const here=more=>({road,from:d,to:d,old:turn,axis:turn,nut,...more})
    const face=to=>{const sweep=ways(turn,to);if(Math.abs(sweep)>1)add('run',0,twist(turn,to),'twist',here({axis:turn+sweep}));turn=to}
    const dash=to=>{
      const back=to<d,long=Math.abs(to-d)
      if(long<3)return
      face(course(d,back));add('run',0,Math.max(.3,long/some(42,72)),'dash',here({to,back,long,n:count(dice,long)}));d=to;turn=course(d,back)
    }
    const leap=to=>{const back=to<d;face(course(d,back));add('run',0,.66,'leap',here({to,back}));d=to;turn=course(d,back)}
    const wait=(a,b)=>add('run',0,some(a,b),'cling',here())
    // It scolds with the tail, or buries a nut that it holds between the teeth.
    const scold=()=>{add('flag',.25,.7*Math.floor(some(2,5)),'alarm',here());add('run',.3,some(.2,.7),'cling',here())}
    const bury=()=>{face(Math.cos(turn*rad)>0?22.5*Math.round(dice()):180-22.5*Math.round(dice()));add('dig',.3,some(2.6,3.8),'bury',here());nut=false;add('run',.35,some(.2,.9),'cling',here())}
    // It sits down with its face to us, not always to the same side.
    const sit=()=>{
      const left=Math.cos(turn*rad)>0?dice()<.6:dice()<.35,x=dice()
      face(left?x<.6?22.5:45:x<.6?157.5:135)
      add('sit',.42,some(.4,1.5),'seat',here())
      sitting(add,dice,m,begun+(up?32:16),here,[[5,'eat'],[2,'wash'],[1.7,'tall'],[1.1,'scratch'],[1.2,'seat']])
      add('run',.4,.15,'cling',here())
    }
    const stop=()=>dice()<.14?scold():dice()<.3?wait(.12,.4):wait(.4,2)
    // Places on its way out and the last one.
    const least=up?roof+8:50,goal=up?some(roof+14,road.length):some(road.length*.66,road.length)
    if(up){
      for(const x of [1138,1118])if(dice()<.6){dash(until(high,x+some(-4,4)));stop()}
      dash(limb);wait(.4,1.4)
      if(dice()<.1){scold();dash(0);return}
      leap(roof);wait(.15,1)
    }
    for(let k=0;k<3&&goal-d>40&&dice()<.75;k++){
      dash(Math.max(least,d+some(.3,.7)*(goal-d)));stop()
      // Something was not right: off home again.
      if(k===0&&dice()<.1){if(up){dash(roof);wait(.1,.5);leap(limb)}dash(0);return}
    }
    dash(goal)
    if(dice()<.12)scold()
    else{
      sit()
      if(dice()<.4&&m.now-begun<(up?30:17)){
        // One nut is taken along to another place.
        const to=clamp(d+(d-least>30&&dice()<.7?-1:1)*some(18,40),least,road.length),x=road.at(to).x
        // It buries it only in the ivy of the roof or among the leaves on the platform.
        nut=dice()<.75&&(up?x<1003:x<1140);dash(to)
        if(nut)bury();else if(m.now-begun<(up?26:14))sit()
        else wait(.3,1)
      }
    }
    if(up){dash(roof);wait(.2,1);leap(limb);wait(.1,.6)}
    else if(dice()<.5&&d>80){dash(d-some(20,35));stop()}
    dash(0)
  }
  const at=life(151,plan,{span:300}),p={},frame={forward:[-1,0,0],up:[0,1,0],yaw:0,food:0,nut:0,paws:false,leg:false,width:.42},place={pose:p,frame,x:0,y:0,scale:1,level:platform.top,flat:false,now:1,far:.03,rate:12,grass:0,lift:0,hop:0}
  return {name:'squirrel',from:1,box:[-35,-34,35,25],size:2.4,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,length,move,data}=step
      if(act==='away')return null
      const {road,from,to,long=0,back}=data,up=road===high,k=t/length,way=back?-1:1,look=(up?5:13)*rad
      const s=act==='dash'?sped(k):act==='leap'?ease((k-.17)/.6):0,d=mix(from,to,s),spot=act==='leap'?{...road.at(from),lean:0}:road.at(d)
      let h=act==='dash'||act==='leap'?heading(road,d)+(back?180:0):act==='twist'?mix(data.old,data.axis,ease(k)):data.axis,lean=up?slant(d):0
      place.act=act;place.x=spot.x;place.y=spot.y;place.lift=0
      if(act==='leap'){
        // Through the air it lies along its arc: first the nose goes up, then down.
        const a=road.at(from),b=road.at(to)
        place.x=mix(a.x,b.x,s);place.y=mix(a.y,b.y,s)-13*4*s*(1-s);lean=mix(slant(from),slant(to),s)+way*18*Math.sin(s*Math.PI*2)
      }
      h*=rad;const l=lean*rad
      // The body lies along its way, on the bent limb too.
      const tilted=([a,b,c])=>[a*Math.cos(l)+b*Math.sin(l),b*Math.cos(l)-a*Math.sin(l),c]
      frame.forward=tilted([-Math.cos(h),-Math.sin(h)*Math.sin(look),Math.sin(h)*Math.cos(look)]);frame.up=tilted([0,Math.cos(look),Math.sin(look)])
      place.scale=spot.scale;place.flat=place.up=up;place.now=up?.8:shade(place,values);place.far=up?.04:.02
      place.grass=up?0:2.4;place.deep=up?0:hedge(place.x,place.y);place.rate=/dash|leap|twist|alarm|scratch|wash|bury/.test(act)||t<move?24:12
      frame.nut=!data.nut?0:act==='bury'?1-ease((t-move-(length-move)*.55-.12)/.2):1;place.hop=0
      between(p,poses[before.pose]||run,poses[step.pose],move?ease(t/move):1)
      if(act==='dash'||act==='leap'){
        frame.yaw=frame.food=0;frame.paws=frame.leg=false
        // A place of the way as the body has it: a print stays where it is while the body bends and turns over it.
        const view=climbing(frame.forward,frame.up),[fx,fy]=view(1,0,0),[ux,uy]=view(0,1,0),turned=fx*uy-ux*fy
        const print=(e,rise)=>{
          if(up){const q=road.on(e),x=(q[0]-place.x)/place.scale,y=(q[1]-place.y)/place.scale;return [(x*uy-ux*y)/turned,(fx*y-x*fy)/turned+rise,0]}
          const q=road.at(clamp(e,0,road.length)),more=e-clamp(e,0,road.length),a=q.turn*rad,x=(q.x-place.x)/place.scale-Math.cos(a)*more,z=(q.y-place.y)/place.scale/low+Math.sin(a)*more
          return [-x*Math.cos(h)+z*Math.sin(h),rise,-(z*Math.cos(h)+x*Math.sin(h))]
        }
        if(act==='leap')leaps(p,k,poses,name=>{const o=name==='toe'?-3.2:7.4;return [from,to].map((e,i)=>print(e+way*o,.7).map((v,j)=>mix(v,[o,.7,0][j],i?ease((k-.72)/.28):1-ease(k/.2))))})
        else{
          const [,beat]=bounds(p,long*s,long,data.n,poses,up?.7:1,(e,rise)=>{
            // At its ends it stands as it does without moving.
            const q=long*s,share=ease(Math.min(q,long-q)/5),o=print(from+way*e,rise),flat=[e-q,rise,0];return o.map((v,i)=>mix(flat[i],v,share))
          })
          place.hop=2.3*(.5-.5*Math.cos(beat*Math.PI*2))
        }
      }else acting(p,frame,step,before,t,time,Math.cos(h)<0?'N':'F')
      return place
    },
    draw(b,{pose,frame,up,x,y,scale,hop},sun){
      if(!up)under(b,-8,8,2.2,.3,hop*.6)
      drawSquirrel(b,pose,sun,frame)
      if(up&&x>1105)behind(b,x,y,scale,-1)
    }}
}
