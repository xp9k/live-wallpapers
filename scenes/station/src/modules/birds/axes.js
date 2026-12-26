// The 16 axes along which birds move. A heading is counted in steps of 22.5 degrees: 0 is the left of the
// picture, 4 down or at the viewer, 8 the right, 12 up or away. In the air the steps are those of the
// picture itself, on the ground they are seen flat, from 13 degrees above, as in animals/way.js.
export const step=Math.PI/8,low=Math.sin(13*Math.PI/180)
export const aside=[],down=[]
for(let i=0;i<16;i++){aside.push(-Math.cos(i*step));down.push(Math.sin(i*step))}
const {abs,min,max,floor,ceil,hypot,sin,cos}=Math
export const round=i=>(i%16+16)%16
// The axis nearest to a movement on the picture; flat: "low" on the ground.
export const nearest=(dx,dy,flat=1)=>round(Math.round(Math.atan2(dy/flat,-dx)/step))
// The shorter way from one axis to another, -8..7 steps.
export const turns=(a,b)=>round(b-a+8)-8
// The axis that rises by e steps to the right or to the left.
export const rising=(right,e)=>round(right?8+e:-e)

// Every way is the sum of two neighbouring axes: [axis, length, axis, length].
export function split(dx,dy){
  const l=hypot(dx,dy),turn=Math.atan2(dy,-dx)/step,first=floor(turn),part=(turn-first)*step,all=sin(step)
  return [round(first),l*sin(step-part)/all,round(first+1),l*sin(part)/all]
}
// Legs [axis, length] of a flight between two places that bends one way only. bow 1: up at once and from above
// onto the goal, -1: it drops, and rises to the goal. first, last: steps above the level, long: shares of the way.
export function legs(dx,dy,bow,first,last,long=.2){
  const right=dx>=0,l=hypot(dx,dy),direct=Math.atan2(-dy*bow,abs(dx))/step
  const fixed=[max(ceil(direct)+1,first),min(floor(direct)-1,last)].map(e=>max(-3,min(3,e))).map(e=>[e,min(l*long,abs(dx)*.32/cos(e*step))])
  let all
  for(let n=0;n<4;n++){
    let x=abs(dx),y=dy*bow
    for(const [e,a] of fixed){x-=a*cos(e*step);y+=a*sin(e*step)}
    const [i,a,j,b]=split(x,y)
    all=[...fixed,[turns(8,i),a],[turns(8,j),b]].filter(one=>one[1]>l*.02).sort((p,q)=>q[0]-p[0])
    // No corner of more than two steps.
    const k=all.findIndex((one,i)=>i&&all[i-1][0]-one[0]>2)
    if(k<0)break
    fixed.push([Math.round((all[k-1][0]+all[k][0])/2),l*.08])
  }
  return all.map(([e,a])=>[rising(right,e*bow),a])
}

// Puts such a flight on a course, within so many seconds; what the shortest legs left out goes to the others.
export function flight(way,x,y,z,gx,gy,gz,time,all){
  let long=0,dx=gx-x,dy=gy-y
  for(const [axis,l] of all){long+=l;dx-=aside[axis]*l;dy-=down[axis]*l}
  way.begin(x,y,z)
  for(const [axis,l] of all){const part=l/long;way.go(aside[axis]*l+dx*part,down[axis]*l+dy*part,(gz-z)*part,time*part)}
}

// A way through the air: straight legs and a short smooth curve from each to the next. Places are pixels
// and metres from the eye; bend: seconds that a curve takes at most.
export function course(most=20,bend=.5){
  const at=new Float64Array(most+1),px=new Float64Array(most+1),py=new Float64Array(most+1),pz=new Float64Array(most+1)
  const vx=new Float64Array(most),vy=new Float64Array(most),vz=new Float64Array(most),curve=new Float64Array(most+1)
  let n=0
  return {
    get end(){return at[n]},
    get room(){return most-n},
    get x(){return px[n]},get y(){return py[n]},get z(){return pz[n]},
    begin(x,y,z){n=0;at[0]=0;px[0]=x;py[0]=y;pz[0]=z;curve[0]=0},
    // From the last place by so much, within so many seconds.
    go(dx,dy,dz,time){
      if(n>=most||!(time>0))return
      vx[n]=dx/time;vy[n]=dy/time;vz[n]=dz/time
      px[n+1]=px[n]+dx;py[n+1]=py[n]+dy;pz[n+1]=pz[n]+dz;at[n+1]=at[n]+time
      if(n)curve[n]=min(bend,.92*min(time,at[n]-at[n-1]))
      curve[++n]=0
    },
    leg(axis,length,speed,dz=0){this.go(aside[axis]*length,down[axis]*length,dz,length/speed)},
    // Where it is after t seconds.
    spot(o,t){
      t=max(0,min(at[n],t))
      let i=0,k=n
      while(k-i>1){const m=(i+k)>>1;if(at[m]<=t)i=m;else k=m}
      const c=t-at[i]<curve[i]/2?i:at[i+1]-t<curve[i+1]/2?i+1:-1
      if(c<0){const s=t-at[i];o.x=px[i]+vx[i]*s;o.y=py[i]+vy[i]*s;o.z=pz[i]+vz[i]*s;return}
      const w=curve[c],u=(t-at[c])/w+.5,a=u-.5,b=u*u*u*(1-u/2)
      o.x=px[c]+w*(vx[c-1]*a+(vx[c]-vx[c-1])*b);o.y=py[c]+w*(vy[c-1]*a+(vy[c]-vy[c-1])*b);o.z=pz[c]+w*(vz[c-1]*a+(vz[c]-vz[c-1])*b)
    }}
}
// How a flight at a steady speed looks on the picture along an axis: across at full length, up and down
// mostly into the depth. The share of the speed that is seen.
export const seen=(axis,least=.4)=>hypot(aside[axis],least*down[axis])

// Roams round a place for some seconds and leaves. roll: random numbers; from, to: pixels, the first and the last
// place, both out of sight; axis: the first; place: [x, y, half width, half height]; deep: [nearest, farthest] in
// metres; speed: metres a second; time: [shortest, longest] leg; wild: steps of a turn at most.
export function roam(way,{roll,from,to,axis,place:[cx,cy,rx,ry],deep:[near,far],speed,time:[brief,long],wild=2,seconds,least=.4}){
  const pick=(a,b)=>a+(b-a)*roll()
  const fly=(axis,time)=>{
    const share=seen(axis,least),z=way.z,toward=z>far?-1:z<near?1:roll()<(z-near)/(far-near)?-1:1
    way.leg(axis,speed*share*1000/z*time,speed*share*1000/z,toward*speed*Math.sqrt(1-share*share)*time*.8)
  }
  way.begin(from[0],from[1],pick(near,far))
  // Straight in until it is there.
  for(let n=0;n<40&&hypot((way.x-cx)/rx,(way.y-cy)/ry)>.95;n++){
    const home=turns(axis,nearest(cx-way.x,cy-way.y))
    axis=round(axis+max(-1,min(1,home)));fly(axis,long*.6)
  }
  let spin=roll()<.5?-1:1
  while(way.end<seconds&&way.room>16){
    const outside=hypot((way.x-cx)/rx,(way.y-cy)/ry)>1,home=turns(axis,nearest(cx-way.x,cy-way.y)),level=turns(axis,aside[axis]>0?8:0)
    if(outside&&abs(home)>1){axis=round(axis+(home>0?1:-1)*min(wild,abs(home)));fly(axis,brief*pick(.9,1.3));continue}
    if(outside){fly(axis,pick(brief,long));continue}
    // Never long up or down: back to the level.
    if(abs(level)>1)spin=Math.sign(level);else if(roll()<.6)spin=-spin
    axis=round(axis+spin*(1+floor(roll()*wild)))
    fly(axis,abs(turns(axis,aside[axis]>0?8:0))>1?brief:pick(brief,long))
  }
  for(let n=0;n<14;n++){
    const home=turns(axis,nearest(to[0]-way.x,to[1]-way.y)),rest=hypot(to[0]-way.x,to[1]-way.y)
    // Close by is hidden enough.
    if(rest<34)return
    if(abs(home)<2)break
    // Beside it and too near for the curve: further on first.
    if(abs(home)<3||rest>brief*speed*2600/way.z)axis=round(axis+(home>0?1:-1)*min(2,abs(home)))
    fly(axis,brief)
  }
  const [a,la,b,lb]=split(to[0]-way.x,to[1]-way.y),pair=abs(turns(axis,a))<=abs(turns(axis,b))?[a,la,b,lb]:[b,lb,a,la]
  for(let i=0;i<4;i+=2)if(pair[i+1]>1)way.leg(pair[i],pair[i+1],speed*1000/way.z)
}
