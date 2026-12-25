import {view} from './layout.js'
import {height,rock,normal} from './terrain.js'
import {random,noise,smooth,mix} from './noise.js'

// Where everything on the reef grows. One list for all the parts, so that nothing stands in anything else.
// kind, u: place across the 16:9 picture, s: distance, r: radius, h: height in metres, tone: 0..1 colour within the kind.
const heroes=[
  // The right bank: the red fan under the ledge of the great table.
  ['fan',.872,3.5,.72,1.3,.1],['table',.935,4.6,1.15,.7,.35],['staghorn',.735,3.15,.4,.5,.12],['tree',.945,2.35,.36,.62,.15],
  ['staghorn',.585,2.75,.34,.42,.2],['boulder',.80,2.62,.27,.24,.4],['anemone',.93,2.02,.2,.17,.7],['anemone',.695,3.75,.27,.22,.3],
  ['table',.655,5.6,.62,.42,.6],['leaf',.86,2.5,.24,.2,.5],['tree',.80,4.3,.26,.46,.6],['brain',.62,4.7,.36,.33,.5],['tubes',.905,5.2,.3,.62,.3],
  ['whip',.99,4.0,.4,1.1,.4],['feather',.79,3.35,.16,.2,.2],['staghorn',.88,6.3,.62,.62,.7],
  // The left bank.
  ['table',.085,3.45,.74,.52,.2],['staghorn',.035,2.35,.33,.4,.45],['tree',.175,2.75,.23,.36,.8],['table',.075,2.0,.34,.2,.8],
  ['staghorn',.275,4.1,.4,.42,.9],['brain',.205,3.35,.27,.25,.2],['cluster',.255,3.2,.17,.19,.3],['sponge',.05,4.6,.34,.62,.4],
  ['fan',.155,5.3,.5,.85,.75],['leather',.29,5.1,.36,.32,.4],['cluster',.30,3.55,.16,.18,.7],['boulder',.0,3.0,.42,.38,.6],['leaf',.215,5.6,.5,.4,.3],
  ['whip',.03,5.6,.5,1.2,.8],['cluster',.02,2.05,.14,.15,.9],
  // On the sand of the channel.
  ['boulder',.385,6.4,.34,.27,.7],['cluster',.41,6.15,.16,.17,.5],['brain',.515,8.6,.5,.42,.8]
]
// What grows between them: share of the kind, radius from .. to, height by radius.
const wild={staghorn:[1.5,.14,.5,.95],cluster:[2.6,.07,.2,1.05],table:[.9,.2,.75,.55],boulder:[1.5,.1,.6,.8],brain:[.9,.1,.45,.85],leaf:[1.1,.12,.5,.75],
  tree:[.9,.1,.3,1.6],fan:[.35,.2,.6,1.7],whip:[.3,.15,.45,2.4],anemone:[.35,.1,.25,.8],leather:[.8,.12,.4,.8],sponge:[.3,.12,.35,1.6],tubes:[.5,.08,.26,1.9],feather:[.45,.08,.16,1.2]}
const kinds=Object.keys(wild)
// More of a kind in some places than in others: colonies stand in groups.
const taste=(k,x,z)=>Math.max(.03,.5+.95*noise(x*.55+k*17.3,z*.55-k*9.1))**2

export function plant(){
  const rand=random(1907),spots=[]
  function add(kind,x,z,r,h,tone,hero=false){
    const n=normal(x,z,Math.max(.06,r*.5))
    // Wide things sit on the highest ground under them, less a little.
    let y=height(x,z)
    if(kind==='table'||kind==='leaf')y=Math.max(y,height(x-r*.2,z),height(x+r*.2,z),height(x,z-r*.2))-.02
    spots.push({kind,x,y,z,r,h,turn:rand()*6.2832,tone,seed:Math.floor(rand()*1e6),normal:n,hero,s:-z})
  }
  for(const [kind,u,s,r,h,tone] of heroes)add(kind,(u-.5)*view.width*s,-s,r,h,tone,true)
  const free=(x,z,r,kind)=>spots.every(o=>{
    const dx=o.x-x,dz=o.z-z,gap=(kind==='table'||o.kind==='table'?.62:.8)*(o.r+r)
    return dx*dx+dz*dz>gap*gap
  })
  // From the eye outwards, the big ones first: small ones fill the gaps.
  for(const [near,far,tries,least] of [[1.5,8,900,.6],[1.5,8,2600,0],[8,15,1500,.45],[8,15,1700,0],[15,30,2200,.5]]){
    for(let i=0;i<tries;i++){
      const s=mix(near,far,Math.sqrt(rand())),x=(rand()-.5)*(view.width*s+2.4)*1.06,z=-s
      const on=rock(x,z),pick=rand(),big=rand(),tone=rand()
      if(on<.75||rand()>.45+.6*smooth(-.5,.5,noise(x*.7+4,z*.7)))continue
      const weights=kinds.map((kind,k)=>wild[kind][0]*taste(k,x,z)),sum=weights.reduce((a,b)=>a+b)
      let rest=pick*sum,k=0
      while((rest-=weights[k])>0&&k<kinds.length-1)k++
      const kind=kinds[k],[,small,large,tall]=wild[kind],n=normal(x,z)
      if(least&&big<least)continue
      // Only small things right before the eye; heads of coral seldom hang on walls.
      const r=mix(small,large,big**1.7)*mix(.55,1,smooth(1.6,4,s))
      if(n[1]<.45&&!['fan','leather','cluster','leaf','feather'].includes(kind))continue
      if(!free(x,z,r,kind))continue
      add(kind,x,z,r,r*tall*(.8+.4*tone),tone)
    }
  }
  spots.sort((a,b)=>a.s-b.s)
  // What fish keep away from.
  const obstacles=spots.filter(o=>o.r>.18&&o.s<16).map(({x,y,z,r,h})=>({x,y:y+h*.5,z,rx:r,ry:h*.6,rz:r}))
  return {spots,obstacles}
}
