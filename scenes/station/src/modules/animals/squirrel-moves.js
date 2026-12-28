import {clamp,mix,ease,hold,sometimes,bend} from './body.js'
import {glance} from './life.js'

// How the squirrel uses its body: bounds, leaps, turns and small habits. Lengths are centimetres of the drawing.
const loose=[0,.3,.9,1.6,2.6]  // how far a joint of the tail swings
export const joints=loose.length
const spine=['hip','mid','chest','neck','head'],full=Math.PI*2
// Where the feet stand under one who does not move: toes and fore paws.
const toe=-3.2,paw=7.4,sole=.7
// How much further apart the legs are on the bark.
const wide={thigh:1.25,knee:1.95,heel:1.9,toe:1.95,shoulder:1.25,elbow:2.3,paw:2.4}
// A foot on its way to the next place: quick, but not all of it in the middle.
const stride=s=>mix(s,ease(s),.45)
// One leg from its foot: the heel rolls up when the foot stays behind, the joints bend by themselves.
function hind(p,side,[f,u,s]){
  const w=side==='N'?1:-1,roll=Math.PI*(1-.82*ease((-2.4-f)/9)),hip=p.hip,thigh=p['thigh'+side],heel=p['heel'+side],knee=p['knee'+side],foot=p['toe'+side]
  foot[0]=f;foot[1]=u;foot[2]=3.5*w+s
  heel[0]=f+3.6*Math.cos(roll);heel[1]=u+.2+2.6*Math.sin(roll);heel[2]=3.1*w+s
  thigh[0]=hip[0]+.4;thigh[1]=hip[1]-.6;thigh[2]=2.2*w
  const j=bend(thigh,heel,3.6,4.6,[1,-.2,0]);knee[0]=j[0];knee[1]=Math.max(1.6,j[1]);knee[2]=3*w
}
function fore(p,side,[f,u,s],share){
  const w=side==='N'?1:-1,at=p['shoulder'+side],elbow=p['elbow'+side],foot=p['paw'+side],reach=clamp((f-5)/6)
  foot[0]=f;foot[1]=u;foot[2]=2.6*w+s
  at[0]=p.chest[0]+.2+reach*.8;at[1]=p.chest[1]-.8;at[2]=1.6*w
  const j=bend(at,foot,2.6,3.3,[-1,-.1,0])
  elbow[0]=mix(at[0]-.6,j[0],share);elbow[1]=Math.max(1.3,mix(at[1]-1.7,j[1],share));elbow[2]=2.4*w
}
// A run is a row of bounds. The hind feet push off together, the body stretches, the fore feet land and the
// hind feet swing past them. A foot stays on its print until it is lifted.
//   q: centimetres that are covered, long: the whole way, n: bounds on it, high: how far the back swings,
//   put(print, up): a place of the way as seen from the body, [forward, up, aside].
// Gives how strongly it bounds, 0..1, and the moment of the bounds.
export function bounds(p,q,long,n,poses,high,put=(print,up)=>[print-q,up,0]){
  const L=long/n,f=q/L,near=x=>Math.min(1,x/.22),g=ease(near(f))*ease(near(n-f)),least=1-clamp(high*1.2),beat=late=>mix(least*1.3,1,.5-.5*Math.cos(Math.max(0,f-late)*full)),b=beat(0)
  const {run,short,long:far}=poses,rise=high*2.3*g*b,nod=high*g*Math.sin(f*full)
  for(const key of spine)for(let i=0;i<4;i++)p[key][i]=mix(run[key][i],mix(short[key][i],far[key][i],b),g)
  for(const [key,up] of [['hip',rise-nod*.6],['mid',rise],['chest',rise+nod],['neck',rise+nod*1.1],['head',rise+nod]])p[key][1]+=up
  // The tail follows the back, joint after joint.
  for(let i=0;i<joints;i++){
    const j='tail'+i,c=beat(i*.08)
    for(let k=0;k<2;k++)p[j][k]=mix(run[j][k],mix(short[j][k],far[j][k],c),g)
    p[j][1]+=high*2.3*g*beat(i*.08)+loose[i]*.6*g*Math.sin((f-i*.13)*full)
  }
  // Prints: a short bound reaches less far, and on the bark the feet do not come so close together.
  const wide=clamp((L-9)/15),flat=1-high,ahead=mix(-1.6,2,wide)-flat*3.6,reach=mix(7.6,10.2,wide),stands=Math.min(.4,(9.2-flat*3)/L),held=.42-flat*.12
  const back=k=>k<=0?toe:k>=n?long+toe:k*L+ahead,front=k=>k<0?paw:k>n-1?long+paw:(k+.56)*L+reach
  for(const side of ['N','F']){
    const now=f-(side==='N'?0:.05)*Math.min(1,f*4,(n-f)*4)
    // The first time they stand further back and leave earlier.
    let k=Math.min(n-1,Math.floor(now)),rest=k?held:Math.max(.05,held-(ahead-toe)/L),s=clamp((now-k-rest)/(1-rest)),a=back(k),c=back(k+1)
    hind(p,side,put(mix(a,c,stride(s)),sole+Math.sin(s*Math.PI)*Math.min(1.9,(c-a)*.1)))
    if(now>n-.3){s=(now-n+.3)/.3;a=front(n-1);c=front(n)}
    else{k=Math.min(n-1,Math.floor(now+.44-stands));const from=k?k-.44+stands:.02;s=clamp((now-from)/(k+.56-from));a=front(k-1);c=front(k)}
    fore(p,side,put(mix(a,c,stride(s)),sole+Math.sin(s*Math.PI)*Math.min(2.6,Math.abs(c-a)*.13)),ease(near(f))*ease(near(n-f)))
  }
  return [g,f]
}
// One leap through the air. s: 0..1 of its time; feet(name) gives the place of a foot at its start and its end, seen from the body.
const leap=[[0,'run'],[.17,'short'],[.4,'long'],[.6,'long'],[.8,'short'],[1,'run']]
export function leaps(p,s,poses,feet){
  const i=Math.max(1,leap.findIndex(one=>one[0]>=s)),[a,from]=leap[i-1],[b,to]=leap[i],t=ease((s-a)/(b-a)),low=1.5*hold(s,0,.14,.18,.36)+1.1*hold(s,.66,.8,.82,1)
  for(const key of spine)for(let k=0;k<4;k++)p[key][k]=mix(poses[from][key][k],poses[to][key][k],t)
  for(const key of spine)p[key][1]-=low
  for(let i=0;i<joints;i++)for(let k=0;k<2;k++){
    // The tail comes a little later and draws a bow.
    const j='tail'+i,l=Math.max(0,s-i*.03),n=Math.max(1,leap.findIndex(one=>one[0]>=l)),[a,from]=leap[n-1],[b,to]=leap[n]
    p[j][k]=mix(poses[from][j][k],poses[to][j][k],ease((l-a)/(b-a)))-(k?low:0)
    if(k)p[j][k]+=i*i*.36*Math.sin(clamp((s-.12)/.8)*full)*-1
  }
  const share=ease(s/.15)*ease((1-s)/.15)
  for(const side of ['N','F'])for(const [name,up,down,work] of [['toe',.36,.78,hind],['paw',.2,.66,fore]]){
    const late=side==='N'?0:.02,[x,y]=feet(name),free=poses.long[name+side],go=ease((s-up-late)/.15),come=ease((s-down-late+.17)/.17)
    // In the air no leg is longer than it is.
    const at=[0,1].map(k=>mix(mix(x[k],free[k],go),y[k],come)),[f,u]=name==='toe'?[p.hip[0]+.4,p.hip[1]-.6]:[p.chest[0]+.8,p.chest[1]-.8],far=Math.hypot(at[0]-f,at[1]-u),most=Math.min(1,(name==='toe'?7.6:6.6)/far)
    work(p,side,[mix(f,at[0],most),mix(u,at[1],most),0],share)
  }
}
// The tail stays behind when the body turns: joint i by so many degrees.
export function swing(p,angle){
  const [f,,s]=p.tail0
  for(let i=1;i<joints;i++){const j=p['tail'+i],a=angle(i)*Math.PI/180,c=Math.cos(a),d=Math.sin(a),x=j[0]-f,z=j[2]-s;j[0]=f+x*c+z*d;j[2]=s+z*c-x*d}
}
// The other side in front of us.
function swap(p){
  for(const key in p){
    if(key.endsWith('F'))continue
    const j=p[key],twin=key.endsWith('N')?p[key.slice(0,-1)+'F']:null
    if(key==='look'){j[1]=-j[1];continue}
    if(key==='eyes')continue
    if(twin)for(let i=0;i<4;i++){const k=j[i];j[i]=twin[i];twin[i]=k}
    j[2]=-j[2];if(twin)twin[2]=-twin[2]
  }
}
// What it does in a step that does not go on; t: seconds in it, before: the step before, near: the side at the viewer,
// flat: how far it clings to the bark.
export function acting(p,frame,{act,length,move,data,start},before,t,time,near,flat=0){
  const u=t-move,stay=length-move,on=ease(clamp(Math.min(u/.25,(stay-u)/.25))),seed=Math.floor(start*8),whole=ease(clamp(Math.min(t/.2,(length-t)/.2))),add=(key,i,v)=>{p[key][i]+=v}
  frame.yaw=0;frame.food=0;frame.paws=false;frame.leg=act==='scratch'||before.act==='scratch'&&u<0
  p.chest[3]+=Math.sin(time*8.5)*.1
  // It turns on the spot with quick small steps, the tail swings after.
  if(act==='twist'){
    const k=t/length,e=ease(k),sweep=data.axis-data.old,steps=Math.max(1,Math.round(Math.abs(sweep)/65)),n=Math.min(steps-1,Math.floor(e*steps))
    // Two feet across step at a time, the other two stay on their places.
    for(const [side,name,late] of [['N','toe',0],['F','paw',0],['F','toe',.5],['N','paw',.5]]){
      const hinder=name==='toe',share=mix(1,wide[name],flat),f=hinder?toe:paw,z=(hinder?3.5:2.6)*(side==='N'?1:-1),q=clamp((e*steps-n-late)*2),a=((n+stride(q))/steps-e)*sweep*Math.PI/180,c=Math.cos(a),d=Math.sin(a)
      const to=[f*c+z*share*d,sole+Math.sin(q*Math.PI)*1.2,z*c-f*d/share-z]
      if(hinder)hind(p,side,to);else fore(p,side,to,Math.sin(k*Math.PI))
    }
    swing(p,i=>sweep*(ease(k**(1+.2*i))-ease(k)))
    return
  }
  // The tail speaks: slow waves while it sits, flicks while it waits; after a run it swings out.
  const nervous=act==='cling'||act==='tall'?ease((Math.sin(time*2.3)-.1)/.35):0,still=act==='hang'||act==='alarm'||act==='bury'?.2:1
  for(let i=1;i<joints;i++){
    const after=before.act==='dash'&&act==='cling'?Math.exp(-3.4*t)*Math.sin(10*t-i*.6)*ease(t/.25):0
    add('tail'+i,1,loose[i]*(whole*still*(nervous*.8*Math.max(0,Math.sin(time*9-i*.8))+.22*Math.sin(time*2.3-i*1.1))+after*whole))
    add('tail'+i,2,loose[i]*whole*still*.4*Math.sin(time*2.1-i*.9))
  }
  if(act==='cling')frame.yaw=glance(time,1.5,136,0,.22)*46*on
  if(act==='seat')frame.yaw=glance(time,1.6,137,0,.22)*40*on
  if(act==='tall'){
    frame.yaw=glance(time,1.7,141,0,.25)*52*on;add('look',0,glance(time,1.7,141,1,.25)*9*on)
    for(const key of ['chest','neck','head'])add(key,1,.35*Math.sin(u*2.6)*on)
  }
  if(act==='eat'){
    // Small quick bites; now and then it stops, lifts the head and listens.
    const rest=sometimes(u,4.6,1.5,seed,.75),up=rest>=0?hold(rest,0,.18,1.1,1.45)*on:0,n=Math.floor(time*12)%2*(1-up)
    frame.food=clamp(1.15-u/stay)*ease(u/.3)*ease((stay-u)/.2);frame.yaw=up*glance(time,1.1,142,0,.2)*34
    add('head',1,(n*.16-.35)*on+up*.6);add('look',0,(-9-n*3)*on+up*13);add('pawN',1,(n*.2+.5)*on-up);add('pawF',1,(n*.2+.5)*on-up)
  }
  if(act==='wash'){
    // Three strokes of both paws from behind the ears down to the nose, then it licks them.
    const k=u%2.9,rub=hold(k,0,.22,1.85,2.1)*on,w=.5-.5*Math.cos(clamp(k/2.05)*3*full),lick=hold(k,2.05,2.2,2.7,2.88)*on
    frame.paws=true
    for(const side of ['N','F']){
      const s=side==='N'?1:-1
      add('paw'+side,1,rub*w*4.4);add('paw'+side,0,-rub*w*3.1);add('paw'+side,2,s*rub*w*1.7);add('elbow'+side,1,rub*w*2.9);add('elbow'+side,2,s*rub*w*.6)
    }
    add('look',0,rub*(w*14-6)+lick*(Math.sin(u*19)*3-5));add('head',1,-rub*(1-w)*.7)
    if(rub*w>.35)p.eyes[0]=0
  }
  if(act==='scratch'){
    // Quick strokes with short rests.
    const s=Math.sin(u*25)*on*hold(u%1.7,0,.15,1.15,1.35)
    add('toeF',1,s*1.2);add('toeF',0,-s*.8);add('heelF',1,s*.8);add('heelF',0,-s*.5);add('kneeF',1,s*.5);add('look',1,s*3);add('head',1,s*.2)
    if(on>.5)p.eyes[0]=0
  }
  if(act==='alarm'){
    // The tail jerks forward and falls back, a fore paw stamps with it.
    const round=.7,n=Math.floor(u/round),k=u/round-n,beat=late=>hold(k-late,0,.2,.26,.62)*on,stamp=hold(k,0,.14,.18,.32)*on,side=n%2?'N':'F'
    for(let i=1;i<joints;i++){const b=beat(i*.05);add('tail'+i,0,b*loose[i]*2.2);add('tail'+i,1,-b*loose[i]*.8)}
    add('paw'+side,1,stamp*2.7);add('paw'+side,0,stamp*.8);add('elbow'+side,1,stamp*1.2);add('elbow'+side,0,stamp*.5);add('chest',1,-beat(.1)*.4);add('neck',1,-beat(.1)*.3);frame.yaw=glance(time,2.1,143,0,.25)*22*on
  }
  if(act==='bury'){
    // It digs, presses the nut in with the nose, and pats the ground over it.
    const dug=stay*.55,digs=hold(u,.1,.3,dug-.25,dug)*on,press=hold(u,dug,dug+.18,dug+.3,dug+.5)*on,pats=hold(u,dug+.45,dug+.65,stay-.3,stay-.1)*on
    for(const [side,turn] of [['N',0],['F',Math.PI]]){
      const s=Math.sin(u*24+turn),c=Math.cos(u*24+turn),j=Math.sin(u*17+turn)
      add('paw'+side,0,digs*(s*2+.7)-pats*.4);add('paw'+side,1,digs*Math.max(0,c)*1.1+pats*Math.max(0,j)*1.3);add('elbow'+side,0,digs*(s+.4));add('elbow'+side,1,digs*Math.max(0,c)*.5+pats*Math.max(0,j)*.6)
    }
    add('head',0,digs*Math.sin(u*12)*.3+press*.7);add('head',1,-press*.5+pats*2.2);add('neck',1,pats*1.2);add('look',0,pats*16)
  }
  if(act==='hang'){
    // It freezes and looks out; only the head moves, after a while.
    frame.yaw=glance(time,2.7,144,0,.3)*26*on*ease((u-.9)/.4)
  }
  // The scratching foot belongs to the side that we see.
  if(near==='N')swap(p)
  const blink=sometimes(time,3.9,.25,138,.8);if(blink>=0)p.eyes[0]=0
}
// On the bark it clings with its legs spread wide, the body flat and slim between them, the head up. wave: moment and strength of the snaking tail.
export function cling(p,share,wave,strong){
  for(const key in p){
    const by=wide[key.slice(0,-1)],j=p[key]
    if(by)j[2]*=mix(1,by,share)
    if(by&&/knee|elbow/.test(key))j[1]*=mix(1,1.25,share)
  }
  p.mid[3]-=1.1*share;p.chest[3]-=.45*share;p.hip[3]-=.5*share;p.neck[3]-=.3*share;p.hip[1]-=.7*share;p.mid[1]-=.8*share
  p.look[0]+=24*share;p.head[1]+=.5*share
  for(let i=1;i<joints;i++){p['tail'+i][2]+=Math.sin(wave-i*.9)*loose[i]*.9*share*strong;p['tail'+i][1]+=share*i*.3}
}
