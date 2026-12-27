// Roofs: copper sheets with standing seams, snow that has partly slid off, dormers, chimneys.
import {add,clamp,dice,fbm,mix,noise,smooth,sub,unit,cross} from './kit.js'
import {cap,coat,icicles,ledge,swell} from './snow.js'
import {bar,dressing,glazing,opening,pile,rim,frameWork,wall} from './masonry.js'

// A slope: o is its lower left corner seen from outside, right and up are vectors to the other corners.
// seams: distance of the ribs. snow: 0..1, how much of it is covered, thick: metres.
export function slope(kit,o,right,up,{seams=.55,snow=.8,thick=.2,seed=1,over=.12,cell=kit.px*3.2,ice=.6,left=1,rightEnd=1,sheet=1.7,top=1,streak=2.6,marks=[],butt=.42,heap=.7}={}){
  const roll=dice(seed),w=Math.hypot(...right),h=Math.hypot(...up),x=unit(right),y=unit(up),n=unit(cross(x,y))
  const at=(a,b,c=0)=>[o[0]+x[0]*a+y[0]*b+n[0]*c,o[1]+x[1]*a+y[1]*b+n[1]*c,o[2]+x[2]*a+y[2]*b+n[2]*c]
  const count=Math.max(1,Math.round(w/seams)),s=w/count
  for(let i=0;i<count;i++){
    // Sheets of a strip, their cross seams do not meet.
    let b=0,k=0
    while(b<h-.01){
      let l=k?sheet:sheet*roll.in(.35,1);if(h-b-l<.3)l=h-b
      kit.use('copper',roll.in(-1,1)*(roll()<.25?1:.5))
      const q=[at(i*s,b,.012),at((i+1)*s,b,.012),at((i+1)*s,b+l),at(i*s,b+l)];kit.poly(q)
      kit.poly([at(i*s,b,-.01),at((i+1)*s,b,-.01),q[1],q[0]])
      b+=l;k++
    }
  }
  kit.use('copper',.25)
  const r=.016,t=.045
  for(let i=0;i<=count;i++){const a=clamp(i*s,r,w-r),q=(a,b,c)=>at(a,b,c)
    kit.poly([q(a-r,0,0),q(a-r,h,0),q(a-r,h,t),q(a-r,0,t)].reverse());kit.poly([q(a+r,0,0),q(a+r,h,0),q(a+r,h,t),q(a+r,0,t)]);kit.poly([q(a-r,0,t),q(a+r,0,t),q(a+r,h,t),q(a-r,h,t)]);kit.poly([q(a-r,0,0),q(a+r,0,0),q(a+r,0,t),q(a-r,0,t)])}
  // The eave has a rolled edge.
  kit.rod([at(0,0,0),at(w,0,0)],.04,{sides:7})
  if(snow<=0)return
  const field=(a,b)=>{
    const long=fbm(a*.42/seams*.55+seed*3.1,b*.16*2.6/streak+seed,.5,3),near=fbm(a*1.9+seed,b*1.1+seed*2,.5,3)
    let f=(snow-.5)*2.1+long*2.5+near*.5+.5*smooth(h*.35,0,b)-.4*smooth(h*.86,h,b)*top
    // Warm chimneys and dormers have melted the snow round them: [along, up, radius].
    for(const [p,q,r] of marks)f-=1.7*smooth(r*1.35,r*.6,Math.hypot(a-p,(b-q)*.8)+.18*noise(a*3+seed,b*3))
    return f
  }
  // Where the roof meets a wall the sheet runs on into it.
  const l=left?0:-butt,m=w+(rightEnd?0:butt)-l,rows=Math.max(4,Math.round((h+over)/cell))
  coat(kit,m/cell,rows,(u,v)=>v===0?at(l+u*m,-over+.1,-.05):at(l+u*m,(v-1/rows)*(h+over)*rows/(rows-1)-over,.01),(u,v)=>{
    if(v===0)return .001
    const a=l+u*m,b=(v-1/rows)*(h+over)*rows/(rows-1),side=Math.min(left?a:9,rightEnd?w-a:9),e=thick*1.15,corner=Math.max(left?0:smooth(.95,.25,a),rightEnd?0:smooth(.95,.25,w-a)),f=field(a,b)+1.5*corner
    if(f<=0)return f*.2
    // Thin and wind-worn above, heaped up at the eave, broken edges where a sheet has slid.
    const lump=1+.42*noise(a*.8+seed,b*.7)+.2*noise(a*2.3+seed,b*2.1)+.08*noise(a*6.1,b*5.7+seed),bank=(left?0:heap*smooth(.9,0,a))+(rightEnd?0:heap*smooth(.9,0,w-a))
    return thick*lump*(.62+.5*clamp(f*.6))*swell(f/.24)*swell((b+.02)/e)*swell(side/(e*.7)+.02)*(1+.75*smooth(h*.24,0,b)+bank)
  },{up:.15})
  if(ice){
    // Icicles where the snow reaches the eave.
    for(let a=0;a<w;a+=.5)if(field(a+.25,.1)>.05)icicles(kit,at(a,-over*.7,.02),at(Math.min(w,a+.5),-over*.7,.02),{long:ice,seed:seed+a*3.1,step:Math.max(.07,kit.px*3)})
  }
}
// A chimney with a moulded head and pots.
export function chimney(kit,x,y0,z,y1,{w=.95,d=.7,pots=2,seed=1}={}){
  pile(kit,x,z,w,d,y0,y1,{seed,course:kit.px<.025?[.14,.22]:[.24,.34]})
  kit.use('trim',.1);kit.box(x-w/2-.07,y1,z-d/2-.07,x+w/2+.07,y1+.1,z+d/2+.07,.02);kit.box(x-w/2-.13,y1+.1,z-d/2-.13,x+w/2+.13,y1+.24,z+d/2+.13,.03)
  for(let i=0;i<pots;i++){const a=x+((i+.5)/pots-.5)*w*.86
    kit.place([a,y1+.24,z],0,k=>{k.use('rubble',.5);k.lathe([[.15,0],[.16,.06],[.12,.12],[.105,.42],[.14,.46],[.14,.54],[.09,.54],[.085,.3]],{sides:12})})}
  cap(kit,x-w/2-.13,z-d/2-.13,x+w/2+.13,z+d/2+.13,y1+.24,{thick:.13,seed})
}
// A dormer with a lit window: middle of its foot at x, y, z = its front; it runs back into the roof.
export function dormer(kit,x,y,z,{w=1.1,h=1.15,deep=2.2,pitch=1.15,seed=1,snow=.85}={}){
  const roll=dice(seed),a=w/2,top=y+h,peak=top+a*pitch
  kit.place([x,0,z],0,k=>{
    const o=opening(0,y+.2,a*.5,y+h*.62)
    wall(k,{x0:-a,x1:a,y0:y,y1:peak,course:kit.px<.025?[.12,.2]:[.24,.34],length:kit.px<.025?[.16,.4]:[.3,.6],limit:(p,q)=>{const m=q<=top?a:Math.max(.02,(peak-(p+q)/2)/pitch);return [-m,m]},openings:[o],rimWidth:.13,seed,age:.5})
    dressing(k,o,{width:.13,proud:.025,course:.2,wedge:.13,seed,keyRise:.04})
    frameWork(k,o,[[-.05,-.16],[-.04,-.1],[0,-.06],[0,.02]],{n:14})
    glazing(k,o,-.13,{pane:.16,seed,diamond:false})
    k.use('oak');bar(k,[[0,o.foot],[0,o.top]],.05,.05,-.13);bar(k,[[-o.half,mix(o.foot,o.spring,.6)],[o.half,mix(o.foot,o.spring,.6)]],.04,.05,-.13)
    for(const s of [-1,1]){k.use('lead',.2);const q=[[s*a,y,0],[s*a,y,-deep],[s*a,top,-deep],[s*a,top,0]];k.poly(s>0?q:q.reverse())}
    k.use('trim');k.box(-a-.04,y-.02,-.05,a+.04,y+.1,.1,.02)
    // Two little slopes that overhang on all sides.
    const e=.16,f=.18,l=(a+e)*Math.hypot(1,pitch),low=top-e*pitch
    k.slab([[-deep,0],[f,0],[f,.09],[-deep,.09]].map(([p,q])=>[p,q]),-.001,.001)
    slope(k,[-a-e,low,-deep],[0,0,deep+f],[a+e,(a+e)*pitch,0],{seams:.42,snow,thick:.15,seed:seed+3,over:.05,ice:.22,sheet:1.2})
    slope(k,[a+e,low,f],[0,0,-deep-f],[-a-e,(a+e)*pitch,0],{seams:.42,snow,thick:.15,seed:seed+5,over:.05,ice:.22,sheet:1.2})
    k.use('trim');for(const s of [-1,1])k.place([0,peak+.02,f-.05],0,q=>q.poly((s>0?[[0,-.14,0],[a+e,-(a+e)*pitch-.14,0],[a+e,-(a+e)*pitch,0],[0,0,0]]:[[0,0,0],[-a-e,-(a+e)*pitch,0],[-a-e,-(a+e)*pitch-.14,0],[0,-.14,0]])))
  })
}
