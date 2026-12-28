import {bend,clamp,ease,facing,mix} from './body.js'

// How a rabbit gets on: every foot stands on its print until it is lifted and comes down on the next one,
// the body goes over the feet, and the legs reach from one to the other.
const rad=Math.PI/180,low=facing(90)(1,0,0)[1]
// A print on the picture: so far ahead and aside of a body at spot (pixel, pixels for a centimetre) that looks to "turn".
function print(spot,turn,f,side){
  const c=Math.cos(turn*rad),s=Math.sin(turn*rad)
  return [spot[0]+(side*s-f*c)*spot[2],spot[1]+(f*s+side*c)*low*spot[2]]
}
// Where a print lies for the body now: ahead, aside.
function seenFrom(spot,turn,[x,y]){
  const c=Math.cos(turn*rad),s=Math.sin(turn*rad),dx=(x-spot[0])/spot[2],dz=(y-spot[1])/spot[2]/low
  return [dz*s-dx*c,dx*s+dz*c]
}
const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
// Feet of one who sits: ahead, up, aside.
const feet={toeN:[4.6,1.5,5.4],toeF:[4.6,1.5,-5.4],pawN:[8.6,1.4,2.4],pawF:[8.6,1.4,-2.4]}
const put=(j,v)=>{j[0]=v[0];j[1]=v[1];j[2]=v[2]}
// A joint that bends to one side of the line from a to c, seen from aside: 1 to the back of who stands, -1 to the front.
function joint(a,c,one,two,way,out=0){
  const x=c[0]-a[0],y=c[1]-a[1],l=Math.hypot(x,y)||1
  return bend(a,c,one,two,[way*y/l,-way*x/l,out])
}
// Legs between the body and feet that are away from where they are in the pose.
// air: how far a hind leg trails, 0..1: then it is almost straight.
function reach(p,air=0){
  for(const side of 'NF'){
    const out=side==='N'?.25:-.25,toe=p['toe'+side],thigh=p['thigh'+side],heel=p['heel'+side],knee=p['knee'+side],a=clamp(Math.max(far(toe,feet['toe'+side])/3,air*9))
    if(a>0){
      const d=far(thigh,toe),h=joint(thigh,toe,mix(clamp(d-6.7,6.2,13.4),clamp(d-7,8.4,13.4),air),mix(10,7.8,air),1);h[1]=Math.max(h[1],1.6)
      put(heel,heel.map((v,i)=>i<3?mix(v,h[i],a):v))
      const k=joint(thigh,heel,7.4,6.8,-1,out*(1-air*.6));k[1]=Math.max(k[1],2.4)
      put(knee,knee.map((v,i)=>i<3?mix(v,k[i],a):v))
    }
    const paw=p['paw'+side],shoulder=p['shoulder'+side],elbow=p['elbow'+side],b=clamp(far(paw,feet['paw'+side])/6)
    if(b>0){
      // The shoulder blade goes along when the paw is far away.
      const long=far(paw,shoulder),more=Math.max(0,long-9)*.6/long*b
      for(let i=0;i<3;i++)shoulder[i]+=(paw[i]-shoulder[i])*more
      const e=joint(shoulder,paw,4.4,4.8,1,out)
      put(elbow,elbow.map((v,i)=>i<3?mix(v,e[i],b):v))
    }
  }
}
// Puts a foot between two prints: "way" 0..1 from the first to the second one, "up" its height, more: centimetres added ahead.
function step(p,name,here,turn,a,b,way,up,more=0){
  const [f,s]=seenFrom(here,turn,[mix(a[0],b[0],way),mix(a[1],b[1],way)]),x=f+more
  // In the air a leg is never longer than it is.
  put(p[name],[way>0&&way<1?x>16.5?16.5+2.5*(1-Math.exp((16.5-x)/2.5)):x<-15?-15-7*(1-Math.exp((15+x)/7)):x:x,up,s])
}

// A hop in shares of its time: it gathers itself until .1, pushes off until .32, flies until .76 and is caught by the fore paws.
const off=.32,down=.76
// Share of the way that the body has made. a, b: its speed at the beginning and at the end, 0 when it stops there.
export function gone(s,a=0,b=0){
  const v=(1-a*.21-b*.12)/.67
  if(s<=.1)return Math.max(0,s)*a
  if(s<=off){const x=s-.1;return .1*a+a*x+(v-a)*x*x/.44}
  const begun=.21*a+.11*v
  if(s<=down)return begun+v*(s-off)
  const x=1-Math.min(1,s);return 1-b*x-(v-b)*x*x/.48
}
const cycle=[[0,'press'],[.1,'press'],[.34,'leap'],[.52,'leap'],[.77,'land'],[1,'press']],q={}
const trunk=['hip','mid','chest','neck','head','look','ears','eyes','fold','tail','thighN','thighF','shoulderN','shoulderF']
const span=(s,a,b)=>clamp((s-a)/(b-a)),bump=(s,a,b)=>Math.sin(span(s,a,b)*Math.PI)
// data: from and at as pixels, old and turn: headings, far: centimetres, high, a and b as above, back and next:
// how far behind the usual place the fore paws come down in a run, fresh: it sat before, joy: -1 or 1 for a leap with a twist.
// Gives the heading and the height.
export function hopped(p,poses,{old,turn,sweep,far:long,high,a=0,b=0,back=0,next=0,joy=0,fresh},s,here,start,end){
  const big=joy?1:long?clamp(long/52,.32,1):.35,i=Math.max(1,cycle.findIndex(one=>one[0]>=s)),[x,one]=cycle[i-1],[y,two]=cycle[i]
  // A small hop bends the body only a little.
  for(const key in poses.crouch){const c=poses.crouch[key];(p[key]??=[]).length=c.length;for(let k=0;k<c.length;k++)p[key][k]=c[k]}
  const share=ease((s-x)/(y-x)),low=poses.press
  for(const key of trunk){const u=poses[one][key],v=poses[two][key],c=low[key];for(let k=0;k<c.length;k++)p[key][k]=c[k]+(u[k]+(v[k]-u[k])*share-c[k])*(key==='ears'||key==='fold'?1:big)}
  // Out of a rest it ducks first.
  if(fresh&&s<.24){const k=ease(s/.24);for(const key of trunk){const c=poses.crouch[key];for(let i=0;i<c.length;i++)p[key][i]=c[i]+(p[key][i]-c[i])*k}}
  const heading=q=>old+sweep*(long&&!joy?ease(q/.27):ease(span(q,.26,.78))),body=q=>{const g=gone(q,a,b);return start.map((v,i)=>v+(end[i]-v)*g)}
  const now=heading(s),fly=span(s,off,down),up=high*4*fly*(1-fly)
  // The fore paws come down where they reach the ground, before the body has made the rest of its way.
  const v=(1-a*.21-b*.12)/.67,rest=(5.4+next)/Math.max(long,1),x2=(v-b)/.48,touch=long?1-Math.min(.24,(Math.sqrt(b*b+4*x2*rest)-b)/2/x2):down
  for(const [n,side] of ['N','F'].entries()){
    const hind='toe'+side,fore='paw'+side,h=feet[hind],f=feet[fore],late=n*.03
    // The hind feet stay behind a little and come forward together, past the fore paws.
    const t=span(s,off,.87+late*.5),w=span(s,a?0:.09+late,touch+(joy?.03:-.02)+late*1.6)
    const first=print(start,old,h[0],h[2]),last=print(end,turn,h[0],h[2]),height=h[1]+Math.sin(t*Math.PI)*mix(1.2,2.6,big)
    if(t<=0||t>=1)step(p,hind,here,now,first,last,t,height)
    else{
      // In the air they swing beside the body: they leave the ground and meet it at the speed at which it goes by.
      const landed=.87+late*.5,time=landed-off,seen=(q,mark)=>seenFrom(body(q),heading(q),mark),slow=(q,mark,k)=>seen(q+.01,mark).map((v,i)=>(v-seen(q-.01,mark)[i])*50*time*k)
      const u=seen(off,first),v=seen(landed,last),du=slow(off,first,.5),dv=slow(landed,last,.5),t2=t*t,t3=t2*t
      const [x,y]=u.map((_,i)=>(2*t3-3*t2+1)*u[i]+(t3-2*t2+t)*du[i]+(3*t2-2*t3)*v[i]+(t3-t2)*dv[i])
      put(p[hind],[Math.max(x,-22),height,y])
    }
    step(p,fore,here,now,print(start,old,f[0]-back,f[2]),print(end,turn,f[0]-next,f[2]),ease(w**.92),f[1]+Math.sin(w*Math.PI)*mix(1.6,7.4,big),3*big*bump(w,.2,1))
  }
  if(joy){
    // In the air the hindquarters swing to one side and kick, the head goes to the other.
    const k=bump(s,off,down),kick=bump(s,.42,.74)
    p.hip[1]+=5*k;for(const side of 'NF'){p['thigh'+side][1]+=3.4*k;p['toe'+side][0]-=13*kick;p['toe'+side][1]+=6*kick}p.tail[1]+=6*k
    reach(p,k)
    const turnBy=(keys,angle)=>{const c=Math.cos(angle*rad),d=Math.sin(angle*rad),[f,,z]=p.mid;for(const key of keys){const j=p[key],x=j[0]-f,y=j[2]-z;j[0]=f+x*c-y*d;j[2]=z+y*c+x*d}}
    turnBy(['hip','tail','thighN','thighF','kneeN','kneeF','heelN','heelF','toeN','toeF'],joy*34*k);turnBy(['chest','neck','head','shoulderN','shoulderF','elbowN','elbowF','pawN','pawF'],joy*-15*k)
    p.look[1]+=joy*16*k
  }else reach(p,big*bump(s,off-.08,.9))
  return [now,up]
}
// A small step while it feeds: the fore paws go ahead one after the other, then the hind feet follow together.
export const drawn=s=>.5*ease(span(s,0,.42))+.5*ease(span(s,.48,.86))
export function crept(p,turn,s,here,start,end){
  for(const [n,side] of ['N','F'].entries()){
    const hind='toe'+side,fore='paw'+side,h=feet[hind],f=feet[fore],w=span(s,.03+n*.2,.24+n*.2),t=span(s,.52,.84)
    step(p,fore,here,turn,print(start,turn,f[0],f[2]),print(end,turn,f[0],f[2]),ease(w),f[1]+1.5*Math.sin(w*Math.PI))
    step(p,hind,here,turn,print(start,turn,h[0],h[2]),print(end,turn,h[0],h[2]),ease(t),h[1]+2.2*Math.sin(t*Math.PI))
  }
  const hop=bump(s,.5,.86);for(const [key,by] of [['hip',2.2],['thighN',2.2],['thighF',2.2],['tail',2.4],['mid',1]])p[key][1]+=hop*by
  reach(p)
}
