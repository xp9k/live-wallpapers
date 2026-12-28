import {ball,eye,hull,joint} from './round.js'
import {sample} from './brush.js'

// The tree sparrow of the villages: chestnut cap, white cheek with a black spot, black bib. One round
// model in centimetres, the feet at 0,0, drawn for the 16 axes: nine views, the other seven are mirrored.
const torso={middle:[.1,.1],front:3.9,back:4.65,high:2.75,wide:2.62,slim:[.13,.3],thin:[.16,.55]}
const cloak={middle:[-.5,.15],front:4.1,back:6.4,high:2.9,wide:2.76,slim:[.12,.25],thin:[.3,.5],sag:1.35}
const skull={front:2.06,back:2.15,high:2.08,wide:2.14}
const sides=[-1,1]

// open: for the right and the left wing [how far it is spread, degrees up, degrees to the back, degrees that it
// rolls: its upper side looks outwards], else it is folded.
// leg: where the right foot is, when it does not stand. dust: which grains fly about.
function model(turn,{x=-.3,y=4.5,pitch=24,hx=1.9,hy=3.5,ha=0,yaw=0,tail=-14,puff=1,step=[-.15,.55],air=0,lift=0,blink=0,open=[],leg=null,dust=0}={}){
  const e=eye(turn),{see}=e,body=joint([x,y,0],pitch),neck=joint([x+hx,y+hy,0],ha,yaw,puff)
  const trunk=ball(torso,body,e),coat=ball(cloak,body,e),head=ball(skull,neck,e)
  // How far the face looks at the viewer: there the eyes and the spots on the cheeks sit closer to the beak.
  const ahead=neck.turn([1,0,0]),facing=ahead[0]*e.near[0]+ahead[1]*e.near[1]+ahead[2]*e.near[2],full=Math.max(0,facing)
  const both=(shape,text,over=.6)=>sides.flatMap(side=>shape.patch(text,side,over))
  // The wing is given from its hinge, "lift" turns it there.
  const c=Math.cos(lift*Math.PI/180),s=Math.sin(lift*Math.PI/180)
  const wing=text=>text.split(' ').map(p=>{const [a,b]=p.split(',').map(parseFloat);return (2.2+a*c-b*s).toFixed(3)+','+(.9+a*s+b*c).toFixed(3)+(p.endsWith('!')?'!':'')}).join(' ')

  // begin: how far behind its root it comes out from under the back.
  function drawTail(b,begin){
    const root=joint(body.at([-3.3,0,0]),pitch+tail),ring=(f,w,h)=>[[f,h,w],[f,h,-w],[f,-h,-w],[f,-h,w]].map(p=>see(root.at(p)))
    const near=ring(begin,.85,.7),far=ring(-5.9,1.15,.3),top=root.turn([0,1,0]),lit=top[0]*e.near[0]+top[1]*e.near[1]+top[2]*e.near[2]
    b.form([hull([...near,...far,see(root.at([-6.15,0,.7])),see(root.at([-6.15,0,-.7]))])],'#7a5a40',()=>{
      // The upper or the lower side, with the line where the feathers of both sides meet.
      const [i,j]=lit>0?[0,1]:[3,2]
      b.dab([[near[i],near[j],far[j],far[i]]],lit>0?'#94714f':'#6b4f3a')
      for(const w of [-.45,.35])b.limb([[see(root.at([begin,lit>0?.7:-.7,w])),see(root.at([-6,lit>0?.3:-.3,w*1.4]))]],.15,'#513a2b',0)
    })
  }
  // The leg that is stretched back or scratches the head.
  function drawLeg(b){
    const hip=[x+.75,y-1.8,1.1],l=Math.hypot(...hip.map((v,i)=>leg[i]-v))||1,high=leg[1]>4,knee=hip.map((v,i)=>(v+leg[i])/2+(high?[1.5,-.9,.9]:[-.3,-.5,.3])[i]),way=leg.map((v,i)=>(v-knee[i])/l*1.6)
    b.limb([[see(hip),see(knee),see(leg)]],.3,'#c08a68',.5)
    for(const r of high?[-.4,0,.4]:[-.14,.14])b.limb([[see(leg),see(leg.map((v,i)=>v+way[i]+[0,0,r][i]))]],.22,'#c08a68',.5)
  }
  function drawLegs(b){
    const list=sides.map(side=>({side,foot:step[side>0?0:1]})).sort((p,q)=>e.near[2]*(p.side-q.side))
    for(const {side,foot} of list){
      if(leg&&side>0)continue
      const to=[foot-air*.6,air+.1,side*.75],p=(f,u,r)=>see([to[0]+f,to[1]+u,to[2]+r])
      b.limb([[see([x+.55+side*.2,y-2,side*.95]),p(-.45-air*.3,1.05,side*.1),p(0,.05,0)]],.3,'#c08a68',.5)
      const down=-.25*air
      for(const [f,r] of [[1,0],[.85,.38],[.85,-.38],[-.6,0]])b.limb([[p(0,0,0),p(f,f>0?down:-down*.3,r)]],.22,'#c08a68',.5)
    }
  }
  function drawBody(b){
    b.form([trunk.outline()],'#efe4cd',()=>{
      // Forms that go far round the body come in pieces, so that each has its own hidden edge.
      b.dab(['-5,2! -5,-3! -2.4,-3.2! -.35,-1.55! -.35,2!','-.4,-1.6! .5,-1.2 1.4,-.7 2.7,.5 3,2! -.4,2!'].flatMap(text=>both(trunk,text)),'#e3d5bb')
      b.dab(['-5,-1.5! -3.6,-.8 -2.1,.15! -5,.15!','-5,.1! -2.2,.1! -1,.9 .1,1.24! .1,4! -3,3.4 -5.4,1','0,1.2! 1.4,1.6 3,2.3 4.4,3.4! 2,4 0,4!'].flatMap(text=>both(trunk,text)),'#a9794c')
      for(const [aside,...from] of [[9,-3.4,-1.3,.8],[27,-2.7,-.6,1.5],[45,-3,-1.1,.7]])for(const f of from)for(const side of sides){
        const line=trunk.stroke(f,f+1.35,aside,side)
        if(line)b.limb([line],.3,'#553a29',0)
      }
      b.shade(trunk.under(1.15),.3)
    })
  }
  function drawWing(b,side){
    const patch=(text,over=0)=>coat.patch(wing(text),side,over),far=side*e.near[2]<-.1
    // Of the far wing only the shoulder can be seen.
    const whole=wing(far?'.5,.5 -.7,-1.6 -3,-2.3 -5.2,-2! -5,-.1 -3,.9 -.8,1.35':'.5,.5 -.7,-1.6 -3,-2.3 -8,-2.1! -5.8,-.5 -3,.9 -.8,1.35')
    if(coat.seen(whole,side)<(far?.55:.2))return
    const shape=coat.patch(whole,side)
    b.form(shape,'#8d6039',()=>{
      b.dab(patch('.6,1.2 -.4,.1 -2,.2 -3.4,1.2 -1,2',.3),'#a5683f')
      b.dab(patch('-.3,-.35 -1.4,-.65 -2.6,-.35 -2.5,-.05 -1.3,-.3 -.3,0'),'#fbf3e0')
      b.dab(patch('-1.2,-1.35 -2.4,-1.3 -3.3,-.9 -3.2,-.65 -2.2,-1 -1.1,-1.05'),'#ead9bc')
      b.dab(patch('-3.4,-.5 -5.6,-1 -7.4,-1.8 -5.4,-1.35 -3.6,-1'),'#c39a69')
      for(const text of ['-2.6,-.9 -4.6,-1.2 -7.6,-2','-2.8,-1.6 -5,-1.75 -7.4,-2.1']){const line=coat.line(wing(text),side);if(line)b.limb([line],.2,'#463023',0)}
      b.shade(patch('.4,-1 -2,-1.7 -5,-1.7 -8.2,-2 -4,-3.4 -.4,-2.6',.4),.35)
    })
  }
  // An open wing: flat, from the shoulder outwards. Places on it: along the wing, across it to the back.
  const spread=sides.map(side=>{
    const how=open[side>0?0:1]
    if(!how)return null
    const [wide,up,back,roll=0]=how,rad=Math.PI/180,cr=Math.cos(roll*rad),sr=Math.sin(roll*rad),cu=Math.cos(up*rad),su=Math.sin(up*rad),cb=Math.cos(back*rad),sb=Math.sin(back*rad)
    const root=body.at([1.3,1.1,side*1.8]),far=body.turn([-sb*cu,su,side*cb*cu]),flat=body.turn([-cb,0,-side*sb]),high=body.turn([sb*su,cu,-side*cb*su]),across=flat.map((v,i)=>v*cr+high[i]*sr),deep=v=>v[0]*e.near[0]+v[1]*e.near[1]+v[2]*e.near[2]
    return {side,top:deep(high)*cr-deep(flat)*sr>0,before:deep(root.map((v,i)=>v+far[i]*3.6*wide+across[i]*1.4))>deep([x,y,0])+.3,
      at:text=>[sample(text).map(([a,c])=>see(root.map((v,i)=>v+far[i]*a*wide+across[i]*c)))],
      line:text=>[sample(text,false).map(([a,c])=>see(root.map((v,i)=>v+far[i]*a*wide+across[i]*c)))]}
  }).filter(Boolean)
  function drawOpen(b,{top,at,line}){
    b.form(at('-.4,-.6! 2.4,-1.5 4.4,-1.3 6.6,.2 8.2,2.2! 7.1,2.1! 7.3,3.2! 6,2.9! 5.9,4! 4.7,3.4! 4.3,4.3! 3,3.8 1.4,4.1 -.4,3.4!'),top?'#7d5538':'#d9c9ae',()=>{
      if(top){
        b.dab(at('-.6,-1.2 2.4,-1.8 4.7,-1.6 4.5,-.2 2,.2 -.6,.3'),'#a5683f')
        b.dab(at('-.4,.5 2,.4 4.2,-.1 4.3,.3 2,.85 -.4,.95'),'#fbf3e0')
      }else b.dab(at('-.6,1.9 2.4,2 5,1.5 8.4,2.6 6,4.6 -.6,4.6'),'#b29b7d')
      for(const text of ['4.5,.1 6.2,1.2 7.1,2.1','4.2,.4 5.4,1.8 6,2.9','3.4,.8 4.3,2.2 4.7,3.4','2.4,1 3,2.4 3.1,3.8','1.2,1.1 1.5,2.4 1.5,4'])b.limb(line(text),.18,top?'#463023':'#a38c6e',0)
    })
  }
  function drawDust(b){
    for(let i=0;i<7;i++){const a=i*2.4+dust*1.7,r=3.4+(i*7+dust*3)%4*.75;b.dot(Math.cos(a)*r,.3+Math.abs(Math.sin(a*1.3+dust))*(2.2-i*.12),.2+(i*5+dust)%3*.09,'#d9c7a2')}
  }
  function drawBeak(b){
    const root=Array.from({length:8},(_,i)=>see(neck.at([1.55,-.14+.5*Math.sin(i*Math.PI/4),.5*Math.cos(i*Math.PI/4)]))),tip=see(neck.at([3.2,-.22,0]))
    b.form([hull([...root,tip])],'#4a3b33',()=>{
      // The upper half is lighter.
      b.dab([[see(neck.at([3.25,-.2,0])),see(neck.at([1.6,.02,.5])),see(neck.at([1.7,.4,0])),see(neck.at([1.6,.02,-.5]))]],'#7a6a5e')
    })
  }
  function drawHead(b){
    b.form([head.outline()],'#f3ead8',()=>{
      const cap='#96512f',dark='#2e2522'
      b.dab(sides.flatMap(side=>[`2.4,${.42+.1*full}! ${1.3+.62*full},${.62-.24*full} ${1+.5*full},${.65+.14*full} .3,${.68-.12*full} -.35,.5! -.35,2.6! .9,2.6 1.9,1.8`,'-.3,.52! -.92,.12! -2.4,.12! -2.2,1.4 -1.2,2.6 -.3,2.6!','-.88,.16! -1.32,-.6 -1.55,-1.7! -2.8,-1.4! -2.6,.16!'].flatMap(text=>head.patch(text,side,.6))),cap)
      b.dab(both(head,'1.75,1.12 .8,1.62 -.5,1.72 -1.5,1.5 -1.3,2.6! 0,2.9 1.6,2.2!'),'#b56c41')
      const at=1.02+.55*full
      for(const side of sides){
        b.dab(head.patch([[2.6,.34,2.3,.24],[1.37,.66,1.92,.32],[.17,.62,1.76,.3],[.67,.02,1.76,.1],[1.42,-.14,1.92,-.02],[2.4,-.35,2.3,-.1]].map(([a,b,c,d])=>`${a+(c-a)*full},${b+(d-b)*full}`).join(' '),side,.6),dark)
        b.dab(head.patch(`2.5,-.3! ${1.52+.38*full},-.42 ${1.2+.46*full},-1 ${.95+.35*full},-1.7 .8,-2.6! 2,-2.4`,side,.6),dark)
        b.dab(head.spot(-.5+.95*full,-.78,.25,side),'#3a2c28')
      }
      if(facing>.35)b.dab(both(head,'2.4,.3! 1.93,.3 1.93,-.6 2.4,-.6!'),dark)
      b.shade(head.under(.75),.4)
      for(const side of sides){
        if(blink){const line=head.line(`${at+.45},.32 ${at},.08 ${at-.45},.36`,side);if(line)b.limb([line],.18,'#1d1512',0);continue}
        const eyeball=head.spot(at,.28,.215,side)
        if(!eyeball.length)continue
        b.dab(eyeball,'#1d1512')
        const shine=head.lift(at,.28,side)
        if(shine.facing>.3)b.dot(shine.point[0]+.12,shine.point[1]+.17,.15,'#fffdf6')
      }
    })
  }
  const torsoAt=e.near[0]*x+e.near[1]*y,headAt=e.near[0]*(x+hx)+e.near[1]*(y+hy)
  return b=>{
    // From behind the tail lies over the back and the wings over the tail; the head is the farthest.
    const behind=headAt<torsoAt-.9,over=e.near[0]<-.5
    if(!over)drawTail(b,.3)
    drawLegs(b)
    if(leg&&leg[1]<4)drawLeg(b)
    for(const one of spread)if(!one.before)drawOpen(b,one)
    if(behind){drawBeak(b);drawHead(b)}
    drawBody(b)
    if(over)drawTail(b,-1)
    for(const side of sides)if(!open[side>0?0:1])drawWing(b,side)
    for(const one of spread)if(one.before)drawOpen(b,one)
    if(!behind){
      if(facing<.25)drawBeak(b)
      drawHead(b)
      if(facing>=.25)drawBeak(b)
    }
    if(leg&&leg[1]>4)drawLeg(b)
    if(dust)drawDust(b)
  }
}
export const poses={
  stand:{},alert:{pitch:44,y:4.9,x:-.6,hx:1.6,hy:4,ha:6,tail:-26},look:{yaw:72,hx:1.7},behind:{yaw:-72,hx:1.6},
  up:{pitch:34,hx:1.6,hy:3.8,ha:34,tail:-20},blink:{blink:1},
  lean:{pitch:4,y:4.2,x:-.8,hx:4,hy:1.1,ha:-24,tail:0},peck:{pitch:-22,y:4.2,x:-1.2,hx:4.1,hy:-1,ha:-52,tail:8},
  crouch:{pitch:16,y:3.4,x:-.4,hx:2.6,hy:2.8,tail:-2,step:[-.4,.35]},hop:{pitch:26,y:5.2,x:.2,hx:2.4,hy:3.2,tail:-8,air:1.3,step:[-.4,.1]},
  preen:{pitch:30,hx:1.1,hy:2.7,ha:-46,yaw:118,tail:-18},nibble:{pitch:30,hx:.8,hy:2.6,ha:-58,yaw:138,tail:-18,lift:-16},
  ball:{pitch:20,y:4.2,hx:1.5,hy:3,puff:1.12,blink:1},flick:{pitch:26,lift:-24,tail:-26},
  // It opens the wings against another one.
  dare:{pitch:6,y:4.2,x:-.7,hx:3.7,hy:1.7,ha:-2,tail:24,open:[[.62,40,26],[.62,40,26]]},
  // One wing and the leg of the same side go to the back, first half of the way; then both wings go up.
  half:{pitch:16,y:4.4,hx:2.6,hy:2.9,tail:-10,step:[0,.35],open:[[.55,-16,70,58]],leg:[-3.2,1.2,1.5]},
  stretch:{pitch:10,y:4.5,x:.1,hx:3.1,hy:2.5,ha:4,tail:-6,step:[0,.35],open:[[.95,-26,68,58]],leg:[-5.4,1.6,1.7]},
  raise:{pitch:0,y:4.1,x:-.5,hx:3.7,hy:1.7,ha:-2,tail:4,open:[[.5,64,58],[.5,64,58]]},
  // A foot at the cheek, two drawings that take turns.
  scratch:{pitch:30,x:-.5,hx:2.4,hy:2.6,ha:-26,yaw:26,tail:-20,step:[0,.3],leg:[3.3,5.5,2.3],blink:1},
  claw:{pitch:30,x:-.5,hx:2.4,hy:2.7,ha:-24,yaw:22,tail:-20,step:[0,.3],leg:[2.8,4.8,2.6],blink:1},
  // The beak is drawn over the ground, one side and the other.
  wipe:{pitch:-10,y:4.2,x:-1,hx:4,hy:-.1,ha:-38,yaw:52,tail:4},rub:{pitch:-10,y:4.2,x:-1,hx:4,hy:-.1,ha:-38,yaw:-52,tail:4},
  // In the dust: flat on the belly, the wings throw it over the back.
  bath:{pitch:8,y:2.9,x:-.3,hx:2.5,hy:2.4,ha:4,puff:1.06,tail:-2,step:[.6,.9],open:[[.44,6,60],[.44,6,60]],dust:1},
  splash:{pitch:12,y:3.1,x:-.3,hx:2.3,hy:2.7,ha:10,yaw:-24,puff:1.06,tail:-8,step:[.6,.9],open:[[.5,48,54],[.5,48,54]],dust:2}
}
// These are drawn from the side only, up to so many steps away from it: who does it turns there first.
export const only={half:2,stretch:2,raise:2,scratch:2,claw:2,wipe:2,rub:2,bath:2,splash:2}
export const sparrow=(pose,turn)=>model(turn,poses[pose])
// A drawing is laid down four times (contour, colours, light): the forms are found once and kept, with the
// box around them in centimetres.
function keep(draw){
  const box=[0,0,0,0],round=(list,r)=>{for(const [x,y] of list){box[0]=Math.min(box[0],x-r);box[1]=Math.min(box[1],y-r);box[2]=Math.max(box[2],x+r);box[3]=Math.max(box[3],y+r)}}
  const record=work=>{
    let list=work
    const add=(name,...rest)=>{list.push([name,...rest])}
    return {
      form(path,colour,inside,edge){const own=[],outer=list;round(path.flat(),.2);list=own;inside?.();list=outer;add('form',path,colour,own,edge)},
      limb(path,wide,colour,edge){if(edge)round(path.flat(),wide/2+.2);add('limb',path,wide,colour,edge)},
      dab(...a){add('dab',...a)},dot(...a){round([a],a[2]+.1);add('dot',...a)},shade(...a){add('shade',...a)}
    }
  }
  const play=(b,list)=>{for(const [name,...a] of list)if(name==='form')b.form(a[0],a[1],()=>play(b,a[2]),a[3]);else b[name](...a)}
  const all=[]
  draw(record(all))
  return {box,draw:b=>play(b,all)}
}
const views=[-4,-3,-2,-1,0,1,2,3,4],most=pose=>only[pose]??4
export const sparrows=()=>Object.keys(poses).flatMap(pose=>views.filter(view=>Math.abs(view)<=most(pose)).map(view=>({name:pose+view,k:6.4,width:.15,ink:'#4a3428',...keep(sparrow(pose,view*22.5))})))
// The drawing of a pose for every axis (axes.js), and whether it is turned over.
export const looks=Object.fromEntries(Object.keys(poses).map(pose=>[pose,Array.from({length:16},(_,axis)=>{
  const right=axis>3&&axis<13,view=right?8-axis:axis>12?axis-16:axis,end=most(pose)
  return {name:pose+Math.max(-end,Math.min(end,view)),flip:right?1:-1}
})]))
