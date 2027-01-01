import {clamp,mix,ease,bend,between} from './body.js'
import {mirrorShare,toward} from './way.js'

// The legs of the dog: bones that keep their length, paws that stand where they came down.
const rad=Math.PI/180,low=toward(90)[1]
const feet=[['N','hind'],['N','front'],['F','hind'],['F','front']]
// order: when a foot leaves the ground, in shares of a round; duty: share of the round for which it stands.
export const steps={
  walk:{order:[0,.2,.5,.7],duty:.61,bounce:.46},
  trot:{order:[0,.5,.5,0],duty:.44,bounce:.89},
  pivot:{order:[0,.5,.5,0],duty:.56,bounce:.6}
}
// The same body as in a mirror, for the headings to the right. In between, about 90 degrees, its sides are
// alike: so nothing jumps when it turns through.
export function handed(p,turn,rest,share=mirrorShare(turn)){
  const h=1-2*share
  for(const key in p){
    const j=p[key],side=key[key.length-1]
    if(key==='turn'||key==='look'){j[0]=turn+(j[0]-rest)*h;if(j.length>2)j[2]*=h}
    else if(key==='ears'||key==='eyes'){
      const a=j[0],b=j[1];j[0]=mix(a,b,share);j[1]=mix(b,a,share)
      if(key==='eyes')j[2]*=h
    }
    else if(key==='mouth'||side==='F')continue
    else if(side==='N'){
      const k=p[key.slice(0,-1)+'F']
      for(let i=0;i<4;i++){const s=i===2?-1:1,a=j[i],b=k[i];j[i]=mix(a,b*s,share);k[i]=mix(b,a*s,share)}
    }else j[2]*=h
  }
}
// A sit and a lie are different weight transfers. Describe the lowering
// action once, and let the hips rise off the hocks first on the way up.
export function transfer(p,a,b,t,poses){
  const {stand,sit,bow,down,curl,scratch,stretch}=poses
  if(a===scratch||b===scratch){
    // Sit onto the opposite haunch before lifting the scratching foot.
    if(a===scratch){a=b;b=scratch;t=1-t}
    const load=ease(t/.57),lean=ease((t-.05)/.66)
    between(p,a,b,key=>{
      if(key==='hip'||key.startsWith('thigh')||key.startsWith('tail'))return load
      return lean
    })
    return
  }
  if(a===stretch||a===bow&&b===stand||a===down&&(b===stand||b===sit||b===bow)||a===sit&&b===stand||a===curl){
    const from=a;a=b;b=from;t=1-t
  }
  const reaching=b===stretch,curled=b===curl
  if(b!==sit&&b!==down&&b!==bow&&!curled&&!reaching)return
  const phase=(start,end)=>ease((t-start)/(end-start))
  const tuck=a===stand||a===bow
  const hips=reaching?phase(0,.8):tuck&&b!==bow?phase(.19,.97):phase(.08,.9)
  const ribs=reaching?phase(.055,.91):b===sit?phase(.22,.96):phase(.12,.95)
  const front=reaching?phase(.13,.96):phase(.03,.81),trail=phase(.22,1)
  if(!curled){
    between(p,a,b,key=>{
      if(key==='hip'||key.startsWith('thigh'))return hips
      if(key.startsWith('tail'))return trail
      if(key==='mid')return (hips+ribs)/2
      if(key==='neck'||key==='head'||key==='look')return front
      return ribs
    })
    // Bring the centre of mass forward while the rear feet step in, then
    // sit back over the folded legs. The chest stays between the forefeet.
    const load=Math.sin(Math.PI*phase(0,.84))
    if(tuck&&b!==bow&&!reaching){
      p.chest[0]+=1.7*load;p.mid[0]+=1.35*load;p.hip[0]+=1.25*load
      p.neck[0]+=1.9*load;p.head[0]+=2.3*load;p.head[1]-=2.2*load
      p.chest[1]-=.9*load
    }
    if(reaching){
      // Keep the chest over the supporting paw while reaching forward.
      // Settle back only after the second forepaw has found its print.
      const back=phase(a===stand?.12:.38,.99)
      for(const key of ['chest','neck','head'])p[key][0]=mix(a[key][0],b[key][0],back)
      p.chest[0]+=load*(a===sit?3.15:1.15)
      p.neck[0]+=1.7*load;p.head[0]+=2.2*load
      p.mid[0]+=(ribs-back)*2.9
      if(a===down){
        p.chest[1]+=1.7*load;p.neck[1]+=1.4*load
      }else p.chest[1]-=1.5*load
    }
    if(b===sit)p.mid[1]+=1.35*load
  }
  for(const [side,part] of feet){
    const fore=part==='front',key=(fore?'paw':'toe')+side,from=a[key],to=b[key]
    const distance=Math.hypot(to[0]-from[0],to[2]-from[2])
    if(distance<.01)continue
    const first=(side==='N')===fore
    let start,end,height
    if(curled){
      start=first?.03:.49;end=start+.43;height=2.35
    }else if(reaching){
      if(fore){start=first?.08:.405;end=start+(first?.31:.355);height=first?2.45:1.75}
      else{start=first?.18:.48;end=start+.285;height=1.65}
    }else if(fore){
      start=first?.05:.455;end=start+.405;height=first?2.25:1.55
    }else{
      start=first?.025:.35;end=start+.325;height=2.15
    }
    const step=clamp((t-start)/(end-start)),w=ease(step)
    const lift=Math.sin(step*Math.PI)**1.4*Math.min(height,distance*.35)
    const foot=p[key]
    for(let i=0;i<3;i++)foot[i]=mix(from[i],to[i],w)
    foot[1]+=lift
    // The leg that is not stepping bears more of the weight.
    const shift=(side==='N'?-1:1)*lift*.46
    p[fore?'chest':'hip'][2]+=shift;p.mid[2]+=.38*shift
    if(curled){
      for(const s of ['N','F'])p[(fore?'shoulder':'thigh')+s][2]+=shift
    }
    if(fore){p.neck[2]+=.65*shift;p.head[2]+=.35*shift}
    // Place the wrist only after the paw has reached. The hocks stay
    // upright through the step and roll down together at the very end.
    const fold=curled?w:fore?.55*w+.45*ribs:reaching?.25*w+.75*phase(.04,.62):.32*w+.68*phase(.31,.96)
    for(const bone of fore?['wrist']:['heel','hock']){
      const k=bone+side
      for(let i=0;i<3;i++)p[k][i]=foot[i]+mix(a[k][i]-from[i],b[k][i]-to[i],fold)
      if(curled&&fore){
        // The paw turns almost through a half-circle under the muzzle.
        // Rotate the pastern in plan instead of blending opposite vectors.
        const yaw=(j,f)=>Math.atan2(j[0]-f[0],f[2]-j[2])
        const angle=mix(yaw(a[k],from),yaw(b[k],to),w)
        const span=mix(Math.hypot(a[k][0]-from[0],a[k][2]-from[2]),Math.hypot(b[k][0]-to[0],b[k][2]-to[2]),w)
        p[k][0]=foot[0]+span*Math.sin(angle);p[k][2]=foot[2]-span*Math.cos(angle)
      }
    }
  }
  if(curled)return
  // The sockets and the root of the tail ride with their girdle.
  for(let n=0;n<6;n++)for(let i=0;i<3;i++)p['tail'+n][i]+=p.hip[i]-mix(a.hip[i],b.hip[i],trail)
  for(const side of ['N','F'])for(const [bone,body,w] of [['shoulder','chest',ribs],['thigh','hip',hips]]){
    for(let i=0;i<3;i++)p[bone+side][i]+=p[body][i]-mix(a[body][i],b[body][i],w)
  }
}

// A fixed length link from the paw back towards the body. The pose gives
// its direction, including the lateral fold when the dog sleeps on its paws.
function link(j,foot,from,to,length,roll=0){
  const x=from[0]-to[0],y=from[1]-to[1],z=from[2]-to[2],d=length/(Math.hypot(x,y,z)||1)
  const c=Math.cos(roll),s=Math.sin(roll)
  j[0]=foot[0]+(x*c+y*s)*d;j[1]=foot[1]+(y*c-x*s)*d;j[2]=foot[2]+z*d
}
function hinge(root,joint,end,one,two,pole){
  const d=Math.hypot(end[0]-root[0],end[1]-root[1],end[2]-root[2])
  // Shoulder blades slide along the ribs. Ease into extension before either
  // joint locks, keeping the paw on its print.
  const over=d-(one+two-1.85)
  if(over>0){
    const slide=(over-1.1*(1-Math.exp(-over/1.1)))/d
    for(let i=0;i<3;i++)root[i]+=(end[i]-root[i])*slide
  }
  let v=bend(root,end,one,two,pole)
  if(v[1]<joint[3]+.12){
    root[1]+=1.2*(joint[3]+.12-v[1])
    v=bend(root,end,one,two,pole)
  }
  for(let i=0;i<3;i++)joint[i]=v[i]
}
function put(p,q,side,front,fold=0,stride=false){
  const root=(front?'shoulder':'thigh')+side,key=front?'chest':'hip',a=p[root],foot=(front?'paw':'toe')+side
  const over=stride?q[foot][0]-p[foot][0]:0
  for(let i=0;i<3;i++)a[i]=q[root][i]+p[key][i]-q[key][i]
  if(front){
    const wrist=p['wrist'+side],roll=clamp(over*.034,-.4,.53)+fold*(stride?.56:.78)
    // The blade glides along the ribs and leads the free wrist forward.
    a[0]-=3.55*Math.tanh(over/12)
    if(stride){a[0]+=fold*1.16;a[1]+=fold*.95}
    link(wrist,p[foot],q['wrist'+side],q[foot],5.1,roll)
    hinge(a,p['elbow'+side],wrist,8.5,10.8,[-1,0,0])
  }else{
    const heel=p['heel'+side],hock=p['hock'+side]
    link(heel,p[foot],q['heel'+side],q[foot],3.95,.69*ease(over/14)+fold*.27)
    link(hock,heel,q['hock'+side],q['heel'+side],6.9,.55*Math.tanh(over/13)-fold*.16)
    const tuck=ease((16-a[1])/7)*ease((a[0]-hock[0]+2)/8)
    const raised=ease((p[foot][1]-6)/9)
    const outward=(side==='N'?1:-1)*(.16+1.6*tuck+raised*(.94-.73*ease((p[foot][1]-22)/13)))
    const lift=ease((p[foot][1]-6)/14)
    hinge(a,p['knee'+side],hock,9.6,11.7,[1-1.42*lift,lift,outward*(1-lift)])
  }
}
export function brace(p,q,fold,share){
  for(const side of ['N','F']){
    put(p,q,side,true,fold*(side==='N'?1-share:share))
    put(p,q,side,false)
  }
}
// Seconds of one round, when so many of them fill the time: at its end all feet stand again.
export const period=({order,duty},rounds,all)=>all/(rounds+Math.max(...order)-duty)
// Steps over a way. at(done): x, y, scale and turn; gone(t): how much of "length" is done after t seconds;
// "long": seconds of a round. The body of p is in its place already, turned to here.turn; share: handed().
export function tread(p,q,stand,{at,gone,length,rounds,long,gait,lift,handy=mirrorShare},t,here){
  const {order,duty}=gait,swing=1-duty,phase=t/long,c=Math.cos(here.turn*rad),s=Math.sin(here.turn*rad)
  // Move the outside diagonal first so the two front paws do not cross.
  const swap=gait===steps.pivot&&at(1).turn>at(0).turn
  feet.forEach(([side,part],n)=>{
    const front=part==='front',key=front?'paw':'toe',foot=p[key+side],a=stand[key+side],b=stand[key+(side==='N'?'F':'N')]
    // Convert each print from its own heading and perspective to the ground
    // under the dog now. Never mirror a planted foot as the body turns.
    const land=d=>{
      const spot=at(d),share=handy(spot.turn),f=mix(a[0],b[0],share),z=mix(a[2],-b[2],share)
      const u=Math.cos(spot.turn*rad),v=Math.sin(spot.turn*rad),k=spot.scale/here.scale
      return [(spot.x-here.x)/here.scale+(z*v-f*u)*k,(spot.y-here.y)/here.scale/low+(f*v+z*u)*k]
    }
    const off=order[swap?(n+2)%4:n],k=clamp(Math.floor(phase-off),0,rounds-1),print=i=>i<0?0:i>=rounds-1?length:gone((i+off+swing+duty/2)*long)
    const w=clamp((phase-off-k)/swing),from=land(print(k-1)),to=land(print(k)),u=ease(w),x=mix(from[0],to[0],u),y=mix(from[1],to[1],u)
    const reach=clamp(Math.hypot(to[0]-from[0],to[1]-from[1])/14)
    // Push off at the toes, clear the ground early, then unfold for
    // contact. Both the vertical and horizontal velocities die at landing.
    const arc=Math.sin(Math.PI*(w+.26*w*(1-w))),up=arc**1.4*reach
    const flex=Math.sin(Math.PI*(w+.63*w*(1-w)))**1.6*reach
    foot[0]=-x*c+y*s;foot[1]=a[1]+up*lift*(front?1:.72)
    // Follow an arc outside the planted leg, particularly on a tight turn.
    const z=x*s+y*c,sideways=side==='N'?1:-1
    foot[2]=z+sideways*up*(.48+.65*Math.max(0,4-sideways*z))
    put(p,q,side,front,flex,true)
  })
}
