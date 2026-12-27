// Small things: doors, wall lanterns, brackets, finials.
import {TAU,dice,mix,noise} from './kit.js'
import {bar,chord,inside,ring,star} from './masonry.js'
import {cap,icicles} from './snow.js'

// A double door of oak boards in an opening, iron hinges, studs and rings.
export function door(kit,o,z,{seed=1}={}){
  const roll=dice(seed),n=10,w=o.half*2.04/n,strips=k=>o.x-o.half*1.02+k*w
  for(let i=0;i<n;i++){
    const a=strips(i)+.006,b=strips(i+1)-.006,top=q=>o.spring+Math.sqrt(Math.max(0,(o.half+.02)**2-(q-o.x)**2))
    kit.use('oak',roll.in(-1,1));kit.prism([[a,o.foot],[b,o.foot],[b,top(b)],[a,top(a)]],z-.05,z+roll.in(-.004,.004),.006)
  }
  kit.use('dark');kit.poly([[o.x-o.half-.05,o.foot,z-.04],[o.x+o.half+.05,o.foot,z-.04],[o.x+o.half+.05,o.top+.05,z-.04],[o.x-o.half-.05,o.top+.05,z-.04]])
  kit.use('iron')
  kit.box(o.x-.008,o.foot,z-.03,o.x+.008,o.top,z+.006)
  for(const s of [-1,1])for(const y of [mix(o.foot,o.spring,.16),mix(o.foot,o.spring,.55),mix(o.foot,o.spring,.94)]){
    const l=o.half*.8,x=o.x+s*o.half
    bar(kit,[[x,y],[x-s*l,y]],.05,.02,z);bar(kit,[[x-s*l,y],[x-s*(l+.05),y+.06],[x-s*(l-.03),y+.1]],.022,.018,z);bar(kit,[[x-s*l,y],[x-s*(l+.05),y-.06],[x-s*(l-.03),y-.1]],.022,.018,z)
    for(let i=0;i<4;i++)kit.place([x-s*(.08+i*l/4.4),y,z+.02],0,k=>k.lathe([[.016,-.016],[.016,.016],[0,.022]],{sides:6}))
  }
  for(const s of [-1,1])kit.rod(ring(o.x+s*.12,mix(o.foot,o.spring,.42),.06,14).map(([x,y])=>[x,y,z+.03]),.011,{closed:true,up:[0,0,1]})
}
// An iron lantern with glass sides; its bottom at y, middle on the axis of the present place.
export function lanternBody(kit,y,{size=1,snow=true,seed=1}={}){
  const s=size,w=.115*s,h=.3*s,t=.012*s
  kit.use('glass',.6);kit.lathe([[w*1.12,y+.04*s],[w*1.32,y+.04*s+h]],{sides:6})
  kit.use('iron')
  kit.lathe([[0,y-.05*s],[.02*s,y-.04*s],[.03*s,y],[w*1.25,y+.005*s],[w*1.3,y+.04*s],[w*1.05,y+.045*s]],{sides:6})
  for(let i=0;i<6;i++){const a=i/6*TAU,c=Math.sin(a),d=Math.cos(a);kit.rod([[c*w*1.16,y+.03*s,d*w*1.16],[c*w*1.36,y+.05*s+h,d*w*1.36]],t,{sides:4})
    const b=(i+.5)/6*TAU,e=.88;kit.rod([[Math.sin(b)*w*1.16*e,y+.04*s,Math.cos(b)*w*1.16*e],[Math.sin(b)*w*1.36*e,y+.04*s+h,Math.cos(b)*w*1.36*e]],t*.5,{sides:4})}
  kit.rod(ring(0,0,w*1.25,6).map(([a,b])=>[a,y+.04*s+h*.55,b]),t*.6,{sides:4,closed:true})
  const r=y+.04*s+h
  kit.lathe([[w*1.62,r-.012*s],[w*1.62,r+.02*s],[w*.95,r+.075*s],[w*.55,r+.15*s],[w*.5,r+.19*s],[w*.62,r+.2*s],[w*.2,r+.255*s],[.012*s,r+.29*s],[.02*s,r+.31*s],[0,r+.335*s]],{sides:6})
  if(snow){kit.use('snow');kit.lathe([[w*1.66,r+.018*s],[w*1.68,r+.045*s],[w*1.45,r+.08*s],[w*1,r+.115*s],[w*.6,r+.17*s],[w*.52,r+.18*s]],{sides:14})}
  return r+.33*s
}
// A lantern on an iron arm out of a wall at x, y.
export function wallLantern(kit,x,y,z=0,{size=1,seed=1,arm=.3}={}){
  kit.place([x,y,z],0,k=>{
    k.use('iron')
    k.box(-.04*size,.18*size,0,.04*size,.62*size,.02,.006)
    k.rod(Array.from({length:12},(_,i)=>{const t=i/11;return [0,.3*size+Math.sin(t*Math.PI*.62)*.24*size,t*arm*size]}),.014*size,{sides:6})
    k.rod(Array.from({length:14},(_,i)=>{const t=i/13*TAU*.9,r=.07*size*(1-i/20);return [0,.37*size+Math.sin(t)*r,.1*size+Math.cos(t)*r]}),.009*size,{sides:5,up:[1,0,0]})
    k.rod([[0,.52*size,arm*size],[0,.3*size,arm*size]],.008*size,{sides:4})
    k.place([0,0,arm*size],seed,b=>lanternBody(b,-.32*size,{size,seed}))
  })
}
// Bare stems of an old climber on a wall, from the ground at x, up to the given height. avoid: openings.
export function climber(kit,x,{height=6,spread=1.5,avoid=[],seed=1,from=0,z=.03,thick=.045,left=-1e9,right=1e9}={}){
  const roll=dice(seed),free=(a,b)=>b>from-.05&&a>left&&a<right&&!avoid.some(o=>inside(o,a,b,.34))
  let budget=260
  const grow=(a,b,angle,r,length,depth)=>{
    const line=[[a,b,z+r]],way=.11
    let wind=roll()*20,kids=[]
    for(let s=0;s<length&&budget>0;s+=way){
      wind+=.35
      let turn=angle+.5*noise(wind,seed)+.22*noise(wind*3.1,seed+5)
      // It bends round windows and keeps to its own part of the wall.
      for(const t of [0,.5,-.5,1,-1,1.6,-1.6]){const p=a+Math.sin(turn+t)*way,q=b+Math.cos(turn+t)*way;if(free(p,q)&&q<height){turn+=t;break}if(t===-1.6)s=1e9}
      if(s>1e8)break
      a+=Math.sin(turn)*way;b+=Math.cos(turn)*way;angle+=(turn-angle)*.25-angle*.02
      line.push([a,b,z+r*(1-s/length*.7)+.012*noise(wind*2,3)])
      if(depth<4&&roll()<(depth?.16:.2))kids.push([a,b,angle+(roll()<.5?-1:1)*roll.in(.5,1.15),r*roll.in(.42,.66)*(1-s/length*.5),length*roll.in(.25,.55)*(1-s/length*.4),depth+1])
    }
    if(line.length<3)return
    budget--
    kit.use('bark',roll.in(-.6,.6));kit.rod(line,t=>r*(1-.72*t)*(1+.18*noise(t*length*3,seed)),{sides:r>.018?7:5,up:[0,0,1]})
    // Snow in the crooks and on level stems.
    kit.use('snow')
    for(let i=1;i<line.length-1;i++){const p=line[i],q=line[i+1],l=Math.abs(q[0]-p[0]);if(l>way*.62&&noise(i*.7,seed+depth)>.05)kit.rod([[p[0],p[1]+r*.8,p[2]+.004],[q[0],q[1]+r*.8,q[2]+.004]],Math.max(.006,r*.72),{sides:5})}
    for(const kid of kids)grow(...kid)
  }
  for(let i=0;i<3;i++)grow(x+i*.09,from,roll.in(-.25,.25)*spread,thick*roll.in(.7,1.1),height*roll.in(.8,1.1),0)
}
