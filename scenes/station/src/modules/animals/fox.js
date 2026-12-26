import {painter,under,curve,closed,blob,stroke,oval,lit,shaded,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes} from './body.js'
import {pelt} from './fur.js'
import {life,travel,glance,visit,round,welcome} from './life.js'
import {way,ways,place,here,face,go,open,where,carry,axis,toward,gaits} from './way.js'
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
  head:[19.6,35.6,0,1],look:[26,0,0],eyes:[1,1,0,0],ears:[0,0,0],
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
export const poses={stand,sit,curl,prowl,fly,dive}
const joints=8,tailKeys=[...Array(joints).keys()].map(i=>'tail'+i)

// The coat: red over the back and the sides, white below and at the breast.
const coat=[[fur,[[0,180],[.2,170],[.34,140],[.46,122],[.58,112],[.7,104],[.8,92],[.9,84],[1,80]]]]
export function drawFox(b,p,sun,{shine=0,width=.34}={}){
  const {paint,within}=b,view=facing(p.turn[0]),paintPart=painter(b,sun,width,ink),part=(limbs,how)=>paintPart(limbs,{colour:fur,step:.7,...how})
  const across=Math.cos(p.turn[0]*Math.PI/180),toUs=Math.sin(p.turn[0]*Math.PI/180),near=across>=0?'N':'F',far=near==='N'?'F':'N'
  const n=view(...p.chest),skin=pelt(view,[p.hip,p.mid,p.chest,p.neck],cream,coat),low=p.hip[1]<12
  {const x=['paw','toe'].flatMap(k=>[view(...p[k+'N'])[0],view(...p[k+'F'])[0]]),h=view(...p.hip)[0];under(b,Math.min(...x,h-5)-1.5,Math.max(...x,h+5)+1.5,2.4,low?1.4:.4)}
  // Thin legs: dark from the joint down to the point of the foot.
  const leg=(side,front,how)=>{
    const j=(front?['shoulder','elbow','wrist','paw']:['thigh','knee','hock','heel','toe']).map(name=>p[name+side]),s=j.map(q=>view(...q)),m=front?1:2,a=s[m],c=s[m+1],k=front?.35:.05
    const x=mix(a[0],c[0],k),y=mix(a[1],c[1],k),dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,end=s[s.length-1]
    part(chain(view,...j),{blend:front?2:2.4,rim:false,...how,dye(){
      const dark=(lift,colour)=>paint(blob([x-uy*5-ux*lift,y+ux*5-uy*lift,x-uy*1.2-ux*(lift+2),y+ux*1.2-uy*(lift+2),x+uy*1.4-ux*(lift-1.4),y-ux*1.4-uy*(lift-1.4),x+uy*5-ux*(lift+1),y-ux*5-uy*(lift+1),end[0]+7,end[1]+5,end[0]-7,end[1]+5]),colour)
      dark(1.6,'#97331f');dark(0,sock)
    }})
  }
  const dim=ease((.62-Math.abs(across))/.34),root=(name,r)=>{const q=view(...p[name]);return [q[0],q[1],r]}
  const thigh=()=>{const a=view(...p['thigh'+near]),k=view(...p['knee'+near]),dx=a[0]-k[0],dy=a[1]-k[1],l=Math.hypot(dx,dy)||1,r=p.thighN[3];return [a[0]+dx/l*r,a[1]+dy/l*r,r*1.9]}
  const arm=()=>leg(near,true,{seed:5,fade:root('shoulder'+near,p.shoulderN[3]*2)})
  // The long tail: thin at its root, broad, and pointed again, with a white end.
  const line2=[];for(const key of tailKeys)line2.push(...view(...p[key]).slice(0,2))
  const c=curve(line2,false,4),count=c.length/2-1,radius=i=>{const q=Math.min(joints-1,i/4),a=Math.min(joints-2,Math.floor(q));return mix(p['tail'+a][3],p['tail'+(a+1)][3],q-a)}
  const drawTail=()=>{
    const limbs=[];for(let i=0;i<count;i++)limbs.push(c[2*i],c[2*i+1],radius(i),c[2*i+2],c[2*i+3],radius(i+1))
    part(limbs,{blend:.8,seed:3,fade:[c[0],c[1],6],dye(){
      const spot=(t,off)=>{const i=clamp(t)*count,a=Math.min(count-1,Math.floor(i)),f=i-a,dx=c[2*a+2]-c[2*a],dy=c[2*a+3]-c[2*a+1],l=Math.hypot(dx,dy)||1;return [c[2*a]+dx*f-dy/l*off,c[2*a+1]+dy*f+dx/l*off]}
      // Its end is lighter in two steps with a ragged edge.
      const tip=(from,colour,seed)=>{
        const edge=[];for(let k=-4;k<=4;k++)edge.push(...spot(from+(k%2?.055:-.012)+.018*Math.sin(k*2.3+seed),k*1.6))
        const e=spot(1,0),f=spot(.97,0),ux=e[0]-f[0],uy=e[1]-f[1],l=Math.hypot(ux,uy)||1,side=[];for(const t of [.8,.9,1])side.push(...spot(t,9))
        const other=[];for(const t of [1,.9,.8])other.push(...spot(t,-9))
        paint(closed([...edge,...side,e[0]+ux/l*6,e[1]+uy/l*6,...other]),colour)
      }
      for(const [a,z,o] of [[.2,.42,.6],[.32,.6,-1.6],[.36,.64,2.2]])paint(stroke([...spot(a,o),...spot((a+z)/2,o*1.25),...spot(z,o*.9)],.5,.05,.05),hair)
      // Seen along its length the tail is a row of rings: what is nearer to us lies over the rest.
      const flat=(a,z)=>{const [x,y]=spot(a,0),[u,v]=spot(z,0),j=i=>p['tail'+Math.round(i*(joints-1))],m=j(a),n=j(z);return Math.hypot(u-x,v-y)/Math.hypot(n[0]-m[0],n[1]-m[1],n[2]-m[2])}
      if(flat(.57,1)>.62)tip(.62,glow,0),tip(.7,cream,1)
      else{
        const rings=(a,z,colour)=>{for(let i=0;i<=8;i++){const t=mix(a,z,i/8),[x,y]=spot(t,0),r=radius(t*count)*1.12+.5;paint(oval(x,y,r,r),colour)}}
        rings(.62,1,glow);rings(.71,1,cream)
        if(view(...p.tail7)[2]<view(...p.tail4)[2])rings(.1,.58,fur)
      }
    }})
  }
  const tailNear=view(...p.tail4)[2]>view(...p.mid)[2]
  // The white breast: long hair that hangs from the neck in points.
  const bib=()=>{
    const [cf,cu,cs,cr]=p.chest,[nf,nu,ns]=p.neck,down=clamp((nu-cu)/6),q=(f,u,s,r)=>[f,u,s,r]
    part([...chain(view,q(nf+.6,nu-.4,ns,4.7),q(mix(nf,cf,.6)+3.4,mix(nu,cu,.6),mix(ns,cs,.6),4.6),q(cf+cr*.62,cu-1.4,cs,3.6)),...chain(view,q(cf+cr*.6,cu-1,cs,3.2),q(cf+cr*.95,cu-cr*.75-3.4*down,cs,.25)),
      ...[1,-1].flatMap(s=>chain(view,q(nf+.6,nu-2,ns+s*2.6,2.8),q(mix(nf,cf,.8)+2.6,cu-.6-1.6*down,cs+s*5.4,.25)))],{colour:cream,blend:1.6,seed:8,fade:[...view(...p.neck).slice(0,2),6,...view(cf,cu+2,cs).slice(0,2),5]})
  }
  const front=toUs>.7,other=()=>leg(far,true,{share:dim,seed:2,fade:root('shoulder'+far,front?8:6)})
  leg(far,false,{share:dim,seed:1});if(!front)other()
  if(toUs<-.8)arm()
  if(!tailNear)drawTail()
  const headFirst=toUs<-.35&&view(...p.head)[2]<n[2]-2,lead=()=>drawHead(b,p,view,part,shine)
  if(headFirst)lead()
  if(toUs<-.2)bib()
  part(chain(view,p.hip,p.mid,p.chest,p.neck,...(headFirst?[]:[[p.head[0],p.head[1],p.head[2],3.6]])),{blend:3.2,colour:cream,dye(){
    skin(paint)
    if(Math.abs(across)>.4)for(const [f,u,g,v] of [[-6,3.6,-1,3.9],[-3,1.6,2.4,1.8],[5,3,9,3.4]]){const s=across>0?3.4:-3.4,[a,x]=[p.mid[0]+f,p.mid[1]+u],[d,y]=[p.mid[0]+g,p.mid[1]+v];paint(stroke([...view(a,x,s).slice(0,2),...view((a+d)/2,(x+y)/2+.5,s).slice(0,2),...view(d,y,s).slice(0,2)],.4,.05,.05),hair)}
  }})
  if(toUs>=-.2&&!front)bib()
  leg(near,false,{blend:2.6,seed:4,fade:thigh()})
  if(front)other()
  if(toUs>=-.8)arm()
  if(front)bib()
  if(tailNear&&!low)drawTail()
  if(!headFirst)lead()
  // Asleep it lays the tail over its nose.
  if(tailNear&&low)drawTail()
}

// How high the red of the head ends, in degrees, at so many degrees from the nose to the side.
const edge=[[0,-20],[20,-21],[38,-21],[56,-15],[74,-4],[92,8],[112,12],[132,4],[156,-12],[180,-20]]
const border=az=>{let i=1;while(i<edge.length-1&&edge[i][0]<az)i++;const [a,x]=edge[i-1],[c,y]=edge[i];return mix(x,y,clamp((az-a)/(c-a)))}
function drawHead(b,p,view,part,shine){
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
}

const size=1.5,rest=stand.turn[0]
const stroll={speed:44,wide:21,lift:3},trot={gait:gaits.trot,speed:104,wide:25,lift:3.8},run={gait:gaits.bound,speed:196,wide:31,lift:5}

// IN THE TWILIGHT it stands far away on the track. It comes and goes behind the end of the platform, or along the
// rails and far away over the meadow.
const stage=place(352,441,ground,size),point=[stage.x,stage.y],near=[point,[446,437]],track=[point,[337.5,421],[446,421.6]]
const quick=[{gait:gaits.bound,speed:290,wide:42,lift:6},{gait:gaits.trot,speed:138,wide:28,lift:4}]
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
const inside=(x,y)=>x>70&&x<318&&y>496&&y<642&&Math.hypot((x-172)/118,(y-716)/60)>1.2&&Math.abs(x-245+(y-465)*.9)>34&&Math.abs(x-175+(y-470)*1.67)>34
function walkTo(add,m,to,pace){
  if(m.at===to)return
  const line=path(m.at,to)
  if(m.at.hides)m.turn=axis(line.first)
  go(add,m,line,pace,to)
}
function plan(add,dice,hour,m,settings){
  const some=(a,b)=>a+(b-a)*dice(),next=(pose,move,stay,act)=>add(pose,move,stay,act,here(m)),one=list=>list[Math.floor(dice()*list.length)]
  if(!m.at){m.at=edges[0];m.turn=180}
  if(m.at.hides){
    const when=visit(m.now,m.clock,settings)
    if(when&&m.seen!==when[0]&&m.now>=when[0]&&m.now<when[0]+4){m.seen=when[0];far(add,dice,m);return}
    if(when&&m.seen!==when[0]&&m.now<when[1]&&m.now>when[0]-14||!night(hour)||!dark(m,-14)||!dark(m,22)||!comes(settings,m.now)||m.pause>0){m.pause=(m.pause||0)-1;next('stand',0,1.5,'away');return}
    // It runs in, stops and looks round.
    m.left=2+Math.floor(dice()*4)
    walkTo(add,m,one(spots.slice(1)),run)
    next('stand',.3,some(.8,1.8),'look')
    return
  }
  const leave=()=>{
    walkTo(add,m,one(edges),dice()<.6?run:trot);m.pause=7+Math.floor(dice()*20)
  }
  if(!dark(m,16)||m.left<=0||!comes(settings,m.now)){leave();return}
  const x=dice()
  m.left--
  if(x<.36){
    // It sits down with its face to us; the long tail lies behind it.
    face(add,m,open(m.turn));next('sit',1,some(6,13),'watch');next('stand',.9,.4,'look')
  }else if(x<.7&&hunt(add,dice,m,some)){m.left--}
  else if(x<.78&&dark(m,62)){
    face(add,m,open(m.turn));next('sit',1,some(2,4),'watch');next('curl',1.7,some(18,34),'sleep');next('sit',1.6,some(2,4),'watch');next('stand',.9,.5,'look')
  }else next('stand',.4,some(2.4,4.6),'sniff')
  if(dice()<.75)walkTo(add,m,one(spots.filter(to=>to!==m.at)),dice()<.45?stroll:trot)
}
// A mouse in the grass: it hears it, creeps nearer, leaps high and comes down with the nose first.
function hunt(add,dice,m,some){
  const reach=(turn,far)=>{const [x,y]=toward(turn),k=m.at.scale*far;return place(m.at.x+x*k,m.at.y+y*k,ground,size)}
  const turn=[0,180,22.5,157.5,-22.5,-157.5].map(a=>[Math.abs(ways(m.turn,a))+dice()*70,a]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]).find(a=>{const to=reach(a,112);return inside(to.x,to.y)})
  if(turn===undefined)return false
  face(add,m,turn)
  const next=(pose,move,stay,act)=>add(pose,move,stay,act,here(m)),creep=reach(turn,26),to=reach(turn,112)
  next('stand',.3,some(1.2,2.4),'listen')
  add('prowl',0,.55+26/22,'walk',{road:path(m.at,creep),pace:{speed:22,wide:15,lift:2.4},at:creep,turn,low:true});m.at=creep
  next('prowl',.2,some(1.2,2.2),'aim')
  add('dive',0,.86,'leap',{road:path(m.at,to),at:to,turn});m.at=to;m.turn=turn
  next('dive',.12,some(1.4,2.6),'dig');next('stand',.7,some(.7,1.4),'look')
  return true
}
// The visit in the twilight.
function far(add,dice,m){
  const some=(a,b)=>a+(b-a)*dice(),from=dice()<.4?'track':'near',to=dice()<.7?'near':'track',next=(pose,move,stay,act)=>add(pose,move,stay,act,here(m)),home=m.at
  const way=(name,out,at)=>{const line=distant[name][out];if(!out)m.turn=axis(line.first);go(add,m,line,quick[name==='track'?0:1],at)}
  way(from,0,stage);face(add,m,rest)
  next('stand',.5,some(2,3.4),'sniff');next('stand',.4,some(5,8),'watch')
  if(from!=='track'||to!=='track'){next('sit',1,some(6,13),'watch');next('stand',.9,some(1,2),'look')}
  way(to,1,stage);m.at=home;m.pause=6
}
const late={head:0,look:0,ears:0,eyes:0,tail0:.1,tail1:.12,tail2:.15,tail3:.18,tail4:.2,tail5:.22,tail6:.25,tail7:.28,hip:.12,turn:.05}
const feet=['pawN','pawF','wristN','wristF','toeN','toeF','heelN','heelF','hockN','hockF']
// It is away at the end of every span.
const close={time:17,whole:['walk','turn','leap'],plan(add,dice,last,m){
  m.at=last.data.at;m.turn=axis(last.data.turn)
  if(!m.at.hides&&last.act!=='away'){
    if(last.pose==='curl')add('sit',1.2,.4,'watch',here(m))
    // From the far track it goes home behind the platform.
    if(m.at===stage)go(add,m,distant.near[1],quick[1],stage);else walkTo(add,m,edges[0],run)
  }
  m.at=edges[0];add('stand',0,1,'away',here(m))
}}
// Turns the body round its middle: the nose goes up.
function pitch(p,angle){
  const [f,u]=p.mid,c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
  for(const key in p){const j=p[key];if(j.length!==4||key==='eyes')continue;const x=j[0]-f,y=j[1]-u;j[0]=f+x*c-y*s;j[1]=u+x*s+y*c}
  p.look[1]+=angle*.7
}
export function fox(){
  const at=life(307,plan,{span:round*2,close}),p={},out={pose:p,x:0,y:0,level:ground,scale:1,grass:0,deep:0,lift:0,rate:12,far:0,shine:0,width:.34}
  return {name:'fox',from:1,box:[-76,-78,76,20],size:2.02,
    at(time,values,settings,clock){
      const {step,before,time:t}=at(time,clock,settings),{act,move,length,data}=step
      if(act==='away')return null
      travel(p,poses[before.act==='away'?step.pose:before.pose],poses[step.pose],move?clamp(t/move):1,late,feet)
      const u=t-move,stay=length-move,on=ease(clamp(Math.min(u/.5,(stay-u)/.5))),add=(key,i,v)=>{p[key][i]+=v},moves=act==='walk'||act==='turn'||act==='leap'
      const asleep=act==='sleep'?ease((t-move*.6)/3):0,breath=Math.sin(time*mix(2.8,1.8,asleep))
      add('mid',3,breath*mix(.14,.4,asleep));add('chest',3,breath*mix(.1,.2,asleep));add('head',1,breath*.12)
      // Eyes and ears.
      let wide=1
      const blink=sometimes(time,4.7,.32,313,.85),slow=sometimes(time,13,1.8,314,.6)
      if(blink>=0)wide=1-hold(blink,0,.1,.16,.32)
      if(slow>=0&&act==='watch')wide=Math.min(wide,1-.85*hold(slow,0,.5,1,1.7))
      if(act==='sleep')wide=0
      p.eyes[0]=Math.min(p.eyes[0],1)*wide;p.eyes[1]=p.eyes[0]
      for(const i of [0,1]){const e=sometimes(time+i*1.9,4.6,.8,321+i,.8);if(e>=0)add('ears',i,(i?-1:1)*hold(e,0,.12,.5,.8)*(1-asleep*.6))}
      if(act==='look'||act==='watch'){
        const a=act==='watch'?.8:1
        add('look',0,(glance(time,4.2,331,0,.4)*36*a+(act==='watch'?14:6))*on);add('look',1,glance(time,4.2,331,1,.4)*8*on);add('look',2,glance(time,4.2,331,2,.4)*7*on);p.eyes[2]=glance(time+.15,4.2,331,0,.2)*.5*on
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
      if(act==='dig'){const n=Math.sin(u*15);add('head',1,n*.8*on);add('head',0,Math.sin(u*7)*1.1*on);add('look',0,Math.sin(u*4)*16*on);add('pawN',0,Math.max(0,n)*2.6*on);add('pawF',0,Math.max(0,-n)*2.6*on)}
      // The tail is never quite still.
      const wave=act==='dig'?[7,1.15]:act==='sleep'?[.9,.06]:moves?[0,0]:[1.5,.8]
      for(let i=2;i<joints;i++){const w=Math.sin(time*wave[0]-i*.62)*(i-1)*wave[1];add('tail'+i,2,w);if(act!=='sleep')add('tail'+i,1,Math.sin(time*wave[0]*.7-i*.55+1)*(i-1)*wave[1]*.32)}
      out.lift=0;out.shine=mix(1,.75,ease(values.sunUp*2))
      let turn0=data.turn
      if(act==='leap'){
        const s=clamp((t/length-.06)/.88),spot=data.road.at(data.road.length*s),high=4*s*(1-s)
        // Off with the nose up, down with the nose first.
        const angle=mix(38,-58,ease(s*1.05))
        travel(p,poses.prowl,poses.fly,clamp(t/.16),{},[]);if(s>.72)travel(p,poses.fly,poses.dive,clamp((s-.72)/.28)*.8,{},[])
        pitch(p,angle*Math.min(1,s*5)*(1-ease((s-.86)/.14)))
        // The tail draws its own bow behind.
        for(let i=1;i<joints;i++)add('tail'+i,1,(s<.5?-1:1)*Math.abs(s-.5)*i*i*.34*(1-ease((s-.86)/.14)))
        carry(p,out,{act:'look',data:{at:{...spot},turn:data.turn},length},t,rest,3)
        out.lift=high*40*spot.scale
      }else{
        const steps=carry(p,out,step,t,rest,2.6)
        if(steps){
          const a=steps.phase*Math.PI*2,go=steps.going
          if(data.pace.gait===gaits.bound){
            // The back bends and stretches with every bound.
            const bent=Math.cos(a+.45)*go,off=Math.sin(a-.6)*go
            add('hip',0,2.4*bent);add('chest',0,-1.4*bent);add('mid',1,1.9*bent);add('hip',1,1.7*off);add('thighN',1,1.4*off);add('thighF',1,1.4*off);add('chest',1,-1.5*off+1.2*go);add('neck',1,-1*off);add('neck',0,1.6*go);add('head',1,-4.6*go-.5*off);add('head',0,3*go);add('ears',2,.5*go)
            for(let i=1;i<joints;i++)add('tail'+i,1,Math.sin(a-i*.72)*i*.95*go)
          }else{
            if(data.low){travel(p,p,p,1,{},[])}
            else if(data.pace.gait)add('head',1,-2*go),add('head',0,1.4*go)
            for(let i=2;i<joints;i++){add('tail'+i,2,Math.sin(a-i*.6)*(i-1)*.7*go);add('tail'+i,1,Math.sin(2*a-i*.7)*(i-1)*.26*go)}
          }
          turn0=null
          // It follows the way that the body went.
          for(let i=1;i<joints;i++)swing(p,i,ways(p.turn[0],data.road.at(Math.max(0,steps.done-i*7)).turn)*.8)
        }else if(act==='turn'){
          const past=i=>{const k=clamp((t-i*.05)/length);return data.from+(data.turn-data.from)*k}
          for(let i=1;i<joints;i++)swing(p,i,(past(i)-past(0))*ease((length-t)/.35)*.9)
        }
      }
      const {x,y}=out
      out.scale=scaleAt(y,ground)*size/100
      out.far=clamp((455-y)/60)*.16;out.rate=moves||act==='dig'||act==='aim'?24:asleep>.95?6:12
      // Grass beside the rails, higher in the meadow far away.
      out.grass=x>330?y<428?11*ease((x-360)/16):6*ease((x-378)/12):y>500?.3+4.1*ease((284-x)/80):1.6
      out.width=Math.max(.34,.42/out.scale)
      return out
    },
    draw(b,{pose,x,y,scale,shine,width},sun){drawFox(b,pose,sun,{shine,width});if(x>378&&y<470)behind(b,x,y,scale)}}
}
// Bends the tail at its root.
function swing(p,i,angle){
  const [f,,s]=p.tail0,j=p['tail'+i],a=clamp(angle,-70,70)*Math.PI/180,c=Math.cos(a),d=Math.sin(a),x=j[0]-f,y=j[2]-s
  j[0]=f+x*c-y*d;j[2]=s+y*c+x*d
}
