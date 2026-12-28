import {painter,under,flesh,blob,closed,stroke,oval,lit,shaded,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes,chance,choose} from './body.js'
import {life,glance,welcome} from './life.js'
import {way,ways,toward,covered,lasting,shade,hedge} from './way.js'
import {catAt} from './cat.js'
import {shibaAt} from './shiba.js'
import {platform} from '../layout.js'

// The hedgehog that crosses the platform at dusk and by night, always in a hurry, always stopping to sniff.
const face='#d9bb90',quill='#6a5344',tips='#cdb48e',ink='#33221a',nose='#2a1a18'

const rad=Math.PI/180
// Where a paw stands under the body when nobody moves it: hind and fore of the side N, then of F.
const paws=[[-5,1],[5.6,1],[-5.5,-1],[5.5,-1]],stood=paws.map(()=>[0,0,0])
// feet: how far each paw is from there, [forward, up, side]. bob: height of the back in the walk, wag: its swing to the side.
// ball: 0 .. 1 rolled in, sniff: lifts the nose -1..1, root: nose at the ground, rear: up on the hind legs, roll: degrees
// to the side, bristle: quills on end, scratch: a hind paw at the flank, beat: its stroke -1..1, twitch: of the nose.
export function drawHedgehog(b,{turn=0,feet=stood,bob:high=0,wag=0,ball=0,sniff=0,yaw=0,blink=0,root=0,rear=0,roll=0,bristle=0,scratch=0,beat=0,twitch=0},sun,width=.3){
  const {paint,within}=b,ground=facing(turn),part=painter(b,sun,width,ink),toUs=Math.sin(turn*rad),near=Math.cos(turn*rad)>=0?1:-1
  // The body leans about its middle line and rises about the hind paws; what stands on the ground does not.
  const lean=roll*rad,rise=rear*30*rad,cl=Math.cos(lean),sl=Math.sin(lean),cr=Math.cos(rise),sr=Math.sin(rise)
  const body=(f,u,s)=>{const x=(u-3)*cl-s*sl+3,z=(u-3)*sl+s*cl;return [-5+(f+5)*cr-(x-2.4)*sr,2.4+(f+5)*sr+(x-2.4)*cr,z]},view=(f,u,s)=>ground(...body(f,u,s))
  const bob=high-ball*1.3,wide=Math.abs(Math.cos(turn*rad)),middle=ground(-3.4*rear,0,0)[0]
  under(b,middle-(10-rear*2)*wide-2,middle+(10-rear*2)*wide+2,2.2)
  const leg=(f,side,i)=>{
    const [df,du,ds]=feet[i],hang=f>0?ease(rear*2.4):0,share=side===near?shaded:'#380000',hip=body(f,4,side*3.2)
    const knee=[f+df*.7,1.9+du*.85,side*3.5+ds*.6],foot=[f+.9+df,1+du,side*3.6+ds],a=body(f+1.4,2.2,side*3.3),c=body(f+2.6,1.4,side*3.1)
    part(chain(ground,[...hip,2.1],[...knee.map((v,k)=>mix(v,a[k],hang)),1.1],[...foot.map((v,k)=>mix(v,c[k],hang)),1]),{colour:face,blend:1,share,seed:f})
  }
  // The farther ones first. The hind leg that scratches comes later, before the quills.
  const lifted=near>0?0:2
  if(ball<.7)for(const i of [0,1,2,3].sort((i,j)=>ground(paws[i][0],0,paws[i][1]*3.5)[2]-ground(paws[j][0],0,paws[j][1]*3.5)[2]))if(i!==lifted||!scratch)leg(paws[i][0],paws[i][1],i)
  const arm=()=>{
    if(!scratch)return
    const at=(from,to)=>from.map((v,i)=>mix(v,to[i],scratch)),hip=body(-5,4-scratch*.8,near*mix(3.2,5,scratch)),root=view(-4.9,5.2,near*6),r=mix(3.5,2.9,scratch)
    const knee=at([-5,1.9,near*3.5],body(-2.3+beat*.2,2.7+beat*.15,near*7.4)),foot=at([-4.1,1,near*3.6],body(.5+beat*.6,6.2+beat*1,near*7.3))
    // Only what comes out from under the quills.
    within(oval(root[0],root[1],r,r,0,closed([-99,-99,-99,99,99,99,99,-99])),()=>{
      part(chain(ground,[...hip,2.1-scratch*.3],[...knee,1.1],[...foot,1-scratch*.12]),{colour:face,blend:1,share:shaded,seed:-5})
      const p=ground(...foot),k=ground(...knee),l=Math.hypot(p[0]-k[0],p[1]-k[1])||1,x=(p[0]-k[0])/l,y=(p[1]-k[1])/l
      if(scratch>.5)for(const o of [-.5,0,.5])paint(stroke([p[0]+x*.5-y*o,p[1]+y*.5+x*o,p[0]+x*1.5-y*o*1.5,p[1]+y*1.5+x*o*1.5],.3,.8,.1),ink,line)
    })
    for(let i=0;i<7;i++){
      const a=(-20+i*26)*rad,e=r*(.95+.3*chance(i,9))*ease(scratch*2),f=Math.cos(a),x=root[0]+f*.5,y=root[1]+Math.sin(a)*.5
      paint(stroke([x,y,root[0]+f*e*.7,root[1]+Math.sin(a)*e*.7,root[0]+f*e+ground(-.5,0,0)[0],root[1]+Math.sin(a)*e+.3],1.5,.8,.05),i%2?quill:'#745a4a','#7a0000')
    }
  }
  const down=root*1.7,centre=view(8.6-ball*3.4+root*.7,5.4+bob*.6-ball*1.2+sniff*.8-down,wag),{flat:q,limb,depth}=skull(centre,[turn+yaw,sniff*20-ball*50-root*17+rear*22,roll],mix(1,.62,ease((ball-.4)/.5)),3.4)
  const drawHead=()=>{
    for(const s of [-near,near])part(limb([-.4,2.5,s*2.5,1.5],[-.5,3,s*2.7,1.4]),{colour:face,seed:3,blend:.5})
    const tip=-1+sniff*.3+twitch*.2
    part(limb([-.6,0,0,3.7],[2.2,-.6,0,2.4],[2.2,-.6,0,2.4],[6,tip,0,.95]),{colour:face,seed:4,blend:1.6})
    for(const s of [-near,near])if(depth(.55,.2,s*.8)>.3){
      const e=q(2.1,.75,s*2.15)
      if(blink<.5){paint(oval(e[0],e[1],.72),'#1d120e',line);paint(oval(e[0]-.2,e[1]-.24,.26),'#fffdf4','#ffa000')}
      else paint(stroke([e[0]-.8,e[1]-.1,e[0],e[1]+.3,e[0]+.8,e[1]-.1],.36,.4,.4),ink,line)
    }
    const n=q(7,tip+.25,0);paint(oval(n[0],n[1],.88,.8),nose,line);paint(oval(n[0]-.25,n[1]-.28,.22),'#c9b6ae',lit)
    if(depth(1,-.3,near*.5)>0)paint(stroke([...q(5.6,-1.9,near*.4),...q(4.2,-2.3,near*1.2),...q(3,-2,near*1.9)],.24,.3,.1),ink,line)
  }
  const jacket=()=>{
    const limbs=[...chain(view,[-6.6+ball*3,7.2-ball*.6+bob,0,5.4+ball*1.2],[-.6+ball*.4,8.3-ball*.5+bob,wag*.4,6.5+ball*.8],[5-ball*2.6,7.4-ball*.6+bob,wag*.8,5.2+ball*1.7])],shape=flesh(limbs,3,.55),{x,y,nx,ny,n}=shape
    const mid=view(0,6.4+bob,0),back=ground(-1,0,0)
    // The rim is made of quills: teeth that lean to the back, short at the belly.
    // Rolled up, all of them lie away from the seam where the belly closes.
    const seam=view(8,3,0)
    const rim=(more,wide)=>{
      const out=[]
      for(let i=0;i<n;i+=3){
        const j=(i+1)%n,k=Math.min(n-1,i+2),low=clamp((y[j]-mid[1])/5),whole=(1.9-low*1.3)*(.8+.45*chance(i,5)*(1+ball*.6))*(1+bristle*.45)+more,flat=.7*(1-bristle*.75)
        const sx=x[j]-seam[0],sy=y[j]-seam[1],off=Math.hypot(sx,sy)||1,close=mix(1,clamp((off-2)/6),ball),long=whole*close
        const dx=mix(nx[j]+back[0]*flat,nx[j]*.5+sx/off,ball),dy=mix(ny[j]+back[1]*flat-.1,ny[j]*.5+sy/off,ball),l=Math.hypot(dx,dy)||1
        out.push(x[i]+nx[i]*wide,y[i]+ny[i]*wide,x[j]+dx/l*long,y[j]+dy/l*long)
        if(k!==i)out.push(x[k]+nx[k]*wide,y[k]+ny[k]*wide)
      }
      return closed(out)
    }
    paint(rim(.55,width),ink,line)
    const path=rim(0,0)
    paint(path,quill,shaded)
    within(path,()=>{
      const m=sun.m*.9,r=6.5,light=new Path2D()
      for(let i=0;i<limbs.length;i+=3)oval(limbs[i]+sun.x*m*r,limbs[i+1]+sun.y*m*r,limbs[i+2]*1.12,limbs[i+2]*1.12,0,light)
      b.m.fillStyle=lit;b.m.fill(light)
      // Single quills with pale tips, in rows over the back.
      for(let row=0;row<5;row++)for(let i=0;i<9;i++){
        const a=-78+row*39+(chance(i,row,3)-.5)*16,s=Math.sin(a*rad),c=Math.cos(a*rad),f=-9.4+i*2.15+(row%2)*1+(chance(i,row,4)-.5)*.9,r=6.6*Math.sqrt(Math.max(0,1-(f+.8)**2/132))
        const p=view(f,6.6+bob+c*r,s*r),e=view(f-2.1*(1-bristle*.7)-ball*1.3,6.6+bob+c*(r+1+bristle*1.3),s*(r+1+bristle*1.3)),o=ground(-sr*c,cr*(c*cl-s*sl),c*sl+s*cl)
        if(o[2]<-.1||c*r<-2.6||ball>.4&&Math.hypot(p[0]-seam[0],p[1]-seam[1])<5.4)continue
        paint(stroke([p[0],p[1],(p[0]+e[0])/2,(p[1]+e[1])/2-.12,e[0],e[1]],.62+ball*.2,.3,.05),i%3===row%3?'#54403a':tips)
      }
      // The pale fur of the belly between the quills, and the nose in it.
      if(ball>.4&&toUs>-.05){
        const q=(f,u,s=0)=>view(f,u,s).slice(0,2)
        paint(blob([...q(13,9),...q(8.4,8.6),...q(5.2,6.4,1.5),...q(3.8,3,2),...q(4.8,-1.6,1.5),...q(13,-3)]),'#b7966c',shaded)
        // The head is tucked in: brow, closed eye, the nose down at the belly.
        const head=blob([...q(6.2,8.2,1),...q(8.8,6.6,1),...q(9.2,4.4,1),...q(8.7,2.2,1),...q(7.4,1.9,1),...q(6.2,3.8,1.4),...q(4.8,5.8,1.6)])
        paint(head,face,lit)
        paint(stroke([...q(8.8,2,1),...q(7.4,1.8,1),...q(6.2,3.7,1.4),...q(4.9,5.6,1.6)],.3,.5,.1),ink,line)
        if(ball>.86){
          paint(stroke([...q(7.9,6,1.2),...q(7.1,5.4,1.4),...q(6.3,5.8,1.5)],.42,.4,.3),ink,line)
          const n=q(8.5,1.9,1);paint(oval(n[0],n[1],1,.9),nose,line);paint(oval(n[0]-.3,n[1]-.3,.26),'#c9b6ae',lit)
        }
        for(let i=0;i<7;i++){const u=9.4-i*1.7,f=4.8-Math.sin((i+.4)/7*Math.PI)*1.3;paint(stroke([...q(f-1.8,u,1),...q(f,u-.1,1.2),...q(f+1.6+chance(i,8),u-.4,1)],1.5,.8,.05),i%2?quill:'#7d6452','#8a0000')}
      }
    })
  }
  // Where the head comes out before the quills, or goes into the ball, it does so piece by piece: from the nose, to the middle.
  const headLast=toUs>-.36,show=clamp((toUs+.37)/.37),tuck=1-clamp((ball-.42)/.46)
  const drawFace=out=>{
    const wipe=(x,y,r,k,work)=>k<1?k>.01&&within(oval(x,y,r*k),work):work(),n=q(6,-.75,0)
    wipe(centre[0],centre[1],10,tuck,()=>wipe(n[0],n[1],12,out,drawHead))
  }
  if(show<1)drawFace(1)
  jacket();arm();if(headLast)drawFace(show)
  // The brow of quills falls over the head.
  if(headLast)for(let i=0;i<5;i++){
    const a=(-50+i*25)*rad,p=view(7.4-ball*2.6,6+bob+Math.cos(a)*4-ball-down*.5,Math.sin(a)*4.4),e=view(9.6-ball*2.4-bristle*.5,6.4+bob+Math.cos(a)*(5.4+bristle*.8)-ball-down*.6,Math.sin(a)*(5.6+bristle*.6))
    const x=(e[0]-p[0])*show,y=(e[1]-p[1])*show
    if(ball<.9&&show>.05)paint(stroke([p[0]-x*.7,p[1]-y*.7,p[0],p[1],p[0]+x,p[1]+y],1.5*show,.7,.05),i%2?quill:'#7d6452','#c00000')
  }
}

// Its ways: out of the hedge at the right, over the platform and into the tall grass beside the shelter, or round
// before the hedge and back into it. They are drawn by lot once, along the axes; one with a narrow bend is left out.
const hedgeRow=[[1224,546],[1196,546],[1250,548]],tall=[[630,432],[620,431],[638,433]]
const lanes=[[[1130,1190],[584,604]],[[990,1060],[546,604]],[[860,930],[512,556]],[[740,790],[500,520]]],size=1.35
// The edge of the platform, and how near to it and to the posts of the shelter it may come.
const floor=(x,y)=>y<492+(x-586)*.352-13&&(x>1138||y>(x>855?506:x>805?497:x>664?476:0))
let pool=null
function routes(){
  if(pool)return pool
  pool=[]
  let loops=0
  for(let n=0;n<600&&pool.length<16;n++){
    let k=0
    const roll=()=>chance(n,++k,223),one=list=>list[Math.floor(roll()*list.length)],spot=([[a,b],[c,d]])=>[mix(a,b,roll()),mix(c,d,roll())],round=loops*5<pool.length*2
    const stops=[one(hedgeRow)]
    // Round: away from the hedge farther from us, back nearer to us. Over: with none, one or two bends on the way to the grass.
    if(round){const x=mix(880,1050,roll());stops.push([x,mix(526,547,roll())],[x+mix(25,100,roll()),mix(575,600,roll())],one(hedgeRow))}
    else{const bends=Math.floor(roll()*3);stops.push(...lanes.filter((v,i)=>bends===2?i%2===n%2:bends&&i===n%4).map(spot),[mix(646,668,roll()),mix(476,482,roll())],one(tall))}
    const road=way(stops,platform.top,size)
    let good=true,last=road.at(0)
    for(let s=1;s<road.length&&good;s++){const at=road.at(s);good=Math.abs(at.turn-last.turn)<(round?4.5:3.6)&&(s<45||road.length-s<45||floor(at.x,at.y));last=at}
    if(good){pool.push(road);loops+=round}
  }
  return pool
}
// Walking: every paw stands still on the ground while the body goes over it, and the last steps end under the body.
const duty=.54,order=[0,.25,.5,.75],low=toward(90)[1]
// marks: the footprints of this walk, kept because they are asked for in every picture.
function tread(feet,spot,t,length,speed,stride,lift,marks){
  const all=lasting(length,speed),rounds=Math.max(1,Math.round(length/stride)),period=all/(rounds-.25+1-duty),here=spot(covered(t,length,speed)),phase=t/period,mark=s=>({s,...spot(s)})
  paws.forEach(([f0,side],n)=>{
    const i=clamp(Math.floor(phase-order[n]),0,rounds-1),print=k=>marks[k*4+n+4]??=mark(k<0?0:k>=rounds-1?length:covered((k+order[n]+1-duty/2)*period,length,speed))
    const u=clamp((phase-order[n]-i)/(1-duty)),from=print(i-1),to=print(i),k=ease(u),heading=from.turn+ways(from.turn,to.turn)*k,c=Math.cos(heading*rad),s=Math.sin(heading*rad)
    const x=(mix(from.x,to.x,k)-here.x)/here.scale,z=(mix(from.y,to.y,k)-here.y)/(here.scale*low)
    put(feet[n],f0+.9+z*s-x*c,side*3.6+x*s+z*c,ways(here.turn,heading),n,Math.sin(u*Math.PI)*lift*clamp((to.s-from.s)/(stride*.5)))
  })
  return phase
}
// A paw at a point of the body, turned about its middle.
function put(out,f,side,turned,n,up){
  const c=Math.cos(turned*rad),s=Math.sin(turned*rad)
  out[0]=f*c-side*s-paws[n][0]-.9;out[1]=up;out[2]=side*c+f*s-paws[n][1]*3.6
}
// A turn on the spot in small steps, one paw after the other.
const turning=sweep=>.35+Math.abs(sweep)/150
function pivot(feet,sweep,s){
  const rounds=Math.max(1,Math.round(Math.abs(sweep)/38)),done=mix(s,ease(s),.6)*sweep,r=Math.min(s*rounds,rounds-1e-6)
  paws.forEach(([f0,side],n)=>{const k=clamp((r%1-order[n]*.88)/.34);put(feet[n],f0+.9,side*3.6,sweep*(Math.floor(r)+ease(k))/rounds-done,n,Math.sin(k*Math.PI)*1.1)})
  return done
}
// What it does where it stops: how often, and for how many seconds. Mostly it is the nose, the rest is rare.
const habits=[[.25,'sniff'],[.24,'root'],[.15,'listen'],[.1,'look'],[.08,'rear'],[.07,'scratch'],[.04,'sneeze'],[.04,'shake'],[.04,'flinch'],[.05,'ball']]
// Some of it can only be drawn from the side: the least share of its length that must be seen.
const aside={scratch:.85,ball:.85,rear:.68}
const stays={sniff:[1.2,3.8],listen:[1.8,4],look:[.8,2.2],rear:[2.6,4.6],scratch:[1.7,3.4],shake:[1.3,1.5],flinch:[2.2,4],ball:[4,7.5]}
// What likes to follow: [act, how often].
const next={scratch:['shake',.4],flinch:['listen',.65],ball:['listen',.5],sneeze:['shake',.25]}
export function hedgehog(){
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),out=(hour>18.35||hour<5.2)&&welcome(settings,'hedgehog',m.time)
    if(!out){add('',0,9,'away');return}
    add('',0,m.been?some(20,75):some(0,9),'away')
    // It goes only when the cat and the dog are not in its way.
    const trip=()=>{
      const all=routes(),road=all[Math.floor(dice()*all.length)],whole=road.length,steps=[],past=[...m.past||[]],mood=some(28,40)
      let back=dice()<.5,s=back?whole:0,time=m.now,home=dice()<.28?1+Math.floor(dice()*2):0
      const step=(stay,act,data)=>{
        data={road,from:s,to:s,back,turn:0,...data};steps.push([stay,act,data])
        for(let t=0;t<stay+1.2;t+=.3){
          const {x,y,scale}=road.at(gone(data,t))
          for(const who of [catAt,shibaAt]){const q=who(time+t,m.clock,settings);if(q&&Math.hypot((x-q[0])/(44*scale),(y-q[1])/(13*scale))<1)return false}
        }
        time+=stay;return true
      }
      const heading=d=>road.at(d).turn+(back?180:0)
      const go=(far,speed,stride,act)=>{const to=back?s-far:s+far,good=step(lasting(far,speed),act,{to,speed,stride});s=to;return good}
      const act=what=>{
        past.unshift(what);past.length=Math.min(past.length,3)
        const data={side:dice()<.5?1:-1,tempo:some(.8,1.25),much:some(.75,1.1)}
        if(what==='root')return go(Math.min(some(12,34),(back?s:whole-s)-50),some(9,14),some(5.4,6.6),what)
        if(what==='sneeze'){const times=1+Math.floor(dice()*2.6);return step(.35+times*.95,what,{...data,times})}
        return step(some(...stays[what]),what,data)
      }
      while(true){
        const left=back?s:whole-s
        let far=dice()<.3?some(110,260):some(42,120)
        if(steps.length<2)far=Math.max(far,62)
        // Straight from behind it is only a ball of quills, and far away too small: it goes on until more of it can be seen.
        for(let to=back?s-far:s+far;far<left&&(Math.sin(heading(to)*rad)<-.55||road.at(to).y<466);to+=back?-8:8)far+=8
        if(left-far<62)far=left
        const pace=clamp(mood*some(.8,1.25),24,42)
        // Quick legs take longer steps: the eye must be able to follow them.
        if(!go(far,pace,Math.max(8.4,pace*.26)*some(.96,1.06),'walk'))return null
        if(far===left)break
        const across=Math.abs(Math.cos(heading(s)*rad)),list=habits.filter(([,what])=>across>(aside[what]||0))
        if(dice()<.88){
          if(!act(choose(dice,list,past)))return null
          const after=next[past[0]]
          if(after?dice()<after[1]:dice()<.22)if(!act(after&&!past.slice(1).includes(after[0])?after[0]:choose(dice,list,past)))return null
        }
        // Now and then it changes its mind and goes home the way it came.
        if(home&&!--home&&(back?whole-s:s)>90){
          const sweep=dice()<.5?180:-180
          if(!step(turning(sweep),'turn',{sweep}))return null
          back=!back
        }
      }
      m.past=past
      return steps
    }
    // Another way when somebody is on the first one.
    const steps=trip()||trip()
    if(!steps)return
    m.been=true
    for(const [stay,act,data] of steps)add('',0,stay,act,data)
  }
  const at=life(211,plan,{span:400}),look={turn:0,feet:paws.map(()=>[0,0,0]),bob:0,wag:0,ball:0,sniff:0,yaw:0,blink:0,root:0,rear:0,roll:0,bristle:0,scratch:0,beat:0,twitch:0},place={look,x:0,y:0,level:platform.top,scale:1,grass:0,rate:12}
  return {name:'hedgehog',from:1,box:[-20,-21,20,5],size:2.7,
    at(time,values,settings,clock){
      const {step,time:t}=at(time,clock,settings),{act,length,data}=step
      if(act==='away')return null
      const {road,from,back,side,tempo,much}=data,around=back?180:0,spot=d=>{const o=road.at(back?from-d:from+d);return {...o,turn:o.turn+around}},far=Math.abs(data.to-from),s=gone(data,t),{x,y,scale,turn}=road.at(s)
      place.act=act;place.x=x;place.y=y;place.scale=scale
      place.now=shade(place,values)
      place.grass=2.2;place.deep=hedge(x,y)
      place.rate=act==='sniff'||act==='listen'||act==='look'?12:24
      look.turn=turn+around
      const moves=act==='walk'||act==='root',on=hold(t,0,.4,length-.45,length),all=length
      for(const f of look.feet)f[0]=f[1]=f[2]=0
      look.ball=look.root=look.rear=look.roll=look.bristle=look.scratch=look.beat=look.bob=look.wag=0
      look.yaw=0;look.sniff=-.25;look.twitch=(Math.sin(time*17)+Math.sin(time*11.3))*.35
      look.blink=sometimes(time,3.1,.24,215,.8)>=0?1:0
      if(moves){
        const going=ease(t/.3)*ease((all-t)/.3),phase=tread(look.feet,spot,t,far,data.speed,data.stride,act==='root'?.8:1.2,data.marks??=[])*Math.PI*2
        look.bob=(.5-.5*Math.cos(phase*2))*.45*going*(act==='root'?.6:1);look.wag=Math.sin(phase)*.5*going
        look.sniff+=.12*Math.sin(time*7)*going;look.yaw=(Math.sin(time*2.3)*6+glance(time,2.9,217,0,.5)*13)*going
        // Small pushes of the snout into the grass, from side to side.
        if(act==='root'){look.root=on;look.yaw=on*(15*Math.sin(t*(2+data.stride%1))+6*Math.sin(t*5.1));look.sniff+=on*.16*Math.sin(t*7.4)}
      }
      if(act==='turn'){const by=pivot(look.feet,data.sweep,clamp(t/all));look.turn+=by;look.yaw=Math.sign(data.sweep)*24*hold(t,0,.3,all-.5,all);look.wag=Math.sin(t*15)*.3*on}
      if(act==='sniff'){look.sniff+=on*(.3+.5*Math.sin(t*2.2*tempo))*much;look.yaw=on*side*Math.sin(t*1.7*tempo)*28*much;look.twitch*=1+on*1.4}
      if(act==='look')look.yaw=on*side*24*much,look.sniff+=on*.3
      if(act==='listen'){
        // Quite still, the nose up and one fore paw in the air; then to the other side.
        const half=all*.5
        look.sniff+=on*1.05*much;look.yaw=side*much*(26*hold(t,.15,.5,half-.2,half+.1)-21*hold(t,half-.1,half+.3,all-.7,all-.2));look.blink=0;look.bristle=on*.2
        const paw=look.feet[side>0?1:3],k=hold(t,.2,.6,all-.6,all-.15);paw[0]=k*.7;paw[1]=k*2
      }
      if(act==='rear'){
        const k=hold(t,0,.75,all-.8,all)
        look.rear=k*much;look.sniff+=k*(.55+.3*Math.sin(t*3.1*tempo));look.yaw=k*side*24*Math.sin(t*1.5*tempo);look.twitch*=1+k*1.4
      }
      if(act==='scratch'){
        // Quick strokes of the hind paw at the flank, with a rest between; the body leans away from it.
        const k=hold(t,0,.35,all-.45,all),work=k*(.35+.65*hold((t*tempo)%1.5,0,.12,1.05,1.3)),near=Math.cos(look.turn*rad)>=0?1:-1
        look.scratch=k;look.beat=Math.sin(t*23)*work;look.roll=-near*(7*k+look.beat*1.3);look.yaw=near*20*k;look.sniff+=.25*k+look.beat*.05;look.blink=k>.4?1:look.blink
      }
      if(act==='shake'){
        const k=hold(t,.05,.3,all-.65,all-.15)
        look.roll=Math.sin(t*21)*12*k*much;look.bristle=hold(t,0,.25,all-.4,all);look.yaw=-Math.sin(t*21-.9)*9*k;look.wag=Math.sin(t*21-.5)*.5*k;look.blink=k>.3?1:look.blink
      }
      if(act==='sneeze'){
        // The nose goes up, up, and down at once.
        for(let i=0;i<data.times;i++){
          const u=t-.1-i*.95,up=hold(u,0,.42,.44,.6),jolt=hold(u,.46,.6,.64,.95)
          look.sniff+=up*.85-jolt*1.15;look.bob-=jolt*.5;look.bristle+=jolt*.45;if(u>.36&&u<.8)look.blink=1
        }
        look.twitch*=1.8
      }
      if(act==='flinch'){
        // Half curled up: brow down, quills on end. Then the nose looks out again.
        const k=hold(t,0,.17,all-1.2,all-.15)
        look.ball=k*.36;look.bristle=k;look.sniff+=.35*hold(t,all-1.1,all-.6,all-.5,all);look.blink=k>.5?1:0
      }
      if(act==='ball'){look.ball=hold(t,0,.5,all-1.5,all-.2);look.bristle=look.ball*.3;if(look.ball>.35)look.blink=1}
      return place
    },
    draw(b,{look},sun){drawHedgehog(b,look,sun)}}
}
// How far along its way it is after t seconds of a step.
function gone({from,to,speed},t){return from===to?from:from+Math.sign(to-from)*covered(t,Math.abs(to-from),speed)}
