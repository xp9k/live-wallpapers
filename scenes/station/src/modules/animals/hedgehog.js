import {painter,under,flesh,blob,closed,stroke,oval,lit,shaded,line} from './ink.js'
import {facing,skull,chain,clamp,mix,ease,hold,sometimes,chance} from './body.js'
import {life,welcome} from './life.js'
import {way,ways,shade,hedge} from './way.js'
import {catAt} from './cat.js'
import {shibaAt} from './shiba.js'
import {platform} from '../layout.js'

// The hedgehog that crosses the platform at dusk and by night, always in a hurry, always stopping to sniff.
const face='#d9bb90',quill='#6a5344',tips='#cdb48e',ink='#33221a',nose='#2a1a18'

// step: moment of the walk 0..1, going: 0 stands .. 1 walks, ball: 0 .. 1 rolled in, sniff: lifts the nose -1..1.
export function drawHedgehog(b,{turn=0,step=0,going=0,ball=0,sniff=0,yaw=0,blink=0},sun,width=.3){
  const {paint,within}=b,view=facing(turn),part=painter(b,sun,width,ink),near=Math.cos(turn*Math.PI/180)>=0?1:-1
  const bob=Math.abs(Math.sin(step*Math.PI*2))*.45*going-ball*1.3,wag=Math.sin(step*Math.PI*2)*.5*going
  under(b,-10*Math.abs(Math.cos(turn*Math.PI/180))-2,10*Math.abs(Math.cos(turn*Math.PI/180))+2,2.2)
  const leg=(f,side,phase,share)=>{
    const s=(step+phase)%1,swing=s<.5?mix(1,-1,s*2):Math.cos((s-.5)*Math.PI*2)*-1,up=s<.5?0:Math.sin((s-.5)*Math.PI*2)
    if(ball<.7)part(chain(view,[f,4,side*3.2,2.1],[f+swing*1.6*going,1.9+up*1.1*going,side*3.5,1.1],[f+.9+swing*2.2*going,1+up*1.3*going,side*3.6,1]),{colour:face,blend:1,share:share||shaded,seed:f})
  }
  leg(-5.5,-near,.5,'#380000');leg(5.5,-near,0,'#380000');leg(-5,near,0);leg(5.6,near,.5)
  const centre=view(8.6-ball*3.4,5.4+bob*.6-ball*1.2+sniff*.8,wag),{flat:q,limb,depth}=skull(centre,[turn+yaw,sniff*20-ball*50,0],1,3.4)
  const drawHead=()=>{
    for(const s of [-near,near])part(limb([-.4,2.5,s*2.5,1.5],[-.5,3,s*2.7,1.4]),{colour:face,seed:3,blend:.5})
    part(limb([-.6,0,0,3.7],[2.2,-.6,0,2.4],[2.2,-.6,0,2.4],[6,-1+sniff*.3,0,.95]),{colour:face,seed:4,blend:1.6})
    for(const s of [-near,near])if(depth(.55,.2,s*.8)>.3){
      const e=q(2.1,.75,s*2.15)
      if(blink<.5){paint(oval(e[0],e[1],.72),'#1d120e',line);paint(oval(e[0]-.2,e[1]-.24,.26),'#fffdf4','#ffa000')}
      else paint(stroke([e[0]-.8,e[1]-.1,e[0],e[1]+.3,e[0]+.8,e[1]-.1],.36,.4,.4),ink,line)
    }
    const n=q(7,-.75+sniff*.3,0);paint(oval(n[0],n[1],.88,.8),nose,line);paint(oval(n[0]-.25,n[1]-.28,.22),'#c9b6ae',lit)
    if(depth(1,-.3,near*.5)>0)paint(stroke([...q(5.6,-1.9,near*.4),...q(4.2,-2.3,near*1.2),...q(3,-2,near*1.9)],.24,.3,.1),ink,line)
  }
  const jacket=()=>{
    const limbs=[...chain(view,[-6.6+ball*3,7.2-ball*.6+bob,0,5.4+ball*1.2],[-.6+ball*.4,8.3-ball*.5+bob,wag*.4,6.5+ball*.8],[5-ball*2.6,7.4-ball*.6+bob,wag*.8,5.2+ball*1.7])],shape=flesh(limbs,3,.55),{x,y,nx,ny,n}=shape
    const mid=view(0,6.4+bob,0),back=view(-1,0,0)
    // The rim is made of quills: teeth that lean to the back, short at the belly.
    // Rolled up, all of them lie away from the seam where the belly closes.
    const seam=view(8,3,0)
    const rim=(more,wide)=>{
      const out=[]
      for(let i=0;i<n;i+=3){
        const j=(i+1)%n,k=Math.min(n-1,i+2),low=clamp((y[j]-mid[1])/5),whole=(1.9-low*1.3)*(.8+.45*chance(i,5)*(1+ball*.6))+more
        const sx=x[j]-seam[0],sy=y[j]-seam[1],off=Math.hypot(sx,sy)||1,close=mix(1,clamp((off-2)/6),ball),long=whole*close
        const dx=mix(nx[j]+back[0]*.7,nx[j]*.5+sx/off,ball),dy=mix(ny[j]+back[1]*.7-.1,ny[j]*.5+sy/off,ball),l=Math.hypot(dx,dy)||1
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
        const a=-78+row*39+(chance(i,row,3)-.5)*16,s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180),f=-9.4+i*2.15+(row%2)*1+(chance(i,row,4)-.5)*.9,r=6.6*Math.sqrt(Math.max(0,1-(f+.8)**2/132))
        const p=view(f,6.6+bob+c*r,s*r),e=view(f-2.1-ball*1.3,6.6+bob+c*(r+1),s*(r+1)),o=view(0,c,s)
        if(o[2]<-.1||c*r<-2.6||ball>.4&&Math.hypot(p[0]-seam[0],p[1]-seam[1])<5.4)continue
        paint(stroke([p[0],p[1],(p[0]+e[0])/2,(p[1]+e[1])/2-.12,e[0],e[1]],.62+ball*.2,.3,.05),i%3===row%3?'#54403a':tips)
      }
      // The pale fur of the belly between the quills, and the nose in it.
      if(ball>.4){
        const q=(f,u,s=0)=>view(f,u,s).slice(0,2)
        paint(blob([...q(13,9),...q(8.4,8.6),...q(5.2,6.4,1.5),...q(3.8,3,2),...q(4.8,-1.6,1.5),...q(13,-3)]),'#b7966c',shaded)
        // The head is tucked in: brow, closed eye, the nose down at the belly.
        const head=blob([...q(6.2,8.2,1),...q(8.8,6.6,1),...q(9.2,4.4,1),...q(8.7,2.2,1),...q(7.4,1.9,1),...q(6.2,3.8,1.4),...q(4.8,5.8,1.6)])
        paint(head,face,lit)
        paint(stroke([...q(8.8,2,1),...q(7.4,1.8,1),...q(6.2,3.7,1.4),...q(4.9,5.6,1.6)],.3,.5,.1),ink,line)
        paint(stroke([...q(7.9,6,1.2),...q(7.1,5.4,1.4),...q(6.3,5.8,1.5)],.42,.4,.3),ink,line)
        const n=q(8.5,1.9,1);paint(oval(n[0],n[1],1,.9),nose,line);paint(oval(n[0]-.3,n[1]-.3,.26),'#c9b6ae',lit)
        for(let i=0;i<7;i++){const u=9.4-i*1.7,f=4.8-Math.sin((i+.4)/7*Math.PI)*1.3;paint(stroke([...q(f-1.8,u,1),...q(f,u-.1,1.2),...q(f+1.6+chance(i,8),u-.4,1)],1.5,.8,.05),i%2?quill:'#7d6452','#8a0000')}
      }
    })
  }
  const headLast=Math.sin(turn*Math.PI/180)>-.35
  if(!headLast)drawHead()
  if(ball<.98&&headLast){jacket();if(ball<.92)drawHead()}else jacket()
  // The brow of quills falls over the head.
  if(headLast)for(let i=0;i<5;i++){
    const a=(-50+i*25)*Math.PI/180,p=view(7.4-ball*2.6,6+bob+Math.cos(a)*4-ball,Math.sin(a)*4.4),e=view(9.6-ball*2.4,6.4+bob+Math.cos(a)*5.4-ball,Math.sin(a)*5.6)
    if(ball<.9)paint(stroke([p[0]-(e[0]-p[0])*.7,p[1]-(e[1]-p[1])*.7,p[0],p[1],e[0],e[1]],1.5,.7,.05),i%2?quill:'#7d6452','#c00000')
  }
}

const path=[[1224,546],[1194,572],[1030,544],[828,508],[652,482],[630,433]]
export function hedgehog(){
  const size=1.35,there=way(path,platform.top,size),home=way(path.slice().reverse(),platform.top,size)
  const plan=(add,dice,hour,m,settings)=>{
    const some=(a,b)=>a+(b-a)*dice(),out=(hour>18.35||hour<5.2)&&welcome(settings,'hedgehog',m.time)
    if(!out){add('',0,9,'away');return}
    add('',0,m.been?some(20,70):some(0,9),'away')
    const road=dice()<.45?home:there,whole=road.length,steps=[]
    let s=0,time=m.now
    // It comes only when the cat and the dog are not in its way.
    const step=(stay,act,data)=>{
      steps.push([stay,act,data])
      for(let t=0;t<stay;t+=.5){
        const {x,y,scale}=road.at(mix(data.from,data.to,t/stay))
        for(const who of [catAt,shibaAt]){const q=who(time+t,m.clock,settings);if(q&&Math.hypot((x-q[0])/(44*scale),(y-q[1])/(13*scale))<1)return false}
      }
      time+=stay
      return true
    }
    while(s<whole){
      const go=Math.min(whole-s,some(74,310))
      if(!step(go/some(41,59),'walk',{road,from:s,to:s+go}))return
      s+=go
      const stay={road,from:s,to:s}
      if(s<whole&&!(dice()<.16?step(some(4,7),'ball',stay):step(some(1,3.4),'sniff',stay)))return
    }
    m.been=true
    for(const [stay,act,data] of steps)add('',0,stay,act,data)
  }
  const at=life(211,plan,{span:400}),look={turn:0,step:0,going:0,ball:0,sniff:0,yaw:0,blink:0},place={look,x:0,y:0,level:platform.top,scale:1,grass:0,rate:12}
  return {name:'hedgehog',from:1,box:[-20,-19,20,5],size:2.7,
    at(time,values,settings,clock){
      const {step,time:t}=at(time,clock,settings),{act,length,data}=step
      if(act==='away')return null
      const s=mix(data.from,data.to,clamp(t/length)),{x,y,scale,turn}=data.road.at(s)
      look.turn=turn;place.x=x;place.y=y;place.scale=scale
      place.now=shade(place,values)
      place.grass=2.2;place.deep=hedge(x,y)
      place.rate=act==='walk'?24:12
      look.going=act==='walk'?ease(t/.25)*ease((length-t)/.25):0
      look.step=s/14.8%1
      look.sniff=act==='sniff'?.55*Math.sin(t*2.2)*hold(t,0,.4,length-.5,length)+(Math.floor(time*12)%2?.16:0):-.25+.12*Math.sin(time*7)
      look.yaw=act==='sniff'?Math.sin(t*1.7)*26*hold(t,0,.4,length-.5,length):Math.sin(time*2.3)*6
      look.ball=act==='ball'?hold(t,0,.28,length-1.4,length-.2):0
      // It rolls up with the belly to us.
      look.turn+=ways(look.turn,Math.abs(ways(0,turn))<90?22.5:157.5)*look.ball
      look.blink=sometimes(time,3.1,.24,215,.8)>=0?1:0
      return place
    },
    draw(b,{look},sun){drawHedgehog(b,look,sun)}}
}
