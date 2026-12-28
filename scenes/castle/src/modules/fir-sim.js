import {airAt,air as strength} from './wind.js'
import screen from '../shaders/screen.vert'
import sway from '../shaders/fir.sway.glsl'
import spring from '../shaders/fir.twig.frag'

// The fir in the wind: a trunk, every branch by itself, the side twigs on them, and the balls that hang there,
// moved by the forces that they feel. Nothing here is a wave of its own, all of it is an answer to airAt().
//
//   tree(data) -> {step(dt,time,now), reset(time,now), place(branch,s,point,out), state, form, pushes, balls, events}
//   living(world,data) -> a layer that moves world.tree and brings it to the video card, for fir.sway.glsl
//
// data    fir.json: foot, top, branches [{axis,length,thick,mass,snow,area}], balls {fields,rows}; and twigs, the block
//         of that name in fir.bin as a Float32Array. No branch or no twig: -1 or 65535. (Or the old tree of picture.json.)
// now     {wind,storm} of this moment, world.now of picture.js
// step    goes on to the time in even beats of 1/30 s, two steps in each; a jump in time is a reset
// reset   starts nine seconds before the time and plays them: the same time and weather, the same tree
// place   where a point of the resting tree is now, without the spring of its twig. branch -1 is the trunk, s the
//         place along the branch 0..1, on the trunk height / top
// balls   eight numbers each: middle x,y,z, radius, unit vector from the middle up to its hook, turn in radians
// events  loose snow since the last call: [{time, bough, s, at, speed [x,y,z], mass, wide}], kg, m/s, metres
//
// The equations. A branch is a tapered beam that is held at the trunk. Its line moves by
//   up (a1 f1(s) + a2 f2(s)) + side (a3 f1(s) + a4 f2(s))   and turns about itself by   a5 f3(s),
// f1 and f2 are the two slowest shapes of such a beam. The trunk has two shapes of its own, in x and in z.
// With all of these numbers in one list q, Lagrange gives   M q'' + C q' + K q = F(air - q') + snow + touch.
// M is an arrow: every branch knows the trunk, because the trunk carries and turns its foot, and the trunk knows
// every branch. So the branches draw their swing out of the trunk as they do in a forest, and a step costs
// one pass over them and four equations. Steps are implicit midpoints:
//   (M + h/2 C + h h/4 K) v = M v0 + h/2 (F - K q0),   v in the middle of the step.
// Without wind the energy cannot grow, whatever the stiffness. A side twig is a spring in two directions on the
// moving branch, thrown by its jerk and pushed by the air: x'' + 2 z w x' + w w x = (air - 1.3 jerk) / length.
// There are twenty thousand of them, the video card solves them, see fir.twig.frag.
const {sin,cos,sqrt,abs,min,max,exp,log,floor,hypot,PI}=Math
const beatTime=1/30,parts=2,g=9.81           // seconds between two looks at the air, steps in that time
const lead=9,last=2,stride=4                 // seconds played by reset; all but the last two in steps four times as long
const wide=8,forms=12                        // numbers of four in a row of state and of form
const spots=8,faces=[[.5,.56],[.88,.44]]     // masses along a branch; where the air takes hold of it, share of its area
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>min(b,max(a,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
// Random numbers that depend only on two whole numbers: 0..1, and round 0 with the spread 1.
const whole=(a,b)=>{let h=Math.imul(a+1,374761393)+Math.imul(b+1,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0}
const hash=(a,b=0)=>whole(a,b)/4294967296,spread=(a,b)=>{const h=whole(a,b);return ((h&65535)+(h>>>16)-65535)*3.738e-5}

// Shapes of a branch whose radius falls to .22 at the tip, its needles spread like a fan: solved as a beam of
// eighty pieces, written as s s (a + b s + c s s + d s s s). The same numbers stand in fir.sway.glsl.
const f1=s=>s*s*(.4763+s*(.0939+s*(1.3506-s*.9207))),f2=s=>s*s*(.6011+s*(-11.8525+s*(21.1102-s*8.8588))),f3=s=>s*(2-s)
const slope1=s=>s*(.9526+s*(.2817+s*(5.4024-s*4.6035))),slope2=s=>s*(1.2022+s*(-35.5575+s*(84.4408-s*44.294)))
const beam=2.276,second=3.3                  // rate of the first shape for stiffness, mass and length 1; how much quicker the second is
const taper=s=>mix(1,.22,s**.7),fan=s=>max(0,sin(PI*min(1,s*.93+.05)**.8))**.8
const soft=5e9                               // stiffness of green branch wood, N/m2
const rho=1.3                                // kg in a cubic metre of cold air

// The two slowest shapes of the trunk with everything that it carries. load: kg at even heights, stiff: E I there.
function stem(top,load,stiff){
  const n=load.length,gap=top/(n-1),shapes=[]
  // How it bends under forces: moments from the top, then slope and place from the foot.
  const bend=force=>{
    const slope=new Float64Array(n),place=new Float64Array(n),moment=new Float64Array(n)
    let push=0
    for(let i=n-1;i--;){push+=force[i+1];moment[i]=moment[i+1]+push*gap}
    for(let i=1;i<n;i++){
      slope[i]=slope[i-1]+(moment[i]/stiff[i]+moment[i-1]/stiff[i-1])/2*gap
      place[i]=place[i-1]+(slope[i]+slope[i-1])/2*gap
    }
    return {place,slope}
  }
  for(let k=0;k<2;k++){
    let v=load.map((_,i)=>i*i*(k?i-n*.75:1)),slope,rate=0
    for(let round=0;round<60;round++){
      for(const one of shapes){
        let a=0,b=0
        load.forEach((m,i)=>{a+=v[i]*one.place[i]*m;b+=one.place[i]**2*m})
        v=v.map((x,i)=>x-a/b*one.place[i])
      }
      const next=bend(v.map((x,i)=>x*load[i])),end=next.place[n-1]
      rate=1/sqrt(abs(end/v[n-1]))
      v=Array.from(next.place,x=>x/end);slope=Array.from(next.slope,x=>x/end)
    }
    shapes.push({place:v,slope,rate})
  }
  return shapes
}

// air: another field instead of the wind of the scene, for tests.
export function tree(data,{air=airAt}={}){
  const {foot,top}=data.trunk??data,list=data.branches??data.boughs,count=list.length
  const axes=[[1,0,0],[0,1,0],[0,0,1]]
  // ---- What there is
  const boughs=list.map((one,n)=>{
    const {axis,length:long,thick,mass,area}=one,end=axis.length-1
    const on=s=>{const k=clamp(s)*end,i=min(end-1,floor(k));return axis[i].map((v,j)=>v+(axis[i+1][j]-v)*(k-i))}
    const base=axis[0],way=unit(axis[end].map((v,k)=>v-base[k])),side=unit(cross(way,[0,1,0])),up=cross(side,way)
    const at=Array.from({length:spots},(_,i)=>(i+.5)/spots),part=list=>{const sum=list.reduce((a,b)=>a+b);return list.map(v=>v/sum)}
    return {n,on,base,way,side,up,at,long,thick,area,mass:max(.05,mass),load:max(.02,one.snow),half:.36*long,own:k=>hash(n,k),
      wood:part(at.map(s=>.45*taper(s)**2/.37+.55*fan(s)/.62)),powder:part(at.map(s=>fan(s)+.1)),arm:at.map(s=>on(s).map((v,k)=>v-base[k]))}
  })
  // ---- The trunk carries its own wood, the branches with their snow, and the star. Its foot in the stand gives way
  // a little, so its stiffness is set by the rate that trees of this height have: .43 swings in a second.
  const nodes=61,thickness=y=>max(.04,mix(.23,.016,y/top))
  const bare=Array.from({length:nodes},(_,i)=>800*PI*thickness(i/(nodes-1)*top)**2*top/(nodes-1)*(i%(nodes-1)?1:.5)+(i===nodes-1?4:0)),load=[...bare]
  for(const {base,mass,load:snow} of boughs)load[clamp(Math.round(base[1]/top*(nodes-1)),1,nodes-1)]+=mass+snow
  const stems=stem(top,load,bare.map((_,i)=>thickness(i/(nodes-1)*top)**4)),slow=2*PI*.43
  // [shape 1, shape 2, slope 1, slope 2] of the trunk at a height
  const trunkAt=y=>{
    const k=clamp(y/top)*(nodes-1),i=min(nodes-2,floor(k)),t=k-i,h=top/(nodes-1),a=t*t*(3-2*t)
    return [...stems.map(({place,slope})=>mix(place[i],place[i+1],a)+h*(slope[i]*t*(1-t)**2-slope[i+1]*t*t*(1-t))),...stems.map(({slope})=>mix(slope[i],slope[i+1],t))]
  }
  // How far a point goes with the trunk, along a direction, for 1 m of shape 1 in x, 1 in z, 2 in x, 2 in z.
  // The trunk leans: what stands out from it is turned with it.
  const carry=([a,b,da,db],[rx,ry,rz],[x,y,z])=>[x*(a+da*ry)-y*da*rx,z*(a+da*ry)-y*da*rz,x*(b+db*ry)-y*db*rx,z*(b+db*ry)-y*db*rz]

  // ---- Numbers of the equations, five moves for every branch: up twice, side twice, turn. Behind them the trunk.
  const moves=5,size=count*moves,num=n=>new Float64Array(n)
  const stiff=num(size),damp=num(size),weight=num(size),massOwn=num(size),massSnow=num(size),pullOwn=num(size*4),pullSnow=num(size*4)
  const mass=num(size),pull=num(size*4),shut=num(size),trunkOwn=num(16),trunkSnow=num(count*16),trunkMass=num(16),solved=num(16),trunkStiff=num(4),trunkDamp=num(4)
  const holds=faces.length*14,hold=num(count*holds)          // for every face: carried along up, side, way; f1 and f2 of it
  const kinds=8,facts=num(count*kinds),ways=num(count*9)     // area, half width, length, jerk and wind that snow bears, snow; directions
  const slopes=faces.flatMap(([s])=>[slope1(s),slope2(s)])
  for(let i=0;i<nodes;i++){
    const [a,b]=stems.map(({place})=>place[i]),m=bare[i]
    for(const k of [0,1]){trunkOwn[k*5]+=m*a*a;trunkOwn[(k+2)*5]+=m*b*b;trunkOwn[k*4+k+2]+=m*a*b;trunkOwn[(k+2)*4+k]+=m*a*b}
  }
  // However many branches the model has, and however large they are: the wind bends the trunk as far.
  const lever=({base})=>trunkAt(base[1])[0],moved=bare.reduce((sum,m,i)=>sum+m*stems[0].place[i]**2,0)
  const cover=.1936*boughs.reduce((sum,one)=>sum+(one.mass+one.load)*lever(one)**2,moved)/boughs.reduce((sum,one)=>sum+one.area*lever(one),0)
  for(const one of boughs){
    const {n,on,base,way,side,up,at,wood,powder,arm,long,thick,area,half,own}=one,foothold=one.foothold=trunkAt(base[1]),b=n*moves
    for(let i=0;i<spots;i++){
      const m=wood[i]*one.mass,w=powder[i],s=at[i]
      for(const axis of axes){
        const c=carry(foothold,arm[i],axis)
        for(let j=0;j<4;j++)for(let k=0;k<4;k++){trunkOwn[j*4+k]+=m*c[j]*c[k];trunkSnow[n*16+j*4+k]+=w*c[j]*c[k]}
      }
      ;[[up,f1],[up,f2],[side,f1],[side,f2]].forEach(([axis,f],k)=>{
        const c=carry(foothold,arm[i],axis),v=f(s)
        massOwn[b+k]+=m*v*v;massSnow[b+k]+=w*v*v
        for(let j=0;j<4;j++){pullOwn[(b+k)*4+j]+=m*v*c[j];pullSnow[(b+k)*4+j]+=w*v*c[j]}
        weight[b+k]-=g*w*v*axis[1]
      })
      const span=(half*fan(s))**2/3+.002
      massOwn[b+4]+=m*span*f3(s)**2;massSnow[b+4]+=w*span*f3(s)**2
    }
    // The beam from its sizes, and behind it the thin shoots, which are softer than any beam: both give way in turn.
    const plain=beam*sqrt(soft*PI*thick**4/4*1.11/((one.mass+one.load)*long**3)),shoots=2*PI*3.1*long**-.3
    const rate=one.rate=1/sqrt(1/plain**2+1/shoots**2),uneven=k=>mix(.88,1.12,own(k))
    ;[rate*uneven(1),rate*second*uneven(2),rate*1.13*uneven(3),rate*1.13*second*uneven(4),rate*1.35*uneven(5)].forEach((w,k)=>{
      const m=massOwn[b+k]+one.load*massSnow[b+k]
      stiff[b+k]=w*w*m
      // Needles rub on each other, more in the short branches.
      damp[b+k]=2*w*m*[1,1.25,1,1.25,1.3][k]*mix(.10,.17,own(6))*mix(1.15,.9,clamp(long/4.5))
    })
    faces.forEach(([s],f)=>{
      const c=n*holds+f*14,r=on(s).map((v,k)=>v-base[k])
      ;[up,side,way].forEach((axis,k)=>hold.set(carry(foothold,r,axis),c+k*4))
      hold[c+12]=f1(s);hold[c+13]=f2(s)
    })
    facts.set([area*cover,half,long,mix(11,22,own(7)),mix(9,16,own(8)),one.load],n*kinds)
    ways.set([...up,...side,...way],n*9)
  }
  for(let j=0;j<4;j++){
    const m=boughs.reduce((sum,{n,load})=>sum+load*trunkSnow[n*16+j*5],trunkOwn[j*5]),w=slow*(j>1?stems[1].rate/stems[0].rate:1)*(j&1?1.04:1) // no trunk is quite round
    trunkStiff[j]=w*w*m
    trunkDamp[j]=2*.09*w*m
  }
  // ---- Who touches whom: the nearest places of neighbours, found once. They press each other softly when they
  // come nearer than they stand at rest, and the lowest lie down on the snow.
  const touch=[],across=(one,s,way,sign)=>[one.up,one.up,one.side,one.side].map((axis,k)=>sign*dot(axis,way)*(k&1?f2(s):f1(s)))
  const lines=boughs.map(({on})=>[.45,.6,.75,.9,1].map(s=>[s,on(s)])),pressed=(one,pen,b)=>stiff[one.n*moves+(b?2:0)]*pen
  for(const one of boughs){
    const near=[]
    for(const other of boughs)if(other.n>one.n&&hypot(...one.on(.7).map((v,k)=>v-other.on(.7)[k]))<one.long*.6+other.long*.6){
      let best=[1e9]
      for(const [s,p] of lines[one.n])for(const [r,o] of lines[other.n]){const d=hypot(p[0]-o[0],p[1]-o[1],p[2]-o[2]);if(d<best[0])best=[d,s,r,p,o]}
      if(best[0]<.42)near.push([...best,other])
    }
    near.sort((a,b)=>a[0]-b[0])
    for(const [d,s,r,p,o,other] of near.slice(0,3)){
      const way=unit(o.map((v,k)=>v-p[k])),k=.35*min(pressed(one,1),pressed(other,1)),m=k/min(one.rate,other.rate)**2
      touch.push([one.n*moves,other.n*moves,max(.012,d-.17),k,.7*sqrt(k*m),...across(one,s,way,1),...across(other,r,way,-1)])
    }
    const tip=one.on(1)[1]
    if(tip<.75){const k=.8*pressed(one,1);touch.push([one.n*moves,-1,max(.01,tip-.10),k,k/one.rate,...across(one,1,[0,-1,0],1),0,0,0,0])}
  }
  const pairs=touch.length,ties=num(pairs*11),ends=new Int32Array(pairs*2)
  touch.forEach(([i,j,...rest],n)=>{ends[n*2]=i;ends[n*2+1]=j;ties.set(rest,n*11)})

  // ---- What moves
  const T=size,q=num(size+4),v=num(size+4),q0=num(size+4),v0=num(size+4),force=num(size+4),half=num(size+4),right=num(4)
  const snow=num(count),snow0=num(count),goal=num(count),rest=num(count),jerk=num(count),shed=num(count)
  const here=num(count*3),from=num(count*3),to=num(count*3),swirl=num(count*3),heard=[0,0,0],events=[]
  let beat=0,pace=1,h=beatTime/parts,known=false,quiet=false    // beats of 1/30 s since the time 0, how many are taken at once

  // Snow makes a branch heavier: all that hangs on it is counted anew, when it has changed enough to be felt.
  const laid=num(count)
  function weigh(){
    laid.set(snow)
    trunkMass.set(trunkOwn)
    for(let n=0;n<count;n++)for(let k=0;k<16;k++)trunkMass[k]+=snow[n]*trunkSnow[n*16+k]
    solved.set(trunkMass)
    for(let j=0;j<4;j++)solved[j*5]+=h/2*trunkDamp[j]+h*h/4*trunkStiff[j]
    for(let n=0,i=0,p=0;n<count;n++)for(let k=0;k<moves;k++,i++,p+=4){
      const c=shut[i]=1/((mass[i]=massOwn[i]+snow[n]*massSnow[i])+h/2*damp[i]+h*h/4*stiff[i])
      if(k===4)continue
      for(let j=0;j<4;j++)pull[p+j]=pullOwn[p+j]+snow[n]*pullSnow[p+j]
      for(let j=0;j<4;j++)for(let l=0;l<4;l++)solved[j*4+l]-=pull[p+j]*pull[p+l]*c
    }
    invert(solved)
  }

  // ---- The air, fifteen times in a second, at 30 places round the crown; a branch feels the four next to it. The
  // field knows eddies down to a metre. Smaller ones the crown makes itself: they are as large as a branch is
  // wide and pass it with the speed of the air. Branches in the lee get little wind, but the eddies of the others.
  // The field is measured for flakes, which a metre in a second carries away. A heavy fir hardly feels that: in a
  // breeze of 1 m/s it gets a third of the wind, from 7 m/s on all of it. A light wind comes in puffs that break up in
  // the crown, and between them the tree finds its rest; a strong one never lets go.
  const feel=speed=>1.27*speed**.98*mix(.3,1,smooth(-.2,1.9,log(speed))**2)
  const floors=[1.2,3.5,6.5,9.5,13],round=6,reach=y=>4.75*max(.05,1-(y-1.75)/13)**.96*.72+.1
  const posts=floors.flatMap(y=>Array.from({length:round},(_,k)=>[foot[0]+reach(y)*sin(k/round*2*PI),y,foot[2]+reach(y)*cos(k/round*2*PI)])),blows=num(posts.length*3)
  const nearPosts=new Int32Array(count*4),shares=num(count*4)
  boughs.forEach(({n,on})=>{
    const [x,y,z]=on(.7),a=((Math.atan2(x-foot[0],z-foot[2])/2/PI+1)%1)*round,k=floor(a),t=a-k,j=clamp(floors.findIndex(v=>v>y)-1,0,floors.length-2),i=y>=floors[floors.length-1]?floors.length-2:j,u=clamp((y-floors[i])/(floors[i+1]-floors[i]))
    ;[[0,0],[0,1],[1,0],[1,1]].forEach(([d,e],m)=>{nearPosts[n*4+m]=((i+d)*round+(k+e)%round)*3;shares[n*4+m]=(d?u:1-u)*(e?t:1-t)})
  })
  const scene=air===airAt,unrest=.55
  // How much of the wind comes to every place on the average: the field, heard at twelve times far from each other.
  const part=posts.map(([x,y,z])=>{
    let sum=0
    for(let k=0;k<12;k++){airAt(x,y,z,k*53.7,{wind:1,storm:.3},heard);sum+=hypot(...heard)/12}
    return max(.15,sum/strength({wind:1,storm:.3}))
  })
  // The field at a beat. The last two stay: every other beat lies in the middle of them.
  const fields=[num(posts.length*3),num(posts.length*3)],times=[-1,-1]
  function field(number,now){
    if(times[0]===number)return fields[0]
    if(times[1]===number)return fields[1]
    const k=times[0]<times[1]?0:1,one=fields[k]
    times[k]=number
    posts.forEach(([x,y,z],n)=>{air(x,y,z,number*beatTime,now,heard);one[n*3]=heard[0];one[n*3+1]=heard[1];one[n*3+2]=heard[2]})
    return one
  }
  function listen(out,number,now){
    const dt=h*parts,speed=scene?strength(now):1
    if(!speed){out.fill(0);swirl.fill(0);return}
    const crown=scene?feel(speed):0,most=scene?2+1.7*crown:1e9,light=scene?1-smooth(1.5,9,crown):0,lull=mix(.1,1,light)+.7*(1-smooth(.4,1.4,crown)),even=.5*light,stir=mix(.12,.72,light)
    const odd=pace===1&&number%2,a=field(number-odd,now),b=odd?field(number+1,now):a
    for(let n=0,i=0;n<posts.length;n++,i+=3){
      const x=(a[i]+b[i])/2,y=(a[i+1]+b[i+1])/2,z=(a[i+2]+b[i+2])/2
      const scale=scene?crown/speed*part[n]**-even*min(1.35,sqrt(x*x+y*y+z*z)/(speed*part[n]))**lull:1
      blows[i]=x*scale;blows[i+1]=y*scale;blows[i+2]=z*scale
    }
    for(let n=0;n<count;n++){
      const i=n*3,m=n*4
      let x=0,y=0,z=0
      for(let k=0;k<4;k++){const p=nearPosts[m+k],s=shares[m+k];x+=blows[p]*s;y+=blows[p+1]*s;z+=blows[p+2]*s}
      const raw=sqrt(x*x+y*y+z*z),less=1/sqrt(1+(raw/most)**2),fast=raw*less,wild=unrest*(.8*fast+stir*sqrt(fast*crown)),keep=exp(-dt*max(fast,.3*crown)/(.25+facts[n*kinds+1])),fresh=sqrt(1-keep*keep)
      swirl[i]=swirl[i]*keep+fresh*spread(i,number);swirl[i+1]=swirl[i+1]*keep+fresh*spread(i+1,number);swirl[i+2]=swirl[i+2]*keep+fresh*spread(i+2,number)
      out[i]=x*less+swirl[i]*wild;out[i+1]=y*less+swirl[i+1]*wild;out[i+2]=z*less+swirl[i+2]*wild
    }
  }

  // ---- The forces of the air
  function push(share){
    force.fill(0)
    const X0=v[T],Z0=v[T+1],X1=v[T+2],Z1=v[T+3]
    let t0=0,t1=0,t2=0,t3=0
    for(let n=0;n<count;n++){
      const i=n*3,b=n*moves,w=n*kinds,d=n*9,ux=mix(from[i],to[i],share),uy=mix(from[i+1],to[i+1],share),uz=mix(from[i+2],to[i+2],share)
      here[i]=ux;here[i+1]=uy;here[i+2]=uz
      const un=ux*ways[d]+uy*ways[d+1]+uz*ways[d+2],ut=ux*ways[d+3]+uy*ways[d+4]+uz*ways[d+5],ud=ux*ways[d+6]+uy*ways[d+7]+uz*ways[d+8]
      const area=.5*rho*facts[w],broad=facts[w+1],l=1/facts[w+2],twist=q[b+4],v1=v[b],v2=v[b+1],v3=v[b+2],v4=v[b+3]
      let turn=0,b0=0,b1=0,b2=0,b3=0
      for(let f=0;f<faces.length;f++){
        const c=n*holds+f*14,A=hold[c+12],B=hold[c+13],sa=slopes[f*2]*l,sb=slopes[f*2+1]*l
        // The air as the moving branch feels it: across the fan of its twigs, sideways, along.
        const rn=un-(v1*A+v2*B+hold[c]*X0+hold[c+1]*Z0+hold[c+2]*X1+hold[c+3]*Z1)
        const rt=ut-(v3*A+v4*B+hold[c+4]*X0+hold[c+5]*Z0+hold[c+6]*X1+hold[c+7]*Z1)
        const rd=ud-(hold[c+8]*X0+hold[c+9]*Z0+hold[c+10]*X1+hold[c+11]*Z1),r=sqrt(rn*rn+rt*rt+rd*rd)
        // A bent or turned branch shows the wind another side of it.
        const tilt=sa*q[b]+sb*q[b+1],yaw=sa*q[b+2]+sb*q[b+3],plate=rn-tilt*rd+twist*rt,edge=rt-yaw*rd-twist*rn
        // Twigs and needles lay themselves along a strong wind: the force grows more slowly than its square.
        const p=area*faces[f][1]*r/(1+r*(.12+.012*r)),fn=p*1.3*plate,ft=p*(.8*edge+.25*twist*plate),fd=p*(.45*rd-1.3*plate*tilt)
        b0+=fn*A;b1+=fn*B;b2+=ft*A;b3+=ft*B
        // One half of the fan gets more of it than the other: that turns the branch about itself.
        turn+=p*broad*(.35*plate*edge/(r+.5)+.30*swirl[i]*r)
        t0+=fn*hold[c]+ft*hold[c+4]+fd*hold[c+8];t1+=fn*hold[c+1]+ft*hold[c+5]+fd*hold[c+9]
        t2+=fn*hold[c+2]+ft*hold[c+6]+fd*hold[c+10];t3+=fn*hold[c+3]+ft*hold[c+7]+fd*hold[c+11]
      }
      // Snow, more or less than on the resting tree of the model.
      const more=snow[n]-facts[w+5]
      force[b]=b0+more*weight[b];force[b+1]=b1+more*weight[b+1];force[b+2]=b2+more*weight[b+2];force[b+3]=b3+more*weight[b+3];force[b+4]=turn
    }
    force[T]=t0;force[T+1]=t1;force[T+2]=t2;force[T+3]=t3
  }
  function meet(){
    for(let n=0,c=0;n<pairs;n++,c+=11){
      const i=ends[n*2],j=ends[n*2+1]
      let near=ties[c+3]*q[i]+ties[c+4]*q[i+1]+ties[c+5]*q[i+2]+ties[c+6]*q[i+3]-ties[c]
      if(j>=0)near+=ties[c+7]*q[j]+ties[c+8]*q[j+1]+ties[c+9]*q[j+2]+ties[c+10]*q[j+3]
      if(near<=0)continue
      let fast=ties[c+3]*v[i]+ties[c+4]*v[i+1]+ties[c+5]*v[i+2]+ties[c+6]*v[i+3]
      if(j>=0)fast+=ties[c+7]*v[j]+ties[c+8]*v[j+1]+ties[c+9]*v[j+2]+ties[c+10]*v[j+3]
      const press=max(0,ties[c+1]*(near+h*fast)+ties[c+2]*fast*min(1,near*60))
      for(let k=0;k<4;k++){force[i+k]-=press*ties[c+3+k];if(j>=0)force[j+k]-=press*ties[c+7+k]}
    }
  }

  // ---- One step
  function advance(){
    for(let j=0;j<4;j++)right[j]=h/2*(force[T+j]-trunkStiff[j]*q[T+j])+trunkMass[j*4]*v[T]+trunkMass[j*4+1]*v[T+1]+trunkMass[j*4+2]*v[T+2]+trunkMass[j*4+3]*v[T+3]
    const X0=v[T],Z0=v[T+1],X1=v[T+2],Z1=v[T+3]
    let r0=right[0],r1=right[1],r2=right[2],r3=right[3]
    for(let i=0,p=0;i<size;i++,p+=4){
      const a=pull[p],b=pull[p+1],c=pull[p+2],d=pull[p+3],sum=half[i]=mass[i]*v[i]+h/2*(force[i]-stiff[i]*q[i])+a*X0+b*Z0+c*X1+d*Z1,less=v[i]-sum*shut[i]
      r0+=a*less;r1+=b*less;r2+=c*less;r3+=d*less
    }
    for(let j=0;j<4;j++)half[T+j]=solved[j*4]*r0+solved[j*4+1]*r1+solved[j*4+2]*r2+solved[j*4+3]*r3
    const x0=half[T],z0=half[T+1],x1=half[T+2],z1=half[T+3]
    for(let i=0,p=0;i<size;i++,p+=4)half[i]=(half[i]-pull[p]*x0-pull[p+1]*z0-pull[p+2]*x1-pull[p+3]*z1)*shut[i]
    for(let n=0,b=0;n<count;n++,b+=moves){
      const a=half[b]-v[b]+half[b+1]-v[b+1],c=half[b+2]-v[b+2]+half[b+3]-v[b+3],now=2*sqrt(a*a+c*c)/h      // of the tip, m/s2
      if(now>jerk[n])jerk[n]=now
    }
    for(let i=0;i<size+4;i++){q[i]+=h*half[i];v[i]=2*half[i]-v[i]}
  }
  // From one look at the air to the next.
  const pushes=[],spare=[],rows=4                            // what the card needs for the twigs, four numbers of four for a branch and beat
  function go(now){
    if(known)from.set(to);else listen(from,beat,now)
    beat+=pace
    listen(to,beat,now)
    known=true
    q0.set(q);v0.set(v);snow0.set(snow);pend0.set(pend);turns0.set(turns)
    weather(now)
    for(let k=0;k<parts;k++){push((k+.5)/parts);if(!quiet&&pace===1)meet();advance();swing()}
    if(pace>1)return
    const out=spare.pop()??new Float32Array(count*rows*4),dt=beatTime
    for(let n=0;n<count;n++){
      const o=n*rows*4,b=n*moves,i=n*3,[A,B]=boughs[n].foothold
      for(let k=0;k<4;k++)out[o+k]=(v[b+k]-v0[b+k])/dt
      out[o+4]=((v[T]-v0[T])*A+(v[T+2]-v0[T+2])*B)/dt;out[o+5]=0;out[o+6]=((v[T+1]-v0[T+1])*A+(v[T+3]-v0[T+3])*B)/dt;out[o+7]=(v[b+4]-v0[b+4])/dt
      out[o+8]=here[i];out[o+9]=here[i+1];out[o+10]=here[i+2];out[o+11]=snow[n]/facts[n*kinds+5]
    }
    out.beat=beat
    pushes.push(out)
    if(pushes.length>last/beatTime)spare.push(pushes.shift())
  }

  // ---- Snow on the branches, thirty times in a second
  const full=({n,own},now)=>facts[n*kinds+5]*mix(.86,1.12,smooth(0,.8,now.storm))*mix(.93,1.07,own(9))
  function weather(now){
    const dt=h*parts,time=(beat-pace)*beatTime
    let changed=false
    const soften=1-exp(-dt/.1)
    for(let n=0;n<count;n++){
      const w=n*kinds,i=n*3
      rest[n]-=dt
      // A strong jerk throws powder off, a strong wind takes a little of it along.
      const thrown=jerk[n]>facts[w+3],blown=here[i]**2+here[i+1]**2+here[i+2]**2>facts[w+4]**2
      if(rest[n]<=0&&(thrown||blown)&&goal[n]>.3*facts[w+5]){
        const luck=hash(n,1000+shed[n]++),lost=goal[n]*(thrown?mix(.16,.55,luck*luck)*min(1.5,jerk[n]/facts[w+3]):mix(.03,.09,luck))
        goal[n]-=lost
        rest[n]=mix(40,160,hash(n,2000+shed[n]))
        loosen(n,lost,time)
      }
      jerk[n]=0
      // It falls again: some minutes to a full load, one in a storm.
      const most=full(boughs[n],now)
      if(now.storm>0&&goal[n]<most)goal[n]+=(most-goal[n])*dt/mix(300,50,sqrt(now.storm))
      snow[n]+=(goal[n]-snow[n])*soften
      if(abs(snow[n]-laid[n])>.01*facts[w+5])changed=true
    }
    if(changed)weigh()
  }
  function loosen(n,lost,time){
    const b=n*moves,s=mix(.55,.85,hash(n,3000+shed[n])),{on,side,up,long}=boughs[n],A=f1(s),B=f2(s)
    const along=(list,k)=>up[k]*(list[b]*A+list[b+1]*B)+side[k]*(list[b+2]*A+list[b+3]*B)
    events.push({time,bough:n,s,at:on(s).map((x,k)=>x+along(q,k)),speed:[0,1,2].map(k=>along(v,k)),mass:lost,wide:.3*long})
  }

  // ---- The balls: weights on short threads. Their hooks go with the branches, the air pushes them.
  const drops=rowsOf(data.balls).map((one,n)=>{
    const {at=[one.x,one.y,one.z],size:radius,s,hang}=one,bough=numbered(one.branch??one.bough),own=boughs[bough],hook=[at[0],at[1]+hang,at[2]]
    // How far the hook goes along x, y, z for each of the five moves of its branch and the four of the trunk.
    const lines=axes.map(axis=>{
      if(!own)return [0,0,0,0,0,...carry(trunkAt(hook[1]),[hook[0]-foot[0],0,hook[2]-foot[2]],axis)]
      const {up,side,way,long}=own,c=own.on(s),off=hook.map((x,k)=>x-c[k]),k=axis.indexOf(1),turned=(about,slope)=>cross(about,off)[k]*slope,back=up.map(x=>-x)
      return [up[k]*f1(s)+turned(side,slope1(s)/long),up[k]*f2(s)+turned(side,slope2(s)/long),side[k]*f1(s)+turned(back,slope1(s)/long),side[k]*f2(s)+turned(back,slope2(s)/long),
        turned(way,f3(s)),...carry(own.foothold,hook.map((x,j)=>x-own.base[j]),axis)]
    })
    // A shell of 2 mm with its cap.
    const kilos=4*PI*radius*radius*.002*1200+.012,long=max(.04,hang)
    return {n,hook,lines,bough,s,radius,long,b:own?bough*moves:-1,drag:.5*rho*.47*PI*radius*radius/kilos,fade:sqrt(g/long)*mix(.08,.16,hash(n,77)),spin:hash(n,78)*2*PI}
  })
  const pend=num(drops.length*6),pend0=num(drops.length*6),hooks=num(drops.length*3),turns=num(drops.length*2),turns0=num(drops.length*2)
  const hookSpeed=(line,b)=>{
    let sum=line[5]*v[T]+line[6]*v[T+1]+line[7]*v[T+2]+line[8]*v[T+3]
    if(b>=0)sum+=line[0]*v[b]+line[1]*v[b+1]+line[2]*v[b+2]+line[3]*v[b+3]+line[4]*v[b+4]
    return sum
  }
  function swing(){
    for(const {n,lines,bough,b,long,drag,fade} of drops){
      const i=n*6,j=n*3,k=n*2,a=bough*3,held=b>=0
      const sx=hookSpeed(lines[0],b),sy=hookSpeed(lines[1],b),sz=hookSpeed(lines[2],b)
      const wx=(held?here[a]:0)-sx-pend[i+3],wy=(held?here[a+1]:0)-sy-pend[i+4],wz=(held?here[a+2]:0)-sz-pend[i+5],w=sqrt(wx*wx+wy*wy+wz*wz),d=h*drag*w/(1+.1*w)
      // Weight, the jerk of the hook, the push of the air. High up it meets the twigs, which press it back.
      const x=pend[i],y=pend[i+1],z=pend[i+2],high=max(0,(x*x+z*z)/(long*long)-.25),fall=g*h*(1+5*high),rub=1/(1+h*(fade+36*high))
      let vx=(pend[i+3]-sx+hooks[j]+wx*d)*rub,vy=(pend[i+4]-sy+hooks[j+1]+wy*d-fall)*rub,vz=(pend[i+5]-sz+hooks[j+2]+wz*d)*rub
      hooks[j]=sx;hooks[j+1]=sy;hooks[j+2]=sz
      // The thread stays as long as it is: only what goes round the hook is left.
      const along=(vx*x+vy*y+vz*z)/(long*long)
      vx-=x*along;vy-=y*along;vz-=z*along
      let nx=x+vx*h,ny=min(y+vy*h,-.25*long),nz=z+vz*h
      const back=long/sqrt(nx*nx+ny*ny+nz*nz)
      nx*=back;ny*=back;nz*=back
      pend[i]=nx;pend[i+1]=ny;pend[i+2]=nz
      pend[i+3]=(nx-x)/h;pend[i+4]=(ny-y)/h;pend[i+5]=(nz-z)/h
      // It turns slowly on its thread.
      turns[k+1]+=h*((wx*pend[i+5]-wz*pend[i+3])*1.5-2.4*turns[k]-.55*turns[k+1])
      turns[k]+=h*turns[k+1]
    }
  }

  // ---- What the others see: state changes with the time, form is the resting tree. Tables in fir.sway.glsl.
  const state=new Float32Array(wide*4*(count+4)),form=new Float32Array(forms*4*(count+1)),balls=new Float32Array(drops.length*8),shown=num(size+4),move=[0,0,0],turn=[0,0,0]
  for(const {n,base,way,up,long,on,own} of boughs){
    form.set([...base,long,...way,own(10),...up,0],n*forms*4)
    for(let i=0;i<8;i++)form.set(on(i/7),(n*forms+4+i)*4)
  }
  form.set([...foot,top],count*forms*4)
  const levels=Array.from({length:16},(_,i)=>trunkAt(i/15*top)),stemRow=count*wide*4
  // Place and turn of the trunk at a height. What leans stands a little lower.
  function lean([a,b,da,db],y){
    const x=shown[T]*a+shown[T+2]*b,z=shown[T+1]*a+shown[T+3]*b
    move[0]=x;move[1]=-.6*(x*x+z*z)/max(y,1);move[2]=z
    turn[0]=shown[T+1]*da+shown[T+3]*db;turn[2]=-(shown[T]*da+shown[T+2]*db)
  }
  function show(share){
    for(let i=0;i<size+4;i++)shown[i]=mix(q0[i],q[i],share)
    for(let n=0;n<count;n++){
      const p=n*wide*4,b=n*moves,i=n*3,{foothold,base}=boughs[n]
      lean(foothold,base[1])
      for(let k=0;k<3;k++){state[p+k]=move[k];state[p+4+k]=turn[k];state[p+12+k]=here[i+k]}
      state[p+3]=shown[b+4];state[p+7]=mix(snow0[n],snow[n],share)/facts[n*kinds+5]
      for(let k=0;k<4;k++)state[p+8+k]=shown[b+k]
    }
    levels.forEach((one,i)=>{
      lean(one,i/15*top)
      for(let k=0;k<3;k++){state[stemRow+i*4+k]=move[k];state[stemRow+(16+i)*4+k]=turn[k]}
    })
    state[stemRow+3]=share
    for(const {n,hook,bough,s,radius,long,spin} of drops){
      const p=place(bough,bough<0?hook[1]/top:s,hook,heard),i=n*6,o=n*8,x=mix(pend0[i],pend[i],share),y=mix(pend0[i+1],pend[i+1],share),z=mix(pend0[i+2],pend[i+2],share),l=hypot(x,y,z)||1
      balls[o]=p[0]+x/l*long;balls[o+1]=p[1]+y/l*long;balls[o+2]=p[2]+z/l*long;balls[o+3]=radius
      balls[o+4]=-x/l;balls[o+5]=-y/l;balls[o+6]=-z/l;balls[o+7]=spin+mix(turns0[n*2],turns[n*2],share)
    }
  }
  // The same as growth() in fir.sway.glsl for something without a twig.
  function place(branch,s,point,out=[0,0,0]){
    s=clamp(s)
    if(numbered(branch)<0){
      const k=s*15,i=min(14,floor(k)),t=k-i,p=stemRow+i*4,r=p+64,y=foot[1]+s*top
      turned(mix(state[r],state[r+4],t),0,mix(state[r+2],state[r+6],t),point[0]-foot[0],point[1]-y,point[2]-foot[2],out)
      out[0]+=foot[0]+mix(state[p],state[p+4],t);out[1]+=y+mix(state[p+1],state[p+5],t);out[2]+=foot[2]+mix(state[p+2],state[p+6],t)
      return out
    }
    const p=branch*wide*4,o=branch*forms*4,k=s*7,i=min(6,floor(k)),t=k-i,l=o+16+i*4,cx=mix(form[l],form[l+4],t),cy=mix(form[l+1],form[l+5],t),cz=mix(form[l+2],form[l+6],t)
    const bx=form[o],by=form[o+1],bz=form[o+2],long=form[o+3],wx=form[o+4],wy=form[o+5],wz=form[o+6],ux=form[o+8],uy=form[o+9],uz=form[o+10],sx=wy*uz-wz*uy,sy=wz*ux-wx*uz,sz=wx*uy-wy*ux
    const A=f1(s),B=f2(s),dA=slope1(s)/long,dB=slope2(s)/long,twist=state[p+3]*f3(s)
    const high=state[p+8]*A+state[p+9]*B,far=state[p+10]*A+state[p+11]*B,rise=state[p+8]*dA+state[p+9]*dB,yaw=state[p+10]*dA+state[p+11]*dB
    // A bent line reaches less far. What stands on it turns with it: about the branch, up, and sideways.
    const back=.65*(high*high+far*far)/(long*max(s,.05))
    turned(wx*twist+sx*rise-ux*yaw,wy*twist+sy*rise-uy*yaw,wz*twist+sz*rise-uz*yaw,point[0]-cx,point[1]-cy,point[2]-cz,out)
    turned(state[p+4],state[p+5],state[p+6],out[0]+cx-bx+ux*high+sx*far-wx*back,out[1]+cy-by+uy*high+sy*far-wy*back,out[2]+cz-bz+uz*high+sz*far-wz*back,out)
    out[0]+=bx+state[p];out[1]+=by+state[p+1];out[2]+=bz+state[p+2]
    return out
  }

  // ---- Time
  const still=[NaN,0,0]                      // time and weather of a reset, until the next step
  function reset(time,now){
    // A paused picture asks for the same moment again and again.
    if(known&&still[0]===time&&still[1]===now.wind&&still[2]===now.storm)return
    const until=floor(time/beatTime+1e-6)+1,fine=until-last/beatTime
    pace=stride;h=beatTime/parts*pace
    beat=fine-Math.ceil((lead-last)/beatTime/pace)*pace
    known=false;events.length=0;times.fill(-1)
    spare.push(...pushes.splice(0))
    for(const list of [q,v,jerk,turns,hooks,pend,swirl,here])list.fill(0)
    // How much snow lies there and how long it holds: other in every five minutes.
    const era=floor(time/300)
    for(const one of boughs){
      const {n}=one
      snow[n]=goal[n]=full(one,now)*mix(.8,1,hash(n,4000+era))
      rest[n]=mix(0,100,hash(n,5000+era));shed[n]=floor(hash(n,6000+era)*900)
    }
    for(const {n,long} of drops)pend[n*6+1]=-long
    weigh()
    // Start as the wind of that moment holds the tree, not from rest.
    listen(from,beat,now)
    to.set(from)
    for(let k=0;k<6;k++){
      push(0)
      for(let i=0;i<size+4;i++)q[i]=mix(q[i],force[i]/(i<size?stiff[i]:trunkStiff[i-size]),.6)
    }
    while(beat<fine)go(now)
    pace=1;h=beatTime/parts;weigh()
    while(beat<until)go(now)
    show(time/beatTime-until+1)
    still[0]=time;still[1]=now.wind;still[2]=now.storm
  }
  // The tree is worked out up to the beat behind the time and shown between two beats.
  function step(dt,time,now){
    const until=floor(time/beatTime+1e-6)+1
    if(!known||until<beat||until-beat>lead/beatTime)return reset(time,now)
    events.length=0;still[0]=NaN
    while(beat<until)go(now)
    show(time/beatTime-until+1)
  }
  // For tests: kinetic and elastic energy in joules, and the numbers themselves.
  function energy(){
    let sum=0
    for(let i=0;i<size;i++){
      sum+=mass[i]*v[i]*v[i]+stiff[i]*q[i]*q[i]
      for(let j=0;j<4;j++)sum+=2*pull[i*4+j]*v[i]*v[T+j]
    }
    for(let j=0;j<4;j++){sum+=trunkStiff[j]*q[T+j]**2;for(let k=0;k<4;k++)sum+=trunkMass[j*4+k]*v[T+j]*v[T+k]}
    return sum/2
  }
  const inside={q,v,snow,goal,rest,here,boughs,moves,trunk:T,pairs,energy,alone(value){quiet=value}}
  return {step,reset,place,state,form,pushes,done(list){spare.push(...list)},count,balls,events,inside}
}
const numbered=n=>n>=0&&n<65535?n:-1
const rowsOf=list=>list?.rows?list.rows.map(row=>Object.fromEntries(list.fields.map((name,k)=>[name,row[k]]))):list??[]

// The fir of the scene, one for all parts: world.tree, and on the video card the textures that fir.sway.glsl
// reads. Gives a layer that draws nothing to the screen; its order is before everything that hangs on the fir.
const across=128                             // side twigs in a row of their textures
export function living(world,data,order=29){
  const {gl,stage}=world,one=world.tree=tree(data),{count}=one,twigs=data.twigs??new Float32Array(0),many=twigs.length/12,tall=max(1,Math.ceil(many/across))
  const made=(name,width,height,values)=>{
    const {id}=stage.texture(name,null,{kind:'exact',width,height}),unit=gl.getParameter(gl.ACTIVE_TEXTURE),bind=(to=id)=>{gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,to)}
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,values)
    return {id,bind,fill(values){bind();gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.FLOAT,values)}}
  }
  // branch, place on it, length, rate; direction, area for a kilogram. Long and heavy twigs swing slowly.
  const facts=new Float32Array(across*tall*8)
  for(let n=0;n<many;n++){
    const [,,,branch,x,y,z,s,long,mass,area]=twigs.subarray(n*12,n*12+12),l=hypot(x,y,z)||1
    facts.set([numbered(branch),s,max(.04,long),2*PI*clamp(3.6*max(.04,long)**-.42*mix(.85,1.15,hash(n,31)),3,8),x/l,y/l,z/l,clamp(area/max(mass,.001),.3,1.6)],n*8)
  }
  const state=made('treeState',wide,count+4,one.state)
  made('treeForm',forms,count+1,one.form)
  made('twigForm',across*2,tall,facts)
  const zero=new Float32Array(across*tall*4),push=made('treePush',4,count,null),now=made('twigNow',across,tall,zero),before=made('twigBefore',across,tall,zero)
  // Without float targets the twigs stay where the branch holds them.
  const able=many>0&&gl.getExtension('EXT_color_buffer_float'),springs=able&&stage.program(screen,sway+spring),frame=able&&gl.createFramebuffer()
  let newer=now.id,older=before.id,anew=true
  const own={span:[0,many,beatTime,0]},blank={cut:[0,0,1,1],pixels:1,breeze:[0,0,0,0]}
  function play(){
    const list=one.pushes.splice(0)
    if(!able||!list.length)return one.done(list)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
    gl.viewport(0,0,across,tall)
    // After a jump in time the twigs start from rest, two seconds before.
    if(anew)for(const id of [newer,older]){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0);gl.clearBufferfv(gl.COLOR,0,[0,0,0,0])}
    anew=false
    for(const values of list){
      push.fill(values)
      now.bind(newer);before.bind(null)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,older,0)
      own.span[0]=values.beat%1048576
      stage.use(springs,blank,own)
      stage.cover()
      ;[newer,older]=[older,newer]
    }
    now.bind(newer);before.bind(older)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.enable(gl.BLEND)
    one.done(list)
  }
  return {order,
    step(time,dt){one.step(dt,time,world.now)},
    seek(time){one.reset(time,world.now);if(one.pushes.length)anew=true},
    draw(){play();state.fill(one.state)}}
}

// The vector r turned about the vector a by a unit quaternion, its length stays as it is. As spun() in fir.sway.glsl.
function turned(ax,ay,az,rx,ry,rz,out){
  const l=1/sqrt(1+(ax*ax+ay*ay+az*az)/4),x=ax/2*l,y=ay/2*l,z=az/2*l,u=2*(y*rz-z*ry),v=2*(z*rx-x*rz),w=2*(x*ry-y*rx)
  out[0]=rx+l*u+y*w-z*v;out[1]=ry+l*v+z*u-x*w;out[2]=rz+l*w+x*v-y*u
}
// A symmetric 4 x 4 turned round in its place.
function invert(m){
  for(let i=0;i<4;i++){
    const p=1/m[i*5]
    m[i*5]=1
    for(let k=0;k<4;k++)m[i*4+k]*=p
    for(let j=0;j<4;j++)if(j!==i){
      const f=m[j*4+i]
      m[j*4+i]=0
      for(let k=0;k<4;k++)m[j*4+k]-=f*m[i*4+k]
    }
  }
}
