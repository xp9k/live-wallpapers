// The frame of the picture: a broken pier on the left, a taller one on the right, a lantern on each,
// two stone gargoyles on plinths beside them.
import {Kit,TAU,clamp,dice,fbm,mix,noise,smooth} from './kit.js'
import {piers,statues} from './plan.js'
import {profiles} from './masonry.js'
import {cap,coat,icicles,ledge,ledgeLine,swell} from './snow.js'
import {climber,wallLantern} from './things.js'
import {behind,dressed,mortar} from './dressed.js'
import {gargoyle} from './gargoyle.js'

export function frame(lamps){
  const kit=new Kit(.0042)
  pier(piers[0][0],piers[0][1],.5,4.5,{seed:1,broken:true})
  pier(piers[1][0],piers[1][1],.5,6.3,{seed:2})
  for(const [i,[x,z]] of statues.entries()){
    const side=i?-1:1                                     // the way they look: to the middle
    plinth(x,z,i)
    kit.place([x-side*.03,1.29,z],side>0?-.1:Math.PI+.1,k=>gargoyle(k,{kind:i?'brooder':'howler',look:side*(i?.62:.5),near:side,seed:i+1,turn:-side*.1}))
  }
  return kit

  // A lantern on the side of a pier, over the gargoyle. It hangs a little in front of it, so that the side we see is lit.
  function lampOn(x,z,h,s,seed){
    const a=x+s*(h+.005),b=x+s*(h+.06)
    kit.place([x+s*h,3.12,z],s*Math.PI/2,k=>wallLantern(k,0,0,.01,{size:1.3,arm:.4,seed}))
    cap(kit,Math.min(a,b),z-.06,Math.max(a,b),z+.06,3.93,{thick:.05,seed:seed+1,over:.005})
    lamps.push({at:[x+s*(h+.43),2.98,z],colour:[1,.6,.25],power:3.4,radius:.17,kind:'lantern',plate:'front'})
  }
  // Weathered blocks, corners chipped, on a foot with a moulding. Four stones make a course.
  function pier(x,z,h,top,{seed,broken=false}){
    const roll=dice(seed*131),s=x<0?1:-1,cell=.012,hand=s>0?'r':'l'                                  // s: the side of the courtyard
    const block=(x0,y0,z0,x1,y1,z1,o={})=>dressed(kit,x0+.0065,y0+.0065,z0+.003,x1-.0065,y1-.0065,z1-.003,{seed:roll()*40,margin:roll()<.62?roll.in(.024,.038):0,boss:roll.in(.005,.014),round:roll.in(.004,.009),chips:2+Math.floor(roll()*4),big:roll.in(.015,.045),rough:roll.in(.002,.005),faces:'n'+hand,coarse:'t',...o})
    // How high each quarter of the broken pier still stands: [outer, inner] in front, the same behind.
    const left=broken?[[top,top-.62],[top+.36,top-.22]]:[[top,top],[top,top]],full=broken?top-.95:top
    kit.use('rubble',-.9);kit.box(x-h+.04,-.2,z-h+.04,x+h-.04,full,z+h-.04,0,'b')
    for(const [a,b] of [[-1,0],[0,1]])for(const [c,d] of [[-1,0],[0,1]])block(x+a*(h+.11),-.3,z+c*(h+.11),x+b*(h+.11),.38,z+d*(h+.11),{faces:'n'+hand,margin:.034,boss:.012,chips:6,big:.06})
    const way=[[x-h,z+h],[x+h,z+h],[x+h,z-h],[x-h,z-h]]
    mortar(kit,h*2-.05,.5,full,(a,b,deep)=>[x-h+.025+a,b,z+h-deep],{seed});mortar(kit,h*2-.05,.5,full,(a,b,deep)=>[x+s*(h-deep),b,z+h-.025-a],{seed:seed+9,flip:s<0})
    behind(kit,x-h-.095,-.29,z-h-.095,x+h+.095,.36,z+h+.095)
    kit.use('trim',.1);kit.moulding([[.11,0],[.1,.04],[.04,.09],[.02,.14],[0,.15]],way,.38,{closed:true})
    const ends=[[0,0],[0,0]]
    for(let y=.53,n=0;y<top+(broken?.4:-.05);n++){
      let t=roll()<.3?roll.in(.17,.22):roll.in(.23,.34);if(!broken&&top-y-t<.15)t=top-y
      for(let row=0;row<2;row++)for(let side=0;side<2;side++){             // row 0: near to us; side 0: outer
        if(y+t>left[row][side]+.12){continue}
        const cut=((n+row)%2?.34:-.34)*h*roll.in(.8,1.15),deep=(n%2?.2:-.2)*h,e=()=>roll.in(-.009,.009)
        const outer=[-s*h+e(),s*cut],inner=[s*cut,s*h+e()],[p,q]=side?inner:outer,near=[deep,h+e()],back=[-h,deep],[c,d]=row?back:near,high=y+t>left[row][side]-.5
        block(x+Math.min(p,q),y,z+c,x+Math.max(p,q),y+t,z+d,broken&&high?{faces:'n'+hand+'t',coarse:'b'+(s>0?'l':'r'),chips:11,big:.10,rough:.008,margin:0}:{faces:row?hand:side?'n'+hand:'n',coarse:'t'})
        ends[row][side]=y+t
      }
      y+=t
    }
    // What fills the pier behind the upper joints, a little lower than the stones round it.
    kit.use('rubble',-1);for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const y=Math.min(...[0,1].filter(r=>j?r===(j>0?0:1):true).flatMap(r=>[0,1].filter(q=>i?q===(i*s>0?1:0):true).map(q=>ends[r][q])))-.05
      if(y>full-.2)kit.box(x+(i<0?-h+.035:i?.2:-.205),full-.2,z+(j<0?-h+.035:j?.12:-.125),x+(i<0?-.2:i?h-.035:.205),y,z+(j<0?-.12:j?h-.035:.125))
    }
    lampOn(x,z+(broken?.04:.24),h,s,broken?2:5)
    const round=[way[2],way[3],way[0],way[1],way[2]]                                              // begins at the back
    ledgeLine(kit,round,.5,{depth:.1,thick:.07,seed:seed+2,gaps:-.2,bank:1.8,soft:true,cell:.012})
    // The foot carries snow too.
    for(const [a,b] of [[[x-h-.11,z+h+.02],[x+h+.11,z+h+.02]],s>0?[[x+h+.02,z+h],[x+h+.02,z-h]]:[[x-h-.02,z-h],[x-h-.02,z+h]]])ledgeLine(kit,[a,b],.385,{depth:.1,thick:.05,seed:seed+4,gaps:-.1,soft:true,cell:.012})
    if(broken){
      // Rubble of the core and loose stones on the ragged top, snow on all of it.
      for(let row=0;row<2;row++)for(let side=0;side<2;side++){
        const y=ends[row][side],m=x+(side?s:-s)*h*.5,c=z+(row?-1:1)*h*.5,w=h*.46
        for(let i=0;i<5;i++){const a=m+roll.in(-.7,.7)*w,b=c+roll.in(-.7,.7)*w,l=roll.in(.06,.14),u=roll.in(.06,.17);kit.use('rubble',roll.in(-1,1));kit.stone(a-l,y-.09,b-l*.8,a+l,y+u,b+l*.8,{round:.05,rough:.02,grain:9,seed:roll()*50,chip:.08,cell,without:'b'})}
        cap(kit,m-w,c-w,m+w,c+w,y-.01,{thick:roll.in(.1,.16),seed:roll()*20,rough:.5,over:.0})
        icicles(kit,[m-w,y-.02,c+w],[m+w,y-.02,c+w],{long:.22,step:.05,seed:seed+row*3+side,share:.35})
      }
    }else{
      // Neck, cornice, a low block and a stone ball in snow.
      kit.use('trim',.1);kit.moulding(profiles.string(.07),way,top-.5,{closed:true});kit.moulding(profiles.cornice(.17),way,top-.02,{closed:true})
      ledgeLine(kit,round,top-.447,{depth:.07,thick:.06,seed:7,gaps:.1,soft:true,cell:.012})
      const q=h+.13;dressed(kit,x-q,top+.18,z-q,x+q,top+.32,z+q,{seed:3,margin:0,round:.012,chips:7,big:.05,faces:'n'+hand,coarse:'t'});cap(kit,x-q+.01,z-q+.01,x+q-.01,z+q-.01,top+.32,{thick:.18,seed:8,over:.02})
      const ball=.19,mid=top+.32+.5
      kit.place([x,0,z],0,k=>{k.use('trim');k.lathe([[.21,top+.3],[.21,top+.4],[.13,top+.45],[.085,top+.52],[.11,top+.56],[.14,top+.59]],{sides:40})
        k.net(56,34,(u,v)=>{const a=u*TAU,b=(v-.5)*Math.PI,r=ball+.006*fbm(Math.sin(a)*Math.cos(b)*5,Math.sin(b)*5,Math.cos(a)*Math.cos(b)*5+.3,3);return [Math.sin(a)*Math.cos(b)*r,mid-.08+Math.sin(b)*r,Math.cos(a)*Math.cos(b)*r]},{round:true})
        coat(k,64,30,(u,v)=>{const a=u*TAU,b=mix(.2,Math.PI/2,v);return [Math.sin(a)*Math.cos(b)*ball,mid-.08+Math.sin(b)*ball,Math.cos(a)*Math.cos(b)*ball]},(u,v)=>{const a=u*TAU,f=v*1.6-.25+.3*noise(Math.sin(a)*2,Math.cos(a)*2,.5);return f<=0?f*.2:.085*swell(f/.6)},{round:true,up:.9})})
      icicles(kit,[x-q,top+.19,z+q],[x+q,top+.19,z+q],{long:.3,step:.05,seed:6,share:.55});icicles(kit,[x+s*q,top+.19,z-q],[x+s*q,top+.19,z+q],{long:.28,step:.05,seed:9,share:.5})
      climber(kit.use('bark'),x-h*.2,{height:4.4,spread:.5,seed:5,left:x-h,right:x+h,z:z+h+.01,thick:.028})
    }
  }
  function plinth(x,z,i){
    const w=.86,d=.42,roll=dice(i*7+3),hand=i?'l':'r',way=[[x-w,z+d],[x+w,z+d],[x+w,z-d],[x-w,z-d]]
    // One course of n stones, by e wider than the plinth.
    const course=(n,e,y0,y1,o)=>{for(let c=0;c<n;c++)dressed(kit,mix(x-w-e,x+w+e,c/n)+.004,y0,z-d-e,mix(x-w-e,x+w+e,(c+1)/n)-.004,y1,z+d+e,{seed:c+i*5+y0*9+7,round:.006,rough:.003,faces:'n'+((i?c===0:c===n-1)?hand:''),coarse:'t',...o})}
    kit.use('rubble',-1);kit.box(x-w+.02,0,z-d+.02,x+w-.02,1.1,z+d-.02,0,'btf');behind(kit,x-w-.085,-.245,z-d-.085,x+w+.085,.23,z+d+.085)
    course(2,.1,-.25,.24,{margin:.036,boss:.012,chips:6,big:.06})
    kit.use('trim');kit.moulding([[.1,0],[.09,.04],[.03,.09],[0,.13]],way,.24,{closed:true})
    course(3,0,.36,.93,{margin:.042,boss:.012,chips:5,big:.035})
    kit.use('trim',.1);kit.moulding([[0,0],[.02,.0],[.03,.04],[.07,.08],[.1,.1]],way,.92,{closed:true})
    course(2,.1,1.02,1.17,{margin:0,round:.01,chips:6,big:.04,coarse:'tb'})
    // Snow lies round the block of the gargoyle, thinner under it.
    cap(kit,x-w-.1,z-d-.1,x+w+.1,z+d+.1,1.165,{thick:.062,over:.015,rough:.5,seed:i*4+2,cell:.016})
    icicles(kit,[x-w,1.02,z+d+.1],[x+w,1.02,z+d+.1],{long:.2,step:.045,seed:i+3,share:.5})
    ledgeLine(kit,[way[2],way[3],way[0],way[1],way[2]],.33,{depth:.1,thick:.06,seed:i+9,gaps:-.3,bank:1.7,soft:true,cell:.012})
  }
}
