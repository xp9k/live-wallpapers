import {onLevel,scaleAt,sunny} from '../layout.js'
import {facing,clamp,mix,ease} from './body.js'
import {curve} from './ink.js'

// Ways over the ground. A body points to where it goes on the picture, and a foot that stands stays
// on its place there: steps are counted from the way that is covered, never from the clock.
const low=facing(90)(1,0,0)[1],rad=Math.PI/180
// Heading (body.js) of one who goes dx to the right and dy down on the picture.
export const along=(dx,dy)=>Math.atan2(dy/low,-dx)/rad
// The shorter turn between two headings.
export const ways=(a,b)=>((b-a+180)%360+360)%360-180

// Sixteen axes, one every 22.5 degrees: whoever goes, goes along one of them and looks that way. So every
// body is seen from one of sixteen sides on its way, and only turns between two of them.
export const step=22.5,axis=turn=>Math.round(turn/step)*step
// One step along an axis on the picture: right, down.
export const toward=turn=>[-Math.cos(turn*rad),Math.sin(turn*rad)*low]
// The way from pixel to pixel on the ground: a leg on each of the two axes beside the straight line. The
// one that is nearer to the heading "before" comes first. A leg too short to be seen is left out.
export function legs(a,b,before){
  const x=b[0]-a[0],z=(b[1]-a[1])/low,turn=along(x,b[1]-a[1]),one=Math.floor(turn/step)*step,two=one+step
  const p=[-Math.cos(one*rad),Math.sin(one*rad)],q=[-Math.cos(two*rad),Math.sin(two*rad)],d=p[0]*q[1]-p[1]*q[0]
  const m=(x*q[1]-z*q[0])/d,n=(p[0]*z-p[1]*x)/d
  if(Math.min(m,n)<(m+n)*.03)return [b]
  const first=before===undefined?m>n:Math.abs(ways(before,one))<=Math.abs(ways(before,two)),[k,v]=first?[m,p]:[n,q]
  return [[a[0]+v[0]*k,a[1]+v[1]*k*low],b]
}
// The same through several points: all corners of the way.
export function corners(points){
  const out=[points[0]]
  let before
  for(let i=1;i<points.length;i++)for(const next of legs(points[i-1],points[i],before)){
    const last=out[out.length-1];before=along(next[0]-last[0],next[1]-last[1]);out.push(next)
  }
  return out
}

// A way through pixels of the painting on a level, along the axes, with a short curve at every corner.
// size: how much larger than life the animal is. It is measured in centimetres of the drawing: a foot
// pushed back so far moves the body just so far. bends: corners of a way that follows something else than the axes.
export function way(points,level,size,bends=corners(points)){
  const scale=y=>scaleAt(y,level)*size/100,flat=(a,b)=>Math.hypot(b[0]-a[0],(b[1]-a[1])/low),line=[...bends[0]]
  const to=(b,parts)=>{const a=line.slice(-2);for(let k=1;k<=parts;k++)line.push(mix(a[0],b[0],k/parts),mix(a[1],b[1],k/parts))}
  for(let i=1;i<bends.length;i++){
    const a=bends[i-1],b=bends[i],c=bends[i+1]
    if(!c){to(b,8);break}
    const sharp=Math.abs(ways(along(b[0]-a[0],b[1]-a[1]),along(c[0]-b[0],c[1]-b[1]))),room=Math.min(flat(a,b)*.45,flat(b,c)*.45,(10+sharp*.5)*scale(b[1]))
    const at=(o,s)=>b.map((v,k)=>mix(v,o[k],s)),from=at(a,room/flat(a,b)),end=at(c,room/flat(b,c))
    to(from,8)
    for(let k=1;k<=10;k++){const t=k/10,u=1-t;line.push(...b.map((v,j)=>from[j]*u*u+2*v*u*t+end[j]*t*t))}
  }
  const n=line.length/2,turns=[],sum=[0]
  for(let i=0;i<n;i++){
    const a=Math.max(0,i-1)*2,b=Math.min(n-1,i+1)*2,turn=along(line[b]-line[a],line[b+1]-line[a+1])
    turns.push(i?turns[i-1]+ways(turns[i-1],turn):turn)
    if(i)sum.push(sum[i-1]+flat(line.slice(2*i-2,2*i),line.slice(2*i,2*i+2))/scale((line[2*i+1]+line[2*i-1])/2))
  }
  const length=sum[n-1]
  return {length,first:turns[0],last:turns[n-1],
    // Pixel, pixels for a centimetre and heading after "done" centimetres.
    at(done){
      let i=1;while(i<n-1&&sum[i]<done)i++
      const t=clamp((done-sum[i-1])/(sum[i]-sum[i-1]||1)),y=mix(line[2*i-1],line[2*i+1],t)
      return {x:mix(line[2*i-2],line[2*i],t),y,scale:scale(y),turn:mix(turns[i-1],turns[i],t)}
    }}
}
// A way along something narrow, a limb or the edge of a roof, seen from the side: the body lies along it.
// "lean" is its slope in degrees, "size" pixels for a centimetre.
export function ledge(points,size){
  const line=curve(points.flat(),false,10),n=line.length/2,sum=[0],turn=points[points.length-1][0]<points[0][0]?0:180
  for(let i=1;i<n;i++)sum.push(sum[i-1]+Math.hypot(line[2*i]-line[2*i-2],line[2*i+1]-line[2*i-1])/size)
  const length=sum[n-1],on=done=>{
    let lo=0,i=n-1
    while(i-lo>1){const mid=(lo+i)>>1;if(sum[mid]<done)lo=mid;else i=mid}
    const t=(done-sum[i-1])/(sum[i]-sum[i-1]||1);return [mix(line[2*i-2],line[2*i],t),mix(line[2*i-1],line[2*i+1],t)]
  }
  return {length,first:turn,last:turn,on,at(done){
    done=clamp(done,0,length)
    // A stiff body on a bent limb: it lies as the line does between two points of it. At its ends the line goes straight on.
    const [x,y]=on(done),k=Math.min(11,Math.max(4,Math.min(done,length-done))),a=on(Math.max(0,done-k)),b=on(Math.min(length,done+k))
    return {x,y,scale:size,turn,lean:Math.atan((b[1]-a[1])/(b[0]-a[0]||1))/rad}
  }}
}
// Way covered after t seconds by one who starts and stops softly, and the time for all of it.
const soft=.55
export const lasting=(length,speed)=>length/speed+soft
export function covered(t,length,speed){
  const all=lasting(length,speed),from=x=>x<soft?speed*x*x/2/soft:speed*(x-soft/2)
  return t>=all?length:t>all-soft?length-from(all-t):from(Math.max(0,t))
}
// Moves a foot with its leg: forward, up, heel: 0..1 rolling off, turned: degrees round the middle of the body.
function foot(p,side,front,f,u,heel,turned,lateral=0){
  const move=(name,df,du,share)=>{
    const j=p[name+side],a=turned*share*rad,c=Math.cos(a),s=Math.sin(a),x=j[0]+df,z=j[2]+lateral*share
    j[1]+=du;j[0]=x*c-z*s;j[2]=z*c+x*s
  }
  if(front){move('paw',f,u,1);move('wrist',f*.82+u*.5,u*1.15,.9);move('elbow',f*.3+u*.35,u*.45,.35);move('shoulder',f*.1,0,0)}
  else{move('toe',f,u,1);move('heel',f*.98,u*1.1+heel*1.3,1);move('hock',f*.82,u*.9+heel*.8,.9);move('knee',f*.34+u*.5,u*.4,.4);move('thigh',f*.08,0,0)}
}
// The same body as in a mirror: who looks to the right is the picture of one who looks to the left, so a
// pose is good for both. The switch comes at the headings 90 and -90, where it is not seen.
const flipped=turn=>Math.cos(turn*rad)<-1e-6,other={N:'F',F:'N'}
export const mirrorShare=turn=>ease(.5-Math.cos(turn*rad)/(2*Math.sin(step*rad)))
function mirror(p){
  for(const key in p){
    const j=p[key],side=key[key.length-1]
    if(key==='turn'||key==='look'){j[0]=180-j[0];if(j.length>2)j[2]=-j[2]}
    else if(key==='ears'||key==='eyes'){const k=j[0];j[0]=j[1];j[1]=k}
    else if(j.length===4){
      if(side==='F')continue
      const twin=side==='N'?p[key.slice(0,-1)+'F']:null
      if(twin)for(let i=0;i<4;i++){const k=j[i];j[i]=twin[i];twin[i]=k}
      j[2]=-j[2];if(twin)twin[2]=-twin[2]
    }
  }
}
// order: when a foot comes down, in shares of a round; duty: share of the round for which it stands;
// wide: centimetres of a step under the body; bounce: how high the body springs.
const feet=[['N',false],['N',true],['F',false],['F',true]]
export const gaits={
  walk:{order:[0,.27,.5,.77],duty:.64,bounce:.35},
  trot:{order:[0,.5,.5,0],duty:.46,bounce:1.3},
  // The hind feet push off together, the fore feet come down one after the other.
  bound:{order:[0,.46,.1,.56],duty:.34,bounce:0}
}
// Fit whole cycles to the trip. The first and last prints are under the standing
// animal, the others under its centre halfway through each supporting phase.
function footprints(p,road,here,done,t,speed,cycle,{duty,order=[0,.25,.5,.75]},lift,flip,stance){
  const {length}=road
  const all=lasting(length,speed),swing=1-duty,rounds=Math.max(1,Math.round(all*speed/cycle))
  const period=all/(rounds-1+Math.max(...order)+swing),phase=t/period
  feet.forEach(([side,front],n)=>{
    const offset=order[n],k=clamp(Math.floor(phase-offset),0,rounds-1)
    const print=i=>i<0?0:i>=rounds-1?length:covered((i+offset+swing+duty/2)*period,length,speed)
    const s=clamp((phase-offset-k)/swing),a=print(k-1),b=print(k)
    const high=Math.sin(s*Math.PI)*lift*clamp((b-a)/(cycle*.55)),leg=flip?other[side]:side
    // On the platform interpolate between prints in the ground plane. On a
    // ledge the entire drawing tilts, so measure along the ledge instead.
    const from=road.at(a),to=road.at(b),u=ease(s),heading=from.turn+ways(from.turn,to.turn)*u
    stance(p,leg,front,heading)
    if(road.grip){
      road.grip(p,leg,front,here,from,to,s,high)
    }else if(here.lean!==undefined){
      foot(p,leg,front,mix(a,b,u)-done,high,0,0)
    }else{
      const dx=(mix(from.x,to.x,u)-here.x)/here.scale,dz=(mix(from.y,to.y,u)-here.y)/(here.scale*low)
      const c=Math.cos(heading*rad),sn=Math.sin(heading*rad)
      foot(p,leg,front,dz*sn-dx*c,high,0,ways(here.turn,heading),dx*sn+dz*c)
    }
  })
  return phase
}
// Puts the body on its way after t seconds. Gives where it is, "phase" of the steps and "going", 0..1.
export function walk(p,road,t,{gait=gaits.walk,speed,wide,lift},flip,stance){
  const {length}=road,all=lasting(length,speed),done=covered(t,length,speed),cycle=wide/gait.duty,here=road.at(done)
  // The k-th print of a foot on the way. Before the first real step it stands where it stood.
  const land=(k,n)=>(k-gait.order[n])*cycle,print=(k,n)=>land(k,n)<cycle*.18?0:Math.min(length,land(k,n)+wide/2)
  const stand=(d,n)=>{
    const k=Math.floor(d/cycle+gait.order[n]),lifted=land(k,n)+gait.duty*cycle,a=print(k,n)
    if(d<lifted)return [a,0,clamp((d-lifted)/(gait.duty*cycle)*5+1)]
    const b=print(k+1,n),from=Math.max(0,lifted),s=clamp((d-from)/(land(k+1,n)-from))
    return [mix(a,b,ease(s)),Math.sin(s*Math.PI)*lift*Math.min(1,(b-a)/wide*1.6),0]
  }
  const phase=stance?footprints(p,road,here,done,t,speed,cycle,gait,lift,flip,stance):done/cycle
  if(!stance)feet.forEach(([side,front],n)=>{
    // At the end the feet close up one by one.
    const last=all-.66+[0,1,2,3][n]*.13
    let [at,up,heel]=stand(done,n)
    if(t>last){
      const s=clamp((t-last)/.27),[from,high]=stand(covered(last,length,speed),n)
      at=mix(from,length,ease(s));up=high*(1-s)+Math.sin(s*Math.PI)*lift*.6*Math.min(1,(length-from)/wide*2);heel=0
    }
    // In a bend the feet stay nearer to the line of the body than they would: else the legs stand wide apart.
    foot(p,flip?other[side]:side,front,at-done,up,heel*Math.min(1,(length-done)/wide),ways(here.turn,road.at(at).turn)*.65)
  })
  const going=ease(t/.3)*ease((all-t)/.35),beat=Math.sin(phase*Math.PI*4)*gait.bounce*going
  if(gait===gaits.trot){
    // Both ends rise together when a pair of feet pushes off.
    for(const key of ['hip','mid','chest','neck'])p[key][1]+=beat
    p.head[1]+=beat*.5
  }else{
    p.hip[1]+=beat;p.chest[1]-=beat;p.mid[1]+=beat*.3;p.neck[1]-=beat*.6;p.head[1]-=beat*.5
    p.head[0]+=Math.sin(phase*Math.PI*4+.8)*.35*going
  }
  p.turn[0]=here.turn
  return {...here,done,phase,going}
}
// A turn on the spot: the body turns, the feet follow one after another, in small steps: a paw that stays
// far behind would cross the others.
export const turning=(from,to)=>.5+Math.abs(ways(from,to))/105
const turned=(sweep,s)=>sweep*mix(s,ease(s),.7)
export function turn(p,from,to,t,lift=2.4,flip,stance){
  const all=turning(from,to),sweep=ways(from,to),rounds=Math.max(1,Math.round(Math.abs(sweep)/28)),s=clamp(t/all),body=turned(sweep,s)
  feet.forEach(([side,front],n)=>{
    const r=Math.min(s*rounds,rounds-1e-6),k=clamp((r%1-[0,.22,.44,.66][n])/.34),high=Math.min(1,Math.abs(sweep)/20)
    // On a pivot, move the outside paw out of the way first at each end.
    const swap=stance?(front?sweep<0:sweep>0):flip
    const leg=swap?other[side]:side,angle=sweep*(Math.floor(r)+ease(k))/rounds
    stance?.(p,leg,front,from+angle)
    foot(p,leg,front,0,Math.sin(k*Math.PI)*lift*high,0,angle-body)
  })
  return p.turn[0]=from+body
}

// Somebody who has places and goes between them. m.at: the place, m.turn: heading there; all steps carry both.
export const place=(x,y,level,size)=>({x,y,scale:scaleAt(y,level)*size/100,lean:0})
export const here=m=>({at:m.at,turn:m.turn})
// Turns on the spot, with steps.
export function face(add,m,to){
  const from=m.turn,sweep=ways(from,to)
  if(Math.abs(sweep)<1)return
  add('stand',0,turning(from,to),'turn',{at:m.at,from,turn:from+sweep});m.turn=to
}
// Turns to its way, goes it and stays as it came. pace: gait, speed, wide, lift for walk().
export function go(add,m,road,pace,to){
  face(add,m,axis(road.first))
  add('stand',0,lasting(road.length,pace.speed),'walk',{road,pace,at:to,turn:road.last})
  m.at=to;m.turn=axis(road.last)
}
// The nearest axis on which we see the face of one who stops.
export const open=turn=>{const t=ways(0,turn);return Math.abs(t)>179||t>157.5?157.5:t<0?t<-90?157.5:22.5:Math.max(22.5,t)}
// Where it is after t seconds of a step: x, y, scale.
export const where=({act,data},t)=>act==='walk'?data.road.at(covered(t,data.road.length,data.pace.speed)):data.at
// Puts a pose, drawn for the heading "rest", on its place at the moment t of a step.
export function carry(p,out,{act,data,length},t,rest,lift,stance){
  const spot=where({act,data},t),{x,y,scale,lean=0}=spot
  out.x=x;out.y=y;out.scale=scale;out.lean=lean
  if(act!=='walk'&&act!=='turn'){
    const flip=flipped(data.turn),more=(flip?180-data.turn:data.turn)-rest
    p.turn[0]+=more;p.look[0]+=more
    if(flip)mirror(p)
    return null
  }
  const at=clamp(t/length),now=act==='walk'?spot.turn:data.from+turned(data.turn-data.from,at)
  // With independent footprints the order of the legs stays fixed for the entire move.
  const flip=flipped(stance?(act==='walk'?data.road.first:data.from):now)
  const own=(p.look[0]-rest)*(stance?1-2*mirrorShare(now):flip?-1:1)
  if(!stance&&flip)mirror(p)
  if(act==='turn'){
    turn(p,data.from,data.turn,t,lift,flip,stance)
    p.look[0]=data.from+(data.turn-data.from)*ease(at*1.9)+own
    return null
  }
  const steps=walk(p,data.road,t,data.pace,flip,stance)
  // The head knows the way first.
  p.look[0]=mix(data.road.at(steps.done+30).turn,steps.turn,.3)+own
  return steps
}
// Share of the sun on somebody who stands on the platform: the roof of the shelter throws its shade there.
const body=[[0,.2,0],[.3,.3,0],[-.3,.3,0],[0,.3,.3],[0,.3,-.3],[0,.5,0]]
export function shade({x,y,level},{toLamp}){
  const [a,b,c]=onLevel(x,y,level)
  return body.reduce((sum,[i,j,k])=>sum+(sunny(a+i,b+j,c+k,toLamp)?1:0),0)/body.length
}
// How deep somebody is, 0..1, in the hedge at the tree, in the tall grass at the shelter or in the meadow at the
// lower left. The plants that stand before him there are in the map of build/picture/thicket.py.
export const hedge=(x,y)=>x>1040?clamp((580-y)/60)*ease((x-1040)/60):y<450&&x<664?clamp((450-y)/30):0
export const meadow=(x,y)=>clamp((1.12-Math.hypot((x-172)/118,(y-716)/60))/.4)
