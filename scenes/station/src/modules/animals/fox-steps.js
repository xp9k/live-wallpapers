import {bend,clamp,ease,mix} from './body.js'
import {axis,covered,lasting,step,toward,ways} from './way.js'

// The steps of the fox. Every paw has its prints on the picture and stays on one of them until it is lifted;
// the body goes over it, and the leg between the two is bent: its bones keep their length.
const low=toward(90)[1],rad=Math.PI/180,other={N:'F',F:'N'}
const names=[['thigh','knee','hock','heel','toe'],['shoulder','elbow','wrist','paw']]
const feet=[['N',false],['N',true],['F',false],['F',true]]
const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
// Who looks to the right stands as in a mirror: his other paw is ahead. On the way this changes with the prints.
const mirrored=turn=>ease((Math.abs(ways(0,turn))-90)/step)
const limb=(p,side,front,share)=>names[front?1:0].map(name=>{const a=p[name+side],b=p[name+other[side]];return [mix(a[0],b[0],share),mix(a[1],b[1],share),mix(a[2],-b[2],share),mix(a[3],b[3],share)]})

// order: when a paw is lifted, in shares of a round, as "feet"; duty: share of the round for which it stands.
export const gaits={
  walk:{order:[0,.25,.5,.75],duty:.64},
  trot:{order:[.5,0,0,.5],duty:.44},
  // The fore paws leave first, the hind ones push after them.
  bound:{order:[.46,0,.56,.1],duty:.27}
}
// A leg that ends at "to". The socket slides a little in the body, and more where the leg would be too short.
function reach(joints,socket,to,front){
  const b=joints.map((j,i)=>i?far(j,joints[i-1]):0),a=[...socket],x=to[0]-a[0],high=Math.max(0,to[1]-1),n=joints.length,out=[]
  out[n-1]=[to[0],to[1],to[2]]
  let one,two,knee
  if(front){
    // The wrist folds while the paw is in the air and rolls over it at the end of a step.
    a[0]+=clamp(x*.26,-3,3);a[1]-=Math.min(1.2,Math.abs(x)*.06)
    const lean=clamp(-.22-x*.045+high*.13,-.62,1.05)
    out[2]=[to[0]+b[3]*Math.sin(lean),to[1]+b[3]*Math.cos(lean),to[2]];one=b[1];two=b[2];knee=[-1,-.1,0]
  }else{
    a[0]+=clamp((x-.5)*.14,-1.6,1.6)
    const roll=clamp(.6+.75*ease((-x-1)/11)-high*.1,.15,1.5),lean=clamp(-.2-x*.05+high*.1,-.5,.8)
    out[3]=[to[0]-b[4]*Math.cos(roll),to[1]+b[4]*Math.sin(roll),to[2]]
    out[2]=[out[3][0]+b[3]*Math.sin(lean),out[3][1]+b[3]*Math.cos(lean),to[2]];one=b[1];two=b[2];knee=[1,.15,0]
  }
  // Before a leg is quite straight the body gives way: else the knee would snap.
  const end=out[2],l=far(a,end),soft=(one+two)*.09,free=(one+two)*.995-soft
  if(l>free){const over=l-free-soft*(1-Math.exp((free-l)/soft));for(let i=0;i<3;i++)a[i]+=(end[i]-a[i])*over/l}
  out[0]=a;out[1]=bend(a,end,one,two,knee)
  return out
}
// Bends the leg of a side so that its paw is at "to": [forward, up, side]. home: the joints of this leg at rest.
// moved: how far the hip or the chest is from its rest. Near its rest the leg is the drawn one.
export function plant(p,side,front,to,home,moved=[0,0]){
  const last=home.length-1,own=reach(home,home[0],home[last],front),leg=reach(home,[home[0][0]+moved[0],home[0][1]+moved[1],home[0][2]],to,front)
  const near=1-ease((Math.hypot(to[0]-home[last][0],to[2]-home[last][2])+Math.abs(to[1]-home[last][1])*1.6)/8)
  names[front?1:0].forEach((name,i)=>{const j=p[name+side];for(let k=0;k<3;k++)j[k]=leg[i][k]+(home[i][k]-own[i][k])*near;j[3]=home[i][3]})
}
const legs=p=>{const out={};for(const [side,front] of feet)for(const name of names[+front])out[name+side]=[...p[name+side]];return out}
// The leg as it is drawn for a heading.
export const rested=(p,turn)=>feet.map(([side,front])=>limb(p,side,front,mirrored(turn)))
// A place of the ground beside the body: from the body to the picture, and from the picture to another body.
const print=({x,y,scale},turn,[f,,s])=>{const c=Math.cos(turn*rad),d=Math.sin(turn*rad);return [x+(s*d-f*c)*scale,y+(f*d+s*c)*low*scale]}
const seen=({x,y,scale},turn,[u,v])=>{const c=Math.cos(turn*rad),d=Math.sin(turn*rad),a=(u-x)/scale,b=(v-y)/scale/low;return [b*d-a*c,a*d+b*c]}
// Where the paws of one that stands at "from" are for a body at "here": [forward, side] for each of the feet.
export const stay=(p,from,here,turn)=>rested(p,turn).map(j=>seen(here,turn,print(from,turn,j[j.length-1])))

// Heading on the way: a body as long as this one goes softly round a corner. At both ends it lies along an axis.
export function course(road,done,speed=0){
  const {length,first,last}=road,by=Math.min(Math.max(9,speed*.075),Math.max(0,done),Math.max(0,length-done)),at=d=>road.at(clamp(d,0,length)).turn
  return (at(done-by)+2*at(done)+at(done+by))/4+ways(first,axis(first))*(1-ease(done/40))+ways(last,axis(last))*ease((done-length+40)/40)
}
// The moments of a way after t seconds: where the body is, how it lies, "phase" in rounds of the steps, "going" 0..1.
export function walk(p,road,t,{gait=gaits.walk,speed,cycle,lift},posture){
  const {length}=road,all=lasting(length,speed),done=covered(t,length,speed),{order,duty}=gait,swing=1-duty
  const rounds=Math.max(1,Math.round(length/cycle+.25)),period=all/(rounds-1+Math.max(...order)+swing),phase=t/period
  const spot=d=>({...road.at(d),turn:course(road,d,speed)}),here=spot(done),turn=here.turn,still=legs(p),home=rested(still,turn),share=mirrored(turn)
  const going=ease(t/.35)*ease((all-t)/.4),hip=[...p.hip],chest=[...p.chest]
  posture({phase,going,gait,done})
  feet.forEach(([side,front],n)=>{
    const off=order[n],k=clamp(Math.floor(phase-off),0,rounds-1),s=clamp((phase-off-k)/swing)
    // Prints: the first one is under the standing animal, the last one too, the others under its middle halfway through a step.
    const land=i=>i<0?0:i>=rounds-1?length:covered((i+off+swing+duty/2)*period,length,speed),a=land(k-1),b=land(k)
    const foot=d=>{const at=spot(d),j=limb(still,side,front,mirrored(at.turn));return print(at,at.turn,j[j.length-1])}
    const from=s<1?foot(a):null,to=s>0?foot(b):from,u=ease(s),at=s>=1?to:s<=0?from:[mix(from[0],to[0],u),mix(from[1],to[1],u)]
    const [f,z]=seen(here,turn,at),base=home[n],body=front?p.chest:p.hip,was=front?chest:hip
    const high=Math.sin(Math.PI*s)*lift*(front?1:.7)*clamp((b-a)/(cycle*.45))
    plant(p,side,front,[f,base[base.length-1][1]+high,z],base,[body[0]-was[0],body[1]-was[1]])
  })
  p.turn[0]=turn
  return {...here,done,phase,going,all,share}
}
// A turn on the spot in small steps: paw after paw goes to its place under the turned body.
export function pivot(p,at,from,to,t,all,lift){
  const sweep=to-from,rounds=Math.max(1,Math.round(Math.abs(sweep)/32)),s=clamp(t/all),turn=from+sweep*mix(s,ease(s),.7),home=rested(p,turn),r=Math.min(s*rounds,rounds-1e-6),prints=[]
  feet.forEach(([side,front],n)=>{
    // The outer paw goes first, out of the way of the other one.
    const first=(side==='N')===(front?sweep>0:sweep<0),k=clamp((r%1-[.22,0][+front]-(first?0:.44))/.34),angle=i=>from+sweep*(Math.floor(r)+i)/rounds
    const foot=a=>{const j=limb(p,side,front,mirrored(a));return print(at,a,j[j.length-1])}
    prints[n]=[foot(angle(0)),foot(angle(1)),k]
  })
  feet.forEach(([side,front],n)=>{
    const [a,b,k]=prints[n],u=ease(k),[f,z]=seen(at,turn,[mix(a[0],b[0],u),mix(a[1],b[1],u)]),base=home[n]
    plant(p,side,front,[f,base[base.length-1][1]+Math.sin(Math.PI*k)*lift*Math.min(1,Math.abs(sweep)/20),z],base)
  })
  p.turn[0]=turn
  return {turn,share:mirrored(turn)}
}
