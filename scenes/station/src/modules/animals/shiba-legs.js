import {clamp,mix,ease,bend} from './body.js'
import {covered,mirrorShare,toward,ways} from './way.js'

// The legs of the dog: bones that keep their length, paws that stand where they came down.
const rad=Math.PI/180,low=toward(90)[1],names={front:['shoulder','elbow','wrist','paw'],hind:['thigh','knee','hock','heel','toe']}
const feet=[['N','hind'],['N','front'],['F','hind'],['F','front']]
// order: when a foot leaves the ground, in shares of a round; duty: share of the round for which it stands.
export const steps={
  walk:{order:[0,.25,.5,.75],duty:.62,bounce:.35},
  trot:{order:[0,.5,.5,0],duty:.42,bounce:1.1}
}
// The same body as in a mirror, for the headings to the right. In between, about 90 degrees, its sides are
// alike: so nothing jumps when it turns through.
export function handed(p,turn,rest,share=mirrorShare(turn)){
  const h=1-2*share
  for(const key in p){
    const j=p[key],side=key[key.length-1]
    if(key==='turn'||key==='look'){j[0]=turn+(j[0]-rest)*h;if(j.length>2)j[2]*=h}
    else if(key==='ears'||key==='eyes'){const a=j[0],b=j[1];j[0]=mix(a,b,share);j[1]=mix(b,a,share)}
    else if(key==='mouth'||side==='F')continue
    else if(side==='N'){
      const k=p[key.slice(0,-1)+'F']
      for(let i=0;i<4;i++){const s=i===2?-1:1,a=j[i],b=k[i];j[i]=mix(a,b*s,share);k[i]=mix(b,a*s,share)}
    }else j[2]*=h
  }
}
// One leg of a pose at a heading: its joints from the body down.
function leg(pose,side,part,share){
  const twin=side==='N'?'F':'N'
  return names[part].map(name=>{const a=pose[name+side],b=pose[name+twin];return [mix(a[0],b[0],share),mix(a[1],b[1],share),mix(a[2],-b[2],share),mix(a[3],b[3],share)]})
}
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),lead=(a,b,degrees)=>{const f=a[0]-b[0],u=a[1]-b[1],c=Math.cos(degrees*rad),s=Math.sin(degrees*rad);return [f*c+u*s,u*c-f*s,a[2]-b[2]]}
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],ramp=x=>x>0?x*x/(x+3):0
// Hangs a leg "o" at another root and puts its foot on another place. The foot rolls over the toes when the
// body has passed it; "fold" 0..1 bends it up in the air.
function put(p,side,part,o,root,to,fold){
  const last=o.length-1,over=root[0]-to[0]-o[0][0]+o[last][0],out=[root]
  let end
  if(part==='front')end=plus(to,lead(o[2],o[3],Math.min(50,ramp(over)*4.6)+Math.max(-14,Math.min(0,over)*1.1)+fold*62))
  else{
    out[3]=plus(to,lead(o[3],o[4],Math.min(46,ramp(over)*3.8)+fold*14))
    end=plus(out[3],lead(o[2],o[3],32*Math.tanh(over/14)+fold*6))
  }
  const one=gap(o[0],o[1]),two=gap(o[1],o[2]),far=gap(root,end),own=Math.max((one+two)*.93,Math.min(gap(o[0],o[2]),(one+two)*.99)),most=(one+two)*.997,used=far>own?own+(most-own)*(1-Math.exp((own-far)/(most-own))):far
  // The blade of the shoulder slides along the ribs when the leg reaches far.
  if(used<far){const k=(far-used)/far;out[0]=root.map((v,i)=>v+(end[i]-v)*k)}
  const x=[0,1,2].map(i=>o[2][i]-o[0][i]),l=gap(o[0],o[2])||1,along=[0,1,2].reduce((s,i)=>s+(o[1][i]-o[0][i])*x[i],0)/l/l
  out[1]=bend(out[0],end,one,two,[0,1,2].map(i=>o[1][i]-o[0][i]-x[i]*along))
  out[2]=end;out[last]=to
  names[part].forEach((name,i)=>{const j=p[name+side];j[0]=out[i][0];j[1]=out[i][1];j[2]=out[i][2];j[3]=o[i][3]})
}
// After the body of "p" has moved: the legs of the pose "q" follow it and the paws stay, or go where "p" has them.
export function brace(p,q,folds={}){
  for(const [side,part] of feet){
    const o=leg(q,side,part,0),key=part==='front'?'chest':'hip',foot=names[part][o.length-1]+side
    put(p,side,part,o,[0,1,2].map(i=>o[0][i]+p[key][i]-q[key][i]),p[foot].slice(0,3),folds[foot]||0)
  }
}
// Seconds of one round, when so many of them fill the time: at its end all feet stand again.
export const period=({order,duty},rounds,all)=>all/(rounds+Math.max(...order)-duty)
// Steps over a way. at(done): x, y, scale and turn; gone(t): how much of "length" is done after t seconds;
// "long": seconds of a round. The body of p is in its place already, turned to here.turn; share: handed().
export function tread(p,stand,{at,gone,length,rounds,long,gait,lift,handy=mirrorShare},t,here){
  const {order,duty}=gait,swing=1-duty,phase=t/long,share=handy(here.turn),c=Math.cos(here.turn*rad),s=Math.sin(here.turn*rad)
  const land=(d,side,part)=>{
    // Where the foot stands on the picture when the body rests over it, from here, in centimetres on the ground.
    const spot=at(d),o=leg(stand,side,part,handy(spot.turn)),[f,,z]=o[o.length-1],a=Math.cos(spot.turn*rad),b=Math.sin(spot.turn*rad),k=spot.scale/here.scale
    return [(spot.x-here.x)/here.scale+(z*b-f*a)*k,(spot.y-here.y)/here.scale/low+(f*b+z*a)*k]
  }
  feet.forEach(([side,part],n)=>{
    const off=order[n],k=clamp(Math.floor(phase-off),0,rounds-1),print=i=>i<0?0:i>=rounds-1?length:gone((i+off+swing+duty/2)*long)
    const w=clamp((phase-off-k)/swing),from=print(k-1),to=print(k),u=ease(w),a=land(from,side,part),b=land(to,side,part),x=mix(a[0],b[0],u),y=mix(a[1],b[1],u)
    const o=leg(stand,side,part,share),key=part==='front'?'chest':'hip',root=[0,1,2].map(i=>o[0][i]+p[key][i]-(i===2?0:stand[key][i])),far=clamp(Math.hypot(b[0]-a[0],b[1]-a[1])/14),up=Math.sin(w*Math.PI)
    put(p,side,part,o,root,[-x*c+y*s,o[o.length-1][1]+up*lift*(part==='front'?1:.6)*(.35+.65*far),x*s+y*c],Math.sin(Math.min(1,w*1.15)*Math.PI)*far)
  })
}
