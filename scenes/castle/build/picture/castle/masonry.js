// Stone work: walls of single blocks, arches, windows with tracery, columns, buttresses.
// A wall lies on the plane x, y with its face at z = 0 and the outside towards +z.
import {TAU,add,clamp,dice,fbm,mix,noise,smooth} from './kit.js'

// An opening. x: its middle, foot: sill or floor, half: half of its width, spring: where the head begins.
// head: 'round', 'flat' or 'circle' (then spring is the middle of the circle).
export const opening=(x,foot,half,spring,head='round')=>({x,foot,half,spring,head,top:head==='flat'?spring:spring+half})
// Half of its width at the height y, the outline moved out by e.
export function chord(o,y,e=0){
  if(o.head==='circle'){const r=o.half+e,d=y-o.spring;return Math.abs(d)<r?Math.sqrt(r*r-d*d):0}
  if(y<o.foot-e*.2)return 0
  if(y<=o.spring)return o.half+e
  if(o.head==='flat')return y<o.spring+e?o.half+e:0
  const d=y-o.spring,r=o.half+e
  return d<r?Math.sqrt(r*r-d*d):0
}
export const inside=(o,x,y,e=0)=>(o.head==='circle'||y>=o.foot-e)&&Math.abs(x-o.x)<chord(o,Math.max(y,o.head==='circle'?-1e9:o.foot),e)
// Its outline from the left foot over the head to the right foot: frames for sweep(), a points away from the opening.
export function rim(o,{n=24,z=0,foot=o.foot,e=0}={}){
  const frame=(x,y,a,b)=>({o:[x+a*e,y+b*e,z],a:[a,b,0],b:[0,0,1]}),list=[]
  if(o.head==='circle'){for(let i=0;i<=n;i++){const t=-i/n*TAU;list.push(frame(o.x+Math.cos(t)*o.half,o.spring+Math.sin(t)*o.half,Math.cos(t),Math.sin(t)))}return list}
  if(foot<o.spring)list.push(frame(o.x-o.half,foot,-1,0))
  for(let i=0;i<=n;i++){const t=Math.PI*(1-i/n);list.push(frame(o.x+Math.cos(t)*o.half,o.spring+Math.sin(t)*o.half,Math.cos(t),Math.sin(t)))}
  if(foot<o.spring)list.push(frame(o.x+o.half,foot,1,0))
  return list
}
// Mouldings round an opening: profile [[outwards,out of the wall],...] from the deepest inside point to the outer one.
export function frameWork(kit,o,profile,{n=24,foot=o.foot,z=0}={}){
  if(o.head!=='flat')return kit.sweep(profile,rim(o,{n,foot,z}),{closed:o.head==='circle'})
  const f=(x,y,a,b)=>({o:[x,y,z],a:[a,b,0],b:[0,0,1]}),l=o.x-o.half,r=o.x+o.half
  kit.sweep(profile,[f(l,foot,-1,0),f(l,o.spring,-1,1)]);kit.sweep(profile,[f(l,o.spring,-1,1),f(r,o.spring,1,1)]);kit.sweep(profile,[f(r,o.spring,1,1),f(r,foot,1,0)])
}

// One block of an old wall: round worn edges, a face that is not flat. core: how deep its joints are.
export function ashlar(kit,x0,y0,x1,y1,front,core,{seed=0,round=.022,rough=.006,hollow=0,lean=[0,0],chips=1}={}){
  const w=x1-x0,h=y1-y0,r=Math.min(round,w/3,h/3),row=(l,step)=>{const n=Math.max(1,Math.round((l-2*r)/step)),list=[0,r*.35,r];for(let i=1;i<n;i++)list.push(r+(l-2*r)*i/n);list.push(l-r,l-r*.35,l);return list}
  const X=row(w,Math.max(.13,kit.px*9)),Y=row(h,Math.max(.12,kit.px*9)),a=seed*3.7,b=seed*1.9
  kit.net(X.length-1,Y.length-1,(u,v)=>{
    const p=X[Math.round(u*(X.length-1))],q=Y[Math.round(v*(Y.length-1))],cx=(p-w/2)/w*2,cy=(q-h/2)/h*2
    // The outline is not straight, corners have lost pieces.
    const e=.0075*noise(p*7+a,q*7+b,.5),c=chips*.05*smooth(.25,.8,noise(p*3.1+a+9,q*3.1+b,.5))*smooth(.55,1,Math.max(Math.abs(cx),Math.abs(cy)))
    const x=x0+w/2+(p-w/2)*(1-2*Math.max(0,c+e)/w),y=y0+h/2+(q-h/2)*(1-2*Math.max(0,c+e)/h)
    const dx=Math.min(p,w-p),dy=Math.min(q,h-q),R=r*1.5,d=dx<R&&dy<R?R-Math.hypot(R-dx,R-dy):Math.min(dx,dy),s=d<=0?0:d>=r?1:Math.sqrt(d/r*(2-d/r))
    const face=front+rough*fbm(p*5+a,q*5+b,.5,2)-hollow*(1-cx*cx)*(1-cy*cy)+lean[0]*cx+lean[1]*cy-c*.5
    return [x,y,mix(-core-.004,face,s)]
  })
}
// Courses of blocks, no two alike. limit(y0,y1): [left, right] end of a course where the wall is not a rectangle.
// Old walls: thin and thick courses, some stones stand back, some have lost a corner, one is new, one is gone.
export function wall(kit,{x0=0,x1,y0=0,y1,limit,openings=[],course=[.15,.32],length=[.22,.78],seed=1,proud=.014,bevel=.012,skin='limestone',rimWidth=.3,age=1,core=.035,lift,dust=.05,plain=false}){
  const roll=dice(seed),gap=Math.max(.004,kit.px*.26),fine=kit.px<.025&&!plain
  for(let y=y0;y<y1-.01;){
    let h=roll()<.3?roll.in(course[0],mix(course[0],course[1],.35)):roll.in(mix(course[0],course[1],.35),course[1])
    if(y1-y-h<course[0]*.8)h=y1-y
    const m=y+h/2,[a,b]=limit?limit(y,y+h):[x0,x1],holes=[]
    for(const o of openings){const c=Math.max(chord(o,m,(o.rim??rimWidth)*.45),chord(o,y+h*.08,-.02),o.head==='circle'?chord(o,y+h*.92,-.02):0);if(c>0)holes.push([o.x-c,o.x+c])}
    holes.sort((p,q)=>p[0]-q[0])
    let l=a
    for(const [p,q] of [...holes,[b,b]]){if(p-l>.03)row(l,Math.min(p,b),y,h);l=Math.max(l,q)}
    y+=h
  }
  function row(l,r,y,h){
    kit.use('rubble',-.8)
    const bend=kit.bend?Math.max(1,Math.ceil((r-l)/.5)):1
    for(let i=0;i<bend;i++){const p=mix(l,r,i/bend),q=mix(l,r,(i+1)/bend);kit.poly([[p,y,-core],[q,y,-core],[q,y+h,-core],[p,y+h,-core]])}
    for(let x=l;x<r-.01;){
      let w=(x===l?roll.in(length[0]*.7,length[1]):roll.in(...length))*clamp(h/mix(...course,.5),.75,1.3)
      if(r-x-w<length[0]*.7)w=r-x
      // Now and then two thin stones in the place of a thick one.
      if(h>course[1]*.8&&roll()<.13){const k=h*roll.in(.38,.62);block(x,y,w,k);block(x,y+k,w,h-k)}else block(x,y,w,h)
      x+=w
    }
  }
  function block(x,y,w,h){
    // Damp and dust draw wide patches over the wall, single stones differ.
    let tone=roll.in(-1,1)*(roll()<.2?1.05:.5)+.45*fbm(x*.35+seed,y*.3,.5,2),front=roll.in(-proud,proud)+(lift?lift(x+w/2,y+h/2):0)
    const luck=roll(),e=()=>roll.in(0,gap*.9)
    if(luck<.0013*age&&w<.6){ // gone, snow lies in the hole
      kit.use('rubble',-1.1);kit.poly([[x,y,-core+.002],[x+w,y,-core+.002],[x+w,y+h,-core+.002],[x,y+h,-core+.002]])
      kit.use('snow');kit.poly([[x+.01,y,0],[x+w-.01,y,0],[x+w*.8,y+h*.3,-core+.004],[x+w*.2,y+h*.22,-core+.004]]);return
    }
    const old=luck<.07*age,fresh=luck>1-.022*age
    if(old){front-=roll.in(.01,.024);tone-=.4}
    if(fresh)tone=1.25
    kit.use(skin,tone)
    const X=x+gap+e(),Y=y+gap+e(),R=x+w-gap-e(),T=y+h-gap-e()
    if(fine)ashlar(kit,X,Y,R,T,front,core,{seed:roll()*90,round:fresh?.008:roll.in(.014,.032),rough:fresh?.002:roll.in(.004,.011),hollow:old?roll.in(.008,.02):0,lean:[roll.in(-.006,.006),roll.in(-.005,.007)],chips:fresh?0:age})
    else{
      const out=[[X,Y],[R,Y],[R,T],[X,T]]
      if(roll()<.16*age){ // a corner has gone
        const c=Math.floor(roll()*4),d=roll.in(.05,.13),p=out[c],s=[[1,1],[-1,1],[-1,-1],[1,-1]][c]
        out.splice(c,1,...(c%2?[[p[0]+s[0]*d,p[1]],[p[0],p[1]+s[1]*d*.7]]:[[p[0],p[1]+s[1]*d*.7],[p[0]+s[0]*d,p[1]]]))
      }
      kit.prism(out,-core-.004,front,Math.min(bevel*roll.in(.6,1.5),h/5),[roll.in(-.02,.02),roll.in(-.026,.026)])
    }
    // Snow that the wind has left on its upper edge.
    if(fine&&!kit.bend&&roll()<dust&&w>.3){
      const a=X+(R-X)*roll.in(0,.4),b=a+(R-a)*roll.in(.4,.95),n=Math.max(3,Math.round((b-a)/.07)),q=roll()*50
      kit.use('snow');kit.net(n,3,(u,v)=>{const s=Math.sin(Math.PI*u)**.6,k=.024*s*(1+.5*noise(u*n*.6+q,2.5));return [mix(a,b,u),T-.004+k*[-.5,.5,1.15,1.5][Math.round(v*3)],front+k*[.0,.75,.35,-.9][Math.round(v*3)]]})
    }
  }
}
// Upright stones at both sides of an opening, long and short in turn, and a ring of wedges over it.
export function dressing(kit,o,{width=.3,proud=.035,back=-.12,seed=1,key=true,skin='trim',course=.36,foot=o.foot,wedge=.24,keyRise=.09}={}){
  const roll=dice(seed),gap=Math.max(.004,kit.px*.22)
  const put=(outline,out,tone)=>{
    kit.use(skin,tone)
    if(roll()<.22){const c=Math.floor(roll()*outline.length),n=outline.length,p=outline[c],a=outline[(c+n-1)%n],b=outline[(c+1)%n],k=(q,d)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),t=Math.min(.4,d/l);return [mix(p[0],q[0],t),mix(p[1],q[1],t)]};outline.splice(c,1,k(a,roll.in(.02,.07)),k(b,roll.in(.02,.07)))}
    kit.prism(outline,back,out+roll.in(-.006,.006),.014+roll.in(0,.01),[roll.in(-.02,.02),roll.in(-.02,.02)])
  }
  if(o.head!=='circle')for(const side of [-1,1]){
    const n=Math.max(1,Math.round((o.spring-foot)/course)),h=(o.spring-foot)/n
    for(let i=0;i<n;i++){
      const w=width*((i+(side>0?1:0))%2?1.45:1)*roll.in(.94,1.06),a=o.x+side*o.half,b=a+side*w,y=foot+i*h
      const l=Math.min(a,b)+(side<0?gap:0),r=Math.max(a,b)-(side>0?gap:0)
      put([[l,y+gap],[r,y+gap],[r,y+h-gap],[l,y+h-gap]],proud+roll.in(-.008,.008),roll.in(-.8,.8))
    }
  }
  if(o.head==='flat'){
    const n=2*Math.floor(o.half*2/.34/2)+1,w=(o.half+width*.8)/n
    for(let i=0;i<n;i++){ // a flat arch of wedges
      const a=-1+2*i/n,b=-1+2*(i+1)/n,p=o.half+width*.8,k=.16
      put([[o.x+a*o.half+gap,o.spring],[o.x+b*o.half-gap,o.spring],[o.x+b*p-gap+b*k*.2,o.spring+width*1.25],[o.x+a*p+gap+a*k*.2,o.spring+width*1.25]],proud+(i===(n-1)/2?.03:0),roll.in(-.8,.8))
    }
    return
  }
  const from=o.head==='circle'?-Math.PI:0,span=Math.PI-from
  let n=Math.max(5,Math.round(span*(o.half+width/2)/wedge));if(o.head!=='circle')n|=1
  for(let i=0;i<n;i++){
    const middle=key&&o.head!=='circle'&&i===(n-1)/2,a=from+span*i/n,b=from+span*(i+1)/n,r=o.half,R=r+width*(middle?1:roll.in(.97,1.03))+(middle?keyRise:0),g=gap/r
    const at=(t,q)=>[o.x+Math.cos(t)*q,o.spring+Math.sin(t)*q]
    put([at(a+g,r),at(a+g*r/R,R),at(b-g*r/R,R),at(b-g,r)],proud+(middle?.035:roll.in(-.006,.006)),roll.in(-.8,.8))
  }
}
// Stones at the outer corner of two walls, x towards +x and z towards +z are outside: the corner stands at (0, 0).
export function quoins(kit,y0,y1,{long=.72,short=.4,course=.36,proud=.03,seed=1,skin='trim',left=false}={}){
  const roll=dice(seed),n=Math.max(1,Math.round((y1-y0)/course)),h=(y1-y0)/n
  for(let i=0;i<n;i++){
    const [a,b]=i%2?[long,short]:[short,long],p=proud+roll.in(-.008,.008),y=y0+i*h
    kit.use(skin,roll.in(-.9,.9))
    const u=a*roll.in(.93,1.07),v=b*roll.in(.93,1.07)
    if(kit.px<.025)kit.stone(left?-p:-u,y+.005,-v,left?u:p,y+h-.005,p,{round:roll.in(.016,.032),rough:.006,grain:6,cell:.15,seed:roll()*60,chip:.03,without:left?'bfr':'bfl'})
    else left?kit.box(-p,y+.004,-v,u,y+h-.004,p,.016,'r'):kit.box(-u,y+.004,-v,p,y+h-.004,p,.016,'')
  }
}
// A solid body of blocks: buttress, pier, chimney. Middle at x, z; w, d: sizes.
export function pile(kit,x,z,w,d,y0,y1,{course=[.2,.34],seed=1,skin='limestone',bevel=.014,wobble=.012,without='b'}={}){
  const roll=dice(seed)
  let turn=0
  for(let y=y0;y<y1-.01;turn++){
    let h=roll.in(...course);if(y1-y-h<course[0]*.7)h=y1-y
    const along=w>=d,size=along?w:d,other=along?d:w,parts=size<.62?1:size<1.25?turn%2?2:size>.95?3:1:Math.round(size/.55)+turn%2
    let at=-size/2
    for(let i=0;i<parts;i++){
      const edge=parts>1&&turn%2===0&&(i===0||i===parts-1)?.7:1,l=size/(parts>2&&turn%2===0?parts-.6:parts)*edge,e=()=>roll.in(-wobble,wobble),end=i===parts-1?size/2:at+l
      kit.use(skin,roll.in(-1,1)*(roll()<.2?1:.55))
      const a=at+(i?.005:e()),b=end-(i<parts-1?.005:e()),p=-other/2+e(),q=other/2+e()
      const [e0,f,e1,n]=along?[x+a,z+p,x+b,z+q]:[x+p,z+a,x+q,z+b]
      if(kit.px<.025)kit.stone(e0,y+.005,f,e1,y+h-.005,n,{round:roll.in(.014,.03),rough:.007,grain:6,cell:.13,seed:roll()*60,chip:.04,without:'bf'})
      else kit.box(e0,y+.004,f,e1,y+h-.004,n,bevel*roll.in(.7,1.6),without)
      at=end
    }
    kit.use('rubble',-.8);kit.box(x-w/2+.03,y,z-d/2+.03,x+w/2-.03,y+h,z+d/2-.03,0,'bt')
    y+=h
  }
}

// ---- windows ---------------------------------------------------------------------------------------
// A stone bar along points of the wall plane.
export function bar(kit,points,width,depth,z,{closed=false,round=false}={}){
  const n=points.length,at=i=>points[closed?(i+n-1)%(n-1):clamp(i,0,n-1)],w=width/2
  const frames=points.map((p,i)=>{
    const a=at(i-1),b=at(i+1),t=l2([b[0]-a[0],b[1]-a[1]]),e=i&&i<n-1||closed?l2([b[0]-p[0],b[1]-p[1]]):t,k=1/Math.max(.35,t[0]*e[0]+t[1]*e[1])
    return {o:[p[0],p[1],z],a:[-t[1]*k,t[0]*k,0],b:[0,0,1]}
  })
  kit.sweep(round?[[-w,0],[-w,depth*.35],[-w*.7,depth*.75],[0,depth],[w*.7,depth*.75],[w,depth*.35],[w,0]]:[[-w,0],[-w,depth*.4],[-w*.38,depth],[w*.38,depth],[w,depth*.4],[w,0]],frames,{closed})
}
const l2=v=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l]}
export const ring=(x,y,r,n=32,from=0,to=TAU)=>Array.from({length:n+1},(_,i)=>{const t=mix(from,to,i/n);return [x+Math.cos(t)*r,y+Math.sin(t)*r]})
export const star=(x,y,r,q,points=8,turn=Math.PI/2)=>Array.from({length:points*2+1},(_,i)=>{const t=turn+i/points*Math.PI,k=i%2?q:r;return [x+Math.cos(t)*k,y+Math.sin(t)*k]})
// Panes of old glass, each a little different, behind the bars; lead between them.
export function glazing(kit,o,z,{pane=.22,lead=.014,seed=1,skin='glass',diamond=true}={}){
  const roll=dice(seed),low=o.head==='circle'?o.spring-o.half:o.foot,rows=Math.ceil((o.top-low)/.34),h=(o.top-low)/rows
  for(let j=0;j<rows;j++){
    const y=low+j*h,c=Math.max(chord(o,y),chord(o,y+h),chord(o,y+h/2))+.03,n=Math.max(1,Math.round(c*2/.3))
    for(let i=0;i<n;i++){const a=o.x-c+2*c*i/n,b=a+2*c/n;kit.use(skin,roll.in(-1,1));kit.poly([[a,y,z+roll.in(-.004,.004)],[b,y,z+roll.in(-.004,.004)],[b,y+h,z],[a,y+h,z]])}
  }
  if(!lead)return
  kit.use('lead')
  const w=lead/2,step=.03
  const line=(p,d,length)=>{ // the parts of a straight line that lie inside
    let from=null
    for(let t=0;t<=length+step;t+=step){
      const x=p[0]+d[0]*t,y=p[1]+d[1]*t,is=t<=length&&inside(o,x,y,.02)
      if(is&&from===null)from=t
      if(!is&&from!==null){const a=from-step*.5,b=t-step*.5,nx=-d[1]*w,ny=d[0]*w
        kit.poly([[p[0]+d[0]*a-nx,p[1]+d[1]*a-ny,z+.012],[p[0]+d[0]*b-nx,p[1]+d[1]*b-ny,z+.012],[p[0]+d[0]*b+nx,p[1]+d[1]*b+ny,z+.012],[p[0]+d[0]*a+nx,p[1]+d[1]*a+ny,z+.012]]);from=null}
    }
  }
  const height=o.top-low,width=o.half*2,l=o.x-o.half
  if(diamond){const s=l2([1,1.45]),reach=Math.hypot(width,height)*1.5;for(let k=-height/1.45;k<width;k+=pane*1.45){line([l+k,low],s,reach);line([o.x+o.half-k,low],[-s[0],s[1]],reach)}}
  else{for(let x=l+pane/2;x<l+width;x+=pane)line([x,low],[0,1],height);for(let y=low+pane;y<o.top;y+=pane*1.25)line([l,y],[1,0],width)}
}
// Tracery of the big windows: two or three lights with round heads, above them a star of eight points in a ring.
export function tracery(kit,o,z,{lights=3,width=.11,depth=.13,transom=true,skin='trim',tint=0}={}){
  kit.use(skin,tint)
  const w=o.half*2/lights,head=o.spring-(lights>2?.1:0)*w-o.half*.12,r=o.half*(lights>2?.47:.5),cy=o.spring+o.half-r-width*.35
  for(let i=1;i<lights;i++)bar(kit,[[o.x-o.half+i*w,o.foot-.02],[o.x-o.half+i*w,head]],width,depth,z)
  for(let i=0;i<lights;i++)bar(kit,ring(o.x-o.half+(i+.5)*w,head-w*.06,w/2,12,Math.PI,0),width*.8,depth*.85,z)
  if(transom){const y=mix(o.foot,head,.47);bar(kit,[[o.x-o.half,y],[o.x+o.half,y]],width*.95,depth*.9,z)
    for(let i=0;i<lights;i++)bar(kit,ring(o.x-o.half+(i+.5)*w,y-w*.62,w/2,12,Math.PI,0),width*.7,depth*.7,z)}
  bar(kit,ring(o.x,cy,r,36),width*.95,depth,z,{closed:true})
  sun(kit,o.x,cy,r-width*.3,z,width*.62,depth*.8)
  // What is left beside the ring.
  for(const s of [-1,1])bar(kit,[[o.x+s*o.half*.98,o.spring+o.half*.1],[o.x+s*r*.86,cy-r*.52]],width*.6,depth*.7,z)
}
// The star itself: a pointed outline and a small ring in its middle.
export function sun(kit,x,y,r,z,width,depth){
  bar(kit,star(x,y,r,r*.5),width,depth,z,{closed:true})
  bar(kit,ring(x,y,r*.23,16),width*.8,depth*.9,z,{closed:true})
  for(let i=0;i<8;i++){const t=(i+.5)/8*TAU;bar(kit,[[x+Math.cos(t)*r*.23,y+Math.sin(t)*r*.23],[x+Math.cos(t)*r*.5,y+Math.sin(t)*r*.5]],width*.6,depth*.7,z)}
}

// ---- columns, small arches, corbels --------------------------------------------------------------------
// profile helper: a rounded bulge between two heights.
export const roll=(r,y0,y1,out,n=6)=>Array.from({length:n+1},(_,i)=>{const t=i/n*Math.PI;return [r+Math.sin(t)*out,mix(y0,y1,(1-Math.cos(t))/2)]})
export function column(kit,x,z,y0,y1,r,{seed=1,leaves=8,abacus=true,skin='trim',sides}={}){
  const rnd=dice(seed),head=r*3.1,neck=y1-head
  kit.place([x,0,z],0,k=>{
    k.use(skin,rnd.in(-.5,.5))
    k.box(-r*1.75,y0,-r*1.75,r*1.75,y0+r*.7,r*1.75,.01,'b')
    k.lathe([[r*1.62,y0+r*.7],...roll(r*1.4,y0+r*.7,y0+r*1.25,r*.26),[r*1.18,y0+r*1.36],[r*1.12,y0+r*1.55],...roll(r*1.1,y0+r*1.6,y0+r*1.95,r*.16),[r*1.02,y0+r*2.05]],{sides})
    k.use(skin,rnd.in(-.7,.7))
    k.lathe([[r*1.02,y0+r*2.05],[r,mix(y0,neck,.35)],[r*.9,neck]],{sides})
    k.use(skin,rnd.in(-.4,.4))
    k.lathe([...roll(r*.92,neck-r*.12,neck+r*.16,r*.16),[r*.9,neck+r*.2],[r*.95,neck+r*1.1],[r*1.15,neck+r*1.9],[r*1.5,neck+r*2.45]],{sides})
    // Two rows of leaves, their tips bent over.
    for(let row=0;row<2;row++)for(let i=0;i<leaves;i++){
      const a=(i+row*.5)/leaves*TAU,h=r*(row?2.35:1.45),w=TAU/leaves*(row?.42:.5)
      k.net(4,7,(u,v)=>{
        const s=(u-.5)*2,wide=Math.sin(Math.min(1,.28+v*.95)*Math.PI*.93)**.7,bend=v>.72?(v-.72)/.28:0
        const out=r*(.98+(row?.42:.2)*v*v+bend*.34*(1-bend*.25)+.07*(1-s*s)-.05*Math.abs(Math.sin(v*9))),y=neck+r*.2+h*(v-bend*bend*.13),t=a+s*w*wide
        return [Math.sin(t)*out,y,Math.cos(t)*out]
      })
    }
    if(abacus)k.box(-r*1.7,y1-r*.55,-r*1.7,r*1.7,y1,r*1.7,r*.16,'')
  })
}
// A row of small brackets under a cornice, from x0 to x1.
export function corbels(kit,x0,x1,y,{step=.55,width=.2,height=.3,out=.26,skin='trim',seed=1}={}){
  const roll=dice(seed),n=Math.max(1,Math.round((x1-x0)/step))
  for(let i=0;i<n;i++){
    const x=mix(x0,x1,(i+.5)/n),w=width/2*roll.in(.93,1.07),h=height*roll.in(.96,1.04)
    kit.use(skin,roll.in(-.9,.9))
    kit.slab([[0,y],[out,y],[out,y-h*.42],[out*.82,y-h*.62],[out*.42,y-h*.8],[out*.16,y-h],[0,y-h]].reverse(),x-w,x+w)
  }
}
// Profiles of mouldings, [out, up].
export const profiles={
  string:s=>[[0,0],[s*.35,s*.06],[s*.55,s*.3],[s,s*.42],[s,s*.72],[s*.12,s*1.12],[0,s*1.14]],
  cornice:s=>[[0,0],[s*.18,s*.02],[s*.2,s*.22],[s*.42,s*.3],[s*.62,s*.52],[s*.68,s*.74],[s*.92,s*.78],[s,s*.84],[s,s*1.16],[0,s*1.26]],
  plinth:s=>[[s,0],[s,s*1.6],[s*.82,s*1.78],[s*.45,s*1.95],[s*.3,s*2.25],[0,s*2.5]],
  coping:(s,w)=>[[0,0],[s*.7,0],[s,s*.12],[s,s*.6],[-w/2,s*1.25]]
}
