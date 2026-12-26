// The things of the ruined world, painted in pixels of the painting (1280 x 720) on canvases four
// times larger. ruins.cjs opens this in Chromium, ruins.py sets the layers into the painting.
const K=4,TAU=Math.PI*2
let g,random
const seed=n=>{random=()=>{n=n+0x6d2b79f5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const between=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(random()*a.length)],mix=(a,b,t)=>a+(b-a)*t
const rgb=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))

// ---- strokes -----------------------------------------------------------------------------------
const trace=points=>{g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}
const fill=(points,colour,a)=>{trace(points);g.fillStyle=rgb(colour,a);g.fill()}
const erase=(points)=>{g.save();g.globalCompositeOperation='destination-out';fill(points,[0,0,0]);g.restore()}
const within=(points,draw)=>{g.save();trace(points);g.clip();draw();g.restore()}
// A piece of the painting itself: moved by dx, dy it appears inside the outline.
const clone=(points,dx,dy)=>within(points,()=>g.drawImage(source,dx,dy,1280,720))
// A straight edge as a hand draws it: short pieces, a little off.
const hand=(points,off=.25,step=5,closed=true)=>{
  const out=[],n=points.length
  for(let i=0;i<(closed?n:n-1);i++){
    const a=points[i],b=points[(i+1)%n],parts=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/step))
    for(let k=0;k<parts;k++)out.push([mix(a[0],b[0],k/parts)+(k?between(-off,off):0),mix(a[1],b[1],k/parts)+(k?between(-off,off):0)])
  }
  if(!closed)out.push(points[n-1])
  return out
}
const curve=(points,parts=8)=>{ // a smooth line through the points
  const out=[],n=points.length,at=i=>points[Math.max(0,Math.min(n-1,i))]
  for(let i=0;i<n-1;i++)for(let k=0;k<parts;k++){
    const t=k/parts,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    out.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))
  }
  return [...out,points[n-1]]
}
// A line of the brush: thick in the middle or at the start, thin where it ends.
const ink=(points,width,colour,{from=.5,to=.25,a=1,wild=.12}={})=>{
  const left=[],right=[],n=points.length
  points.forEach(([x,y],i)=>{
    const p=points[Math.max(0,i-1)],q=points[Math.min(n-1,i+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,t=n>1?i/(n-1):0
    const w=width/2*mix(mix(from,1,Math.min(1,t*3)),to,Math.max(0,t*1.6-.6))*(1+between(-wild,wild)),nx=-(q[1]-p[1])/l*w,ny=(q[0]-p[0])/l*w
    left.push([x+nx,y+ny]);right.unshift([x-nx,y-ny])
  })
  fill([...left,...right],colour,a)
}
const stroke=(a,b,width,colour,o)=>ink(hand([a,b],.12,6,false),width,colour,o)
// One dab of the brush, pointed at its end like a leaf.
const dab=(x,y,length,width,angle,colour,a=1)=>{
  g.save();g.translate(x,y);g.rotate(angle);g.beginPath();g.moveTo(-length/2,0)
  g.quadraticCurveTo(-length*.12,-width*.95,length/2,0);g.quadraticCurveTo(-length*.12,width*.95,-length/2,0)
  g.fillStyle=rgb(colour,a);g.fill();g.restore()
}
const blot=(x,y,rx,ry,colour,{rough=.22,n=11,a=1,turn=0}={})=>{
  const start=random()*TAU,points=[]
  for(let i=0;i<n;i++){const t=start+i/n*TAU,r=1+between(-rough,rough),px=Math.cos(t)*rx*r,py=Math.sin(t)*ry*r
    points.push([x+px*Math.cos(turn)-py*Math.sin(turn),y+px*Math.sin(turn)+py*Math.cos(turn)])}
  fill(curve([...points,points[0]],5),colour,a)
}
// A mass of leaves: flat lobed patches, dark below and light towards the sun (upper left), pointed leaves at their edges.
const leaves=(x,y,rx,ry,tones,{size=3.4,grain=6,lit=1,hang=0}={})=>{
  const n=Math.max(3,Math.round(rx*ry/(grain*grain)*4.4)),heads=[],turn=()=>hang?Math.PI/2+between(-.8,.8):between(-.7,.9)+(random()<.5?Math.PI:0)
  for(let i=0;i<n;i++){const r=Math.sqrt((i+.5)/n),d=i*2.4+between(-.5,.5);heads.push([x+Math.cos(d)*r*rx*.84,y+Math.sin(d)*r*ry*.84,grain*between(.55,.9)])}
  const edge=(hx,hy,r,tone,m)=>{for(let j=0;j<m;j++){const d=random()*TAU;dab(hx+Math.cos(d)*r,hy+Math.sin(d)*r,size*between(.9,1.4),size*between(.55,.8),turn(),tone)}}
  tones.forEach((tone,k)=>{
    const t=k/(tones.length-1)
    for(const [hx,hy,r] of heads){
      const sun=(.6-(hx-x)/rx*.32-(hy-y)/ry*.5)*lit
      if(k&&sun<t*.62+between(-.16,.16))continue
      const q=r*(1-.42*t),px=hx-r*.42*t,py=hy-r*.55*t
      blot(px,py,q,q*.8,tone,{rough:.3,n:9});edge(px,py,q*.95,tone,k?3:6)
    }
  })
}
// Low growth: mounds of broad dabs that point up, a few long blades bend out of them.
const weeds=(x,y,rx,height,tones,{blades=1}={})=>{
  const step=3.2,n=Math.max(2,Math.round(rx*2/step))
  tones.forEach((tone,k)=>{const t=k/(tones.length-1)
    for(let i=0;i<=n;i++){
      const u=(i/n-.5)*2+between(-.12,.12),top=height*Math.sqrt(Math.max(.06,1-u*u*.94))*between(.75,1.05)
      if(k&&random()<.12+.5*t)continue
      const reach=top*(1-.12*t),low=k?top*mix(.1,.5,t):0
      if(!k)blot(x+u*rx,y-top*.3,3,top*.42,tone,{rough:.25,n:8})
      for(let j=0;j<(k?1:2);j++)dab(x+u*rx-t+between(-1,1),y-(reach+low)/2,(reach-low)*1.15,between(2.2,3.6)*(1-.3*t),-Math.PI/2+u*.35+between(-.3,.3),tone)
    }})
  for(let i=0;i<rx*.3*blades;i++){const u=between(-1,1);grass(x+u*rx,y-between(0,.3)*height,height*between(.8,1.35),pick(tones.slice(-2)),u*.5+between(-.3,.4),.8)}
}
// Leaves near to us, one by one: each with its shade below, a light half, a fine vein.
const foliage=(spots,tones,size)=>{for(const [x,y] of spots){
  const l=size*between(.8,1.25),turn=Math.PI/2+between(-1.1,1.1),tone=pick(tones)
  dab(x+.7,y+1,l*1.08,l*.66,turn,blend(tone,[24,44,34],.72),.85);dab(x,y,l,l*.62,turn,tone);dab(x-.4,y-.4,l*.74,l*.3,turn+.12,blend(tone,[226,232,150],.32))
}}
// Ivy along a line: overlapping leaves pointing down, light only here and there.
const ivy=(points,tones,{size=3.3,wide=2.9,dense=1.15}={})=>{
  const path=curve(points,Math.max(4,Math.round(26/points.length)))
  ink(path,.6,[50,58,36],{from:1,to:.4})
  path.forEach(([x,y],i)=>{
    const thin=1-.5*i/path.length,wave=.7+.5*Math.sin(i*.9+points[0][0])
    tones.forEach((tone,k)=>{for(let j=0;j<Math.round(dense*[2.6,1.7,.8,.35][k]*thin*wave+random()-.5);j++)
      dab(x+between(-wide,wide)*thin*wave-k*.4,y+between(-1.8,1.8)-k*.4,size*between(.8,1.35),size*between(.62,.88),Math.PI/2+between(-1,1),tone)})
  })
}
const grass=(x,y,height,colour,lean=0,width=.9)=>{
  const tip=[x+lean*height+between(-.12,.12)*height,y-height],mid=[x+lean*height*.25,y-height*.55]
  ink(curve([[x,y],mid,tip],6),width,colour,{from:1,to:.05,wild:0})
}
const tuft=(x,y,spread,height,tones,n)=>{
  for(let i=0;i<n;i++){const u=between(-1,1);grass(x+u*spread,y+between(-.6,.8),height*between(.55,1.1)*(1-.35*Math.abs(u)),tones[Math.min(tones.length-1,Math.floor(i/n*tones.length))],u*.45+between(-.1,.16),height>9?1.05:.8)}
}

// ---- perspective of the painting, as in src/modules/layout.js ------------------------------------
const yaw=Math.atan(.33),c=Math.cos(yaw),s=Math.sin(yaw),eye=1.95
const project=(x,y,z)=>{const depth=x*s-z*c;return [640+1000*(x*c+z*s)/depth,397-1000*(y-eye)/depth]}

// ---- 1. the city -----------------------------------------------------------------------------------
// Far away nothing has an ink line: two flat tones, a little green, air in between.
const haze={light:[176,199,208],shade:[134,164,184],deep:[112,144,168],green:[128,170,152],leaf:[150,190,160]}
// x0..x1 its foot, at: where the corner between the lit and the shaded wall is, top: broken edge as [share of the width, y].
function tower({x0,x1,at=.35,top,foot=325,floor=4.6,lean=0,far=0,holes=[],bays=5,skip=.2}){
  const air=[206,219,227],tone=c=>blend(c,air,far),w=x1-x0,X=u=>x0+u*w,high=Math.min(...top.map(t=>t[1]))
  const light=tone(haze.light),shade=tone(haze.shade),deep=tone(haze.deep)
  g.save();g.translate((x0+x1)/2,foot);g.rotate(lean);g.translate(-(x0+x1)/2,-foot)
  const edge=top.map(([u,y])=>[X(u),y]),body=[...edge,[x1,foot],[x0,foot]]
  fill(body,light)
  within(body,()=>{
    fill([[X(at),high-5],[x1+1,high-5],[x1+1,foot],[X(at),foot]],shade)
    for(let y=high+2.2;y<foot;y+=floor){
      // the lit wall: thin bands, the shaded one: single windows
      if(random()>.15)fill(hand([[X(.05),y],[X(at-.05),y],[X(at-.05),y+floor*.42],[X(.05),y+floor*.42]],.1,3),blend(light,shade,.6))
      for(let i=0;i<bays;i++){if(random()<skip)continue
        const a=mix(at+.06,.96,i/bays),b=mix(at+.06,.96,(i+.68)/bays);fill([[X(a),y],[X(b),y],[X(b),y+floor*.5],[X(a),y+floor*.5]],deep)}
    }
    // stains running down
    for(let i=0;i<4;i++){const u=random(),y=between(high+8,foot-20);fill(hand([[X(u),y],[X(u+.1),y],[X(u+.07),y+between(8,18)],[X(u+.03),y+between(6,12)]],.3,4),u<at?blend(light,shade,.35):blend(shade,deep,.45))}
  })
  // floors that are gone: the sky looks through, slabs and columns stay
  for(const [u0,y0,u1,y1] of holes){
    const ring=[];for(const [a,b,u,v] of [[u0,y0,u1,y0],[u1,y0,u1,y1],[u1,y1,u0,y1],[u0,y1,u0,y0]])for(let k=0;k<3;k++)ring.push([X(mix(a,u,k/3))+between(-1,1),mix(b,v,k/3)+between(-1.1,1.1)])
    erase(ring)
    within(ring,()=>{
      for(let y=high+2.2+floor*.62;y<foot;y+=floor)if(y>y0-1&&y<y1+1)fill(hand([[X(u0-.05),y],[X(u1+.05),y+between(-.4,.7)],[X(u1+.05),y+1.1],[X(u0-.05),y+.9]],.15,3),deep)
      for(let u=u0+.14;u<u1;u+=.3)fill([[X(u),y0-2],[X(u)+.8,y0-2],[X(u)+.8,y1+2],[X(u),y1+2]],shade)
    })
    for(let u=u0;u<u1;u+=.07)if(random()<.62)dab(X(u),y1+between(-.6,.8),between(2,3.4),between(1.2,2),Math.PI/2+between(-.5,.5),tone(random()<.5?haze.green:haze.leaf))
  }
  // rods stick out of the broken edge, green sits on it and hangs over
  for(let i=0;i<edge.length-1;i++){
    const [ax,ay]=edge[i],[bx,by]=edge[i+1],n=Math.max(1,Math.round(Math.hypot(bx-ax,by-ay)/1.5))
    for(let k=0;k<n;k++){const x=mix(ax,bx,k/n),y=mix(ay,by,k/n)
      if(random()<.2)stroke([x,y+1],[x+between(-1.2,1.4),y-between(1.5,3.6)],.55,deep)
      if(random()<.5)dab(x,y+between(.2,1.8),between(2,3.6),between(1.3,2.1),Math.PI/2+between(-.7,.7),tone(random()<.6?haze.green:haze.leaf))}
  }
  g.restore()
}
function city(){
  seed(41)
  const air=[206,219,227]
  // the farthest: a low broken line of roofs
  const far=[[244,303],[249,303],[249,291],[254,290],[255,296],[263,297],[264,289],[268,288],[269,298],[281,299],[282,303],[304,303],[305,293],[309,292],[310,299],[319,301],[320,291],[324,290],[325,297],[342,298],[343,304],[351,304],[352,298],[356,299],[357,328],[244,328]]
  fill(hand(far,.35,4),blend(haze.shade,air,.55))
  tower({x0:345,x1:354,at:.4,top:[[0,284],[.55,284],[.6,289],[1,291]],far:.36,bays:3,holes:[[.45,296,.95,302]]})
  tower({x0:250,x1:260,at:.3,top:[[0,271],[.6,270],[.64,276],[1,277]],far:.3,bays:3,holes:[[.4,283,.98,289]]})
  // the tall one, a corner of its upper floors is gone
  tower({x0:284,x1:302,at:.34,top:[[0,217],[.12,217],[.13,213],[.5,213],[.51,217.4],[.62,218],[.64,226.6],[.8,227],[.82,235.6],[1,236]],far:.02,bays:5,holes:[[.52,246,1.03,259],[-.05,265,.24,274]]})
  // the one that fell against it
  tower({x0:317,x1:332,at:.3,lean:-.235,foot:328,top:[[0,248],[.4,247],[.42,252],[.7,253],[.72,258],[1,259]],far:.07,bays:4,holes:[[.42,270,.92,281]]})
  tower({x0:264,x1:280,at:.44,top:[[0,251],[.44,250],[.45,254.6],[.7,255],[.72,264],[1,264.6]],far:.12,bays:4,holes:[[.52,273,1.03,283]]})
  tower({x0:333,x1:345,at:.36,top:[[0,264],[.7,263],[.74,268],[1,268.6]],far:.17,bays:4,holes:[[.4,279,.86,288]]})
  const steel=blend(haze.shade,air,.2),lattice=(a,b,w,n)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*w/2,ny=dx/l*w/2,at=(t,side)=>[a[0]+dx*t+nx*side,a[1]+dy*t+ny*side]
    stroke(at(0,1),at(1,1),.6,steel,{from:1,to:.8});stroke(at(0,-1),at(1,-1),.6,steel,{from:1,to:.8})
    for(let i=0;i<n;i++)stroke(at(i/n,i%2?1:-1),at((i+1)/n,i%2?-1:1),.42,steel,{from:1,to:1})
  }
  // a mast on the tall one, bent over; a crane on the right one, its arm broken down
  ink(curve([[289,213],[289.4,204],[288.6,197],[284.6,192.6]]),.95,steel,{from:1,to:.5});stroke([289.2,206],[293.2,213],.4,steel,{from:1,to:.8});stroke([287.4,203.4],[291.4,202.8],.5,steel,{from:1,to:1})
  lattice([338,264],[338.6,241],2.1,8);lattice([331,244],[350,239.4],1.8,8);lattice([350,239.4],[357,252],1.6,6)
  stroke([338.6,241],[339,234.6],.8,steel);stroke([339,234.6],[349,239.4],.42,steel,{from:1,to:1});stroke([339,234.6],[332,243.4],.42,steel,{from:1,to:1})
  fill([[329.4,243.4],[332.8,242.6],[333.1,246.6],[329.8,247.2]],steel);stroke([357,252],[357.2,261],.42,steel,{from:1,to:.7})
}

// ---- 2. the railcar --------------------------------------------------------------------------------
const paint={cream:[190,182,156],creamDark:[146,142,124],creamLight:[232,223,194],red:[158,82,62],redDark:[116,60,50],redLight:[196,112,82],roof:[112,120,116],roofLight:[176,182,168],
  rust:[112,68,46],rustLight:[158,98,62],glass:[38,54,56],glassLight:[112,140,142],ink:[52,38,34],dark:[36,38,36],cool:[52,72,86]}
const green=[[46,74,52],[76,112,66],[108,142,76],[146,172,96]]
const M=33 // pixels of a metre at the nose
function railcar(){
  seed(7)
  // Stands askew: sunk on its left wheels, the rear end lower than the nose.
  const middle=-2.42,half=1.425,near=-33,far=-49.5
  const at=(x,y,z=near)=>project(middle+x-y*.035,-.16+y+x*.035,z)
  const quad=(x0,y0,x1,y1)=>[at(x0,y0),at(x1,y0),at(x1,y1),at(x0,y1)]
  const side=(z0,y0,z1,y1)=>[at(half,y0,z0),at(half,y0,z1),at(half,y1,z1),at(half,y1,z0)]
  // Its shadow on the ground, thrown to the right and a little towards us.
  const shadow=[[-3.9,-33],[-3.1,-31.8],[.3,-31.7],[.42,-36],[.3,-41],[.45,-48],[-1,-50],[-1,-34]].map(([x,z])=>project(x,-.05,z))
  fill(hand(shadow,.9,4),[34,54,50],.6)
  for(let i=0;i<26;i++){const [px,py]=project(between(.05,.6),-.05,between(-31.6,-47));dab(px,py,between(3,7),between(1,2),between(-.3,.2),[34,54,50],.5)}
  fill(hand([[-3.95,-33.4],[-3.8,-32.5],[-.7,-32.4],[-.62,-49],[-1.2,-49.5]].map(([x,z])=>project(x,-.05,z)),.6,4),[26,38,34],.8)

  // A patch of rust: small torn dabs, darker in the middle, a few runs below it.
  const rust=(x,y,w,h,runs=2)=>{
    const [cx,cy]=at(x,y),flake=(share,tone,n)=>{for(let i=0;i<n;i++)dab(cx+between(-1,1)*w*M*share,cy+between(-1,1)*h*M*share,h*M*between(.7,1.5)*share+2.4,between(1.6,3.2),Math.PI/2+between(-.35,.35),tone)}
    flake(1,blend(paint.rust,paint.red,.35),Math.round(6+w*22));flake(.8,paint.rust,Math.round(5+w*18));flake(.5,blend(paint.rust,paint.ink,.4),3);flake(.7,blend(paint.rust,paint.rustLight,.6),2)
    for(let i=0;i<runs;i++){const px=cx+between(-.9,.9)*w*M;ink([[px,cy],[px+between(-.3,.3),cy+h*M+between(3,7)],[px,cy+h*M+between(8,16)]],between(.8,1.4),blend(paint.rust,paint.rustLight,random()*.5),{from:1,to:.1})}
  }

  // under the floor
  fill([at(-1.25,0),at(1.25,0),at(half,0,far),at(half,1,far),at(1.4,1.1),at(-1.4,1.1)],paint.dark)
  // the right side, seen very flat, in the shade
  const wall=side(near,.82,far,3.12)
  fill(wall,blend(paint.creamDark,paint.cool,.3))
  within(wall,()=>{
    fill(side(near,.82,far,1.88),blend(paint.redDark,paint.cool,.12));fill(side(near,2.92,far,3.2),blend(paint.redDark,paint.cool,.12))
    for(let i=0;i<9;i++){const z=near-1.1-i*1.75;fill(side(z,2,z-1.15,2.78),i%4==2?[70,88,80]:paint.glass)}
    fill(side(near-.35,1,near-.85,2.85),blend(paint.redDark,paint.dark,.35))
    for(let i=0;i<16;i++){const z=between(near,far),y=pick([2.9,1.95,1.5]);fill(side(z,y-between(.3,.9),z-between(.2,.7),y),pick([paint.rust,blend(paint.rust,paint.dark,.4)]))}
  })
  fill([at(half,3.1),at(half,3.1,far),at(1.1,3.5,far),at(1.1,3.5)],blend(paint.roof,paint.dark,.35))

  // the nose
  const roofline=[[-half,3.08],[-1.36,3.26],[-1.1,3.45],[-.6,3.6],[0,3.65],[.6,3.6],[1.1,3.45],[1.36,3.26],[half,3.08]].map(([x,y])=>at(x,y))
  const nose=[...roofline,at(half,.86),at(1.36,.8),at(-1.36,.8),at(-half,.86)]
  fill(nose,paint.cream)
  within(nose,()=>{
    fill(quad(-1.6,.6,1.6,1.9),paint.red)
    fill([at(-1.6,2.92),at(0,3),at(1.6,2.92),at(1.6,3.2),at(0,3.27),at(-1.6,3.2)],paint.red)
    fill([at(-1.6,3.16),at(-.8,3.24),at(0,3.27),at(.8,3.24),at(1.6,3.16),at(1.6,3.9),at(-1.6,3.9)],paint.roof)
    // the faded paint: broad upright dabs of slightly other tones
    for(let i=0;i<34;i++){const x=between(-1.4,1.4),y=between(1,1.86),[px,py]=at(x,y);dab(px,py,between(6,15),between(1.6,3.4),Math.PI/2+between(-.12,.12),pick([blend(paint.red,paint.redLight,.45),blend(paint.red,paint.redDark,.5),blend(paint.red,paint.cream,.2)]),.8)}
    for(let i=0;i<22;i++){const x=between(-1.4,1.4),y=between(2,2.9),[px,py]=at(x,y);dab(px,py,between(5,12),between(1.4,3),Math.PI/2+between(-.12,.12),pick([paint.creamDark,blend(paint.cream,paint.creamLight,.5),blend(paint.cream,paint.rustLight,.25)]),.7)}
    // the sun lies on the roof and on the left corner
    fill(hand([at(-1.5,3.1),at(-1.36,3.3),at(-1.1,3.5),at(-.6,3.64),at(.5,3.7),at(.4,3.54),at(-.6,3.46),at(-1.1,3.3),at(-1.3,3.12)],.4,3),paint.roofLight)
    fill(hand([at(-1.5,.8),at(-1.3,.8),at(-1.32,1.9),at(-1.5,1.9)],.4,3),paint.redLight)
    fill(hand([at(-1.5,1.9),at(-1.31,1.9),at(-1.29,2.95),at(-1.5,2.95)],.4,3),paint.creamLight)
    // the lower half and the right side go into the shade, the edge is broken by leaves
    g.save();g.globalCompositeOperation='multiply'
    const dusk=[168,178,196]
    fill(hand([at(1.6,3.3),at(1.12,3.24),at(1.02,2.6),at(1.14,2),at(.9,1.7),at(.35,1.45),at(-.2,1.42),at(-.8,1.12),at(-1.6,1.05),at(-1.6,.5),at(1.6,.5)],1,3),dusk)
    for(let i=0;i<46;i++){const u=random(),[px,py]=at(mix(-1.4,1.15,u),mix(1.12,1.95,u*u)+between(-.1,.28));dab(px,py,between(3,6),between(1.8,3),between(-.6,.8),dusk)}
    // shade of the roof edge
    fill(hand([at(-1.6,3.18),at(-.8,3.26),at(0,3.29),at(.8,3.26),at(1.6,3.18),at(1.6,3.07),at(.8,3.14),at(0,3.17),at(-.8,3.14),at(-1.6,3.07)],.2,4),[150,156,170])
    g.restore()
  })
  // windows: frame, blind dark inside, what is left of the panes
  const window=(x0,y0,x1,y1,shards)=>{
    fill(quad(x0-.055,y0-.055,x1+.055,y1+.055),blend(paint.creamDark,paint.ink,.25));fill(quad(x0,y0,x1,y1),paint.glass)
    within(quad(x0,y0,x1,y1),()=>{
      const [ax,ay]=at(x0,y0),[bx,by]=at(x1,y1)
      for(let i=0;i<12;i++)dab(between(ax,bx),mix(ay,by,between(0,.45)),between(4,8),between(2,4),between(-.4,.4),pick([[52,72,64],[64,86,70],[46,64,62]]))
      fill(hand([at(x0,y1),at(x1,y1),at(x1,y1-.13),at(x0,y1-.17)],.3,3),[22,32,36])
      for(const shard of shards)fill(shard.map(([u,v])=>at(mix(x0,x1,u),mix(y0,y1,v))),paint.glassLight)
    })
    const [a,b,c1,d]=quad(x0,y0,x1,y1);stroke(d,c1,.75,paint.ink);stroke(d,a,.65,paint.ink);stroke(c1,b,.5,paint.ink,{a:.8});stroke(a,b,.45,paint.ink,{a:.8})
  }
  window(-1.2,2.05,-.5,2.78,[[[0,0],[.24,0],[.13,.1],[.1,.3],[.04,.16],[0,.5]],[[.42,0],[.8,0],[.7,.08],[.6,.17],[.52,.06]],[[1,1],[.72,1],[.82,.9],[.9,.72],[1,.66]]])
  window(.5,2.05,1.2,2.78,[[[1,1],[.46,1],[.6,.84],[.68,.86],[.78,.62],[.86,.66],[1,.3]],[[0,0],[.3,0],[.2,.12],[.08,.1],[0,.34]],[[.6,0],[.86,0],[.74,.16]]])
  // the door in the middle, ajar: a black gap
  fill(quad(-.39,.92,.39,2.98),blend(paint.redDark,paint.ink,.35))
  fill(quad(-.33,.95,.36,1.9),blend(paint.red,paint.redDark,.7));fill(quad(-.33,1.9,.36,2.93),blend(paint.cream,paint.creamDark,.75))
  for(let i=0;i<8;i++){const [px,py]=at(between(-.15,.3),between(1.1,1.8));dab(px,py,between(6,12),between(1.4,2.4),Math.PI/2+between(-.1,.1),pick([paint.redDark,blend(paint.red,paint.cream,.15)]),.7)}
  fill(quad(-.33,.95,-.19,2.93),[24,32,34])
  window(-.09,2.08,.27,2.72,[[[0,0],[.5,0],[.3,.2],[.12,.16],[0,.5]],[[1,1],[.5,1],[.8,.8],[1,.5]]])
  stroke(at(-.39,2.98),at(-.39,.92),.6,paint.ink);stroke(at(.39,2.98),at(.39,.92),.6,paint.ink);stroke(at(-.39,2.98),at(.39,2.98),.6,paint.ink);stroke(at(-.19,2.93),at(-.19,.95),.45,paint.ink)
  // rust eats from the edges, runs down below the windows
  within(nose,()=>{
    for(const [x,y,w,h,n] of [[-1.22,.98,.24,.14,1],[-.62,.9,.2,.07,1],[.75,.95,.32,.12,2],[1.3,1.25,.13,.3,1],[-.85,1.93,.22,.05,4],[.85,1.93,.25,.06,4],[1.34,2.95,.12,.16,3],[-1.36,2.95,.08,.1,2],[.12,1.86,.18,.05,2],[-.6,3.02,.14,.05,2],[.62,3.05,.2,.05,3],[-.15,1.05,.12,.08,0]])rust(x,y,w,h,n)
  })
  // a blind lamp on the forehead, tail lamps, hand rails, coupler, plough
  const round=(x,y,r,colour,a=1)=>{const [px,py]=at(x,y);g.beginPath();g.ellipse(px,py,r*M*.97,r*M,0,0,TAU);g.fillStyle=rgb(colour,a);g.fill()}
  round(0,3.36,.155,blend(paint.roof,paint.ink,.62));round(-.01,3.37,.13,blend(paint.roof,paint.dark,.3));round(.012,3.355,.1,[52,60,58]);{const [px,py]=at(.03,3.3);fill([[px-2.4,py+.6],[px-.4,py-.4],[px+1.8,py+1.2],[px+.2,py+2.4]],paint.glassLight)}
  for(const x of [-1.12,1.12]){round(x,1.62,.1,paint.ink);round(x-.01,1.63,.07,x<0?[132,48,40]:[66,40,38])}
  for(const x of [-.53,.53])stroke(at(x,1.2),at(x+.01,1.82),.6,x<0?paint.cream:blend(paint.creamDark,paint.red,.4),{from:1,to:1})
  fill([at(-1.25,.82),at(1.25,.82),at(1.05,.2),at(-1.05,.2)],[58,54,50]);for(let i=0;i<14;i++){const [px,py]=at(between(-1.1,1.1),between(.35,.78));dab(px,py,between(5,11),between(1.5,3),between(-.3,.3),pick([[78,66,56],[48,46,44],[96,70,54]]))}
  fill(quad(-.15,.62,.15,.88),paint.dark);stroke(at(-1.38,.84),at(1.38,.84),.9,paint.ink,{from:.8,to:.8})
  // ink around it
  ink(hand(roofline,.1,5,false),.7,paint.ink,{from:.6,to:.7});stroke(at(half,3.08),at(half,.86),.75,paint.ink,{from:.8,to:.7});stroke(at(-half,3.08),at(-half,.86),.5,paint.ink,{from:.8,to:.8})
  stroke(at(-half,1.9),at(half,1.9),.4,blend(paint.redDark,paint.ink,.5));ink([at(-half,3.18),at(-.7,3.25),at(0,3.28),at(.7,3.25),at(half,3.18)],.45,paint.ink)
  stroke(at(half,3.12),at(half,3.12,far),.5,paint.ink);stroke(at(half,.82),at(half,.82,far),.5,paint.ink)
}
function railcarGreen(){
  seed(19)
  const middle=-2.42,at=(x,y,z=-33)=>project(middle+x-y*.035,-.16+y+x*.035,z)
  // the tree that grew through the roof
  const bark=[66,54,46],root=at(.34,3.74,-33),fork=[root[0]+.5,root[1]-15]
  ink(curve([[root[0]+.4,root[1]+3],[root[0]-1.2,root[1]-7],fork]),3.4,bark,{from:1,to:.8});ink(curve([[root[0]-.6,root[1]+2],[root[0]-2.1,root[1]-7],[fork[0]-.8,fork[1]]]),1,[136,116,88],{from:1,to:.6})
  const crown=[[62,104,68],[102,146,72],[146,180,84],[186,206,110]]
  leaves(fork[0]+2,fork[1]-9,13,8,crown,{grain:6.5})
  ink(curve([fork,[fork[0]-6,fork[1]-6],[fork[0]-12,fork[1]-8]]),1.7,bark);ink(curve([fork,[fork[0]+5,fork[1]-7],[fork[0]+11,fork[1]-11]]),1.7,bark);ink(curve([fork,[fork[0]-1,fork[1]-9],[fork[0]+1,fork[1]-18]]),1.5,bark)
  leaves(fork[0]-11,fork[1]-9,8.5,6,crown,{grain:6});leaves(fork[0]+12,fork[1]-12,8.5,6,crown,{grain:6});leaves(fork[0]+1,fork[1]-20,11,7.5,crown,{grain:6.5})
  // ivy: a heap on the roof, a curtain over the left corner, a few strands on the right
  const heap=(x,y,rx,ry,o)=>{const [px,py]=at(x,y);leaves(px,py,rx,ry,green,{grain:6,hang:1,...o})}
  const hanging=green.map(tone=>blend(tone,[96,104,84],.18)),strand=(x,y,...way)=>ivy([at(x,y),...way.map(([dx,dy])=>at(x+dx,y+dy))],hanging,{size:3.7,wide:3.4})
  strand(-1.02,3.35,[.03,-.5],[-.03,-.95],[.05,-1.4]);strand(-.78,3.4,[.02,-.4],[-.03,-.75])
  heap(-1.4,1.5,6,14);heap(-1.36,2.3,6,14);heap(-1.36,2.95,8,10);heap(-1.12,3.38,11,5);heap(-.62,3.62,8,3.6)
  strand(1.24,3.25,[.03,-.4],[-.04,-.85],[.04,-1.3]);strand(1.05,3.35,[.02,-.3],[-.04,-.7]);strand(1.36,3.1,[-.02,-.5],[.03,-1],[-.02,-1.7])
  for(const [x,y] of [[.5,3.69],[.66,3.64],[.84,3.6],[1.02,3.5],[1.18,3.42],[1.32,3.26],[1.42,3.1],[1.2,3.22],[-.7,3.68],[.2,3.74],[.36,3.76]])heap(x,y,between(2.8,4.6),between(1.6,2.6),{grain:2.9,size:3,lit:.85})
}
function railcarGrass(){
  seed(23)
  const meadow=[[52,80,50],[92,122,64],[132,158,80],[172,188,100],[200,208,122]]
  // Weeds stand around the wheels and in front of the nose, a bush leans on the left corner.
  leaves(170,446,15,16,[[46,78,50],[92,130,66],[138,170,84],[178,196,104]],{size:4.4,grain:8})
  for(const [x,y,w,h,b] of [[287,443,4,5,.6],[281,453,6,9,1],[272,462,8,16,1.4],[259,465,8,8,1],[245,464,7,4,1.4],[233,466,8,11,1.2],[219,465,8,5,1],[204,467,9,9,1.4],[190,468,11,17,1.3],[170,469,13,13,1]])weeds(x,y,w,h,meadow,{blades:b})
}

// ---- 3. the board with the name ----------------------------------------------------------------------
function board(){
  seed(31)
  const W=92,H=96,Q=8,flat=new OffscreenCanvas(W*Q,H*Q),keep=g;g=flat.getContext('2d');g.scale(Q,Q)
  const enamel=[226,214,190],old=[204,186,156],rust=[164,102,64],deep=[112,68,48],type=[88,76,72]
  fill([[0,0],[W,0],[W,H],[0,H]],enamel)
  for(let i=0;i<9;i++)blot(between(0,W),between(0,H),between(5,14),between(3,8),blend(enamel,old,between(.3,.8)),{rough:.35})
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=rgb(type)
  const write=(text,x,y,size,weight=700,gap=0,font='"Yu Gothic","Meiryo","MS Gothic"')=>{g.font=weight+' '+size+'px '+font;const n=[...text].length;[...text].forEach((sign,i)=>g.fillText(sign,x+(i-(n-1)/2)*(size+gap),y))}
  for(let i=0;i<26;i++){const x=between(0,W);dab(x,between(0,H),between(18,46),between(1.4,3.4),Math.PI/2,pick([old,blend(enamel,old,.5),[236,228,208],[214,190,156]]),.6)}
  g.fillStyle=rgb(type)
  g.strokeStyle=rgb(type);g.lineJoin='round';g.lineWidth=.6;g.font='800 23.6px "Yu Gothic"';['風','見','原'].forEach((sign,i)=>{g.fillText(sign,W/2-4+(i-1)*25.6,25.5);g.strokeText(sign,W/2-4+(i-1)*25.6,25.5)})
  // the sun and the rain took some of the letters
  for(let i=0;i<20;i++)dab(between(6,W-8),between(15,37),between(5,12),between(.7,1.5),Math.PI/2+between(-.15,.15),enamel,.75)
  write('かざみはら',W/2-3,48.5,10.5,700,1.5)
  g.fillStyle=rgb([150,70,52]);fill([[4,60],[W-4,60],[W-4,62.2],[4,62.2]],[150,86,70]);g.fillStyle=rgb(type)
  // The next stations: DNO and MOS, written by their sound.
  write('德諾',27.2,76.4,14.4,700,.3);write('莫斯',W-27.2,76.4,14.4,700,.3)
  const arrow=(x,way)=>{fill([[x,75.6],[x+way*5,75.6],[x+way*5,73],[x+way*9.4,76.5],[x+way*5,80],[x+way*5,77.4],[x,77.4]],type)}
  arrow(11.5,-1);arrow(W-11.5,1)
  fill([[W/2-.5,65],[W/2+.5,65],[W/2+.5,89],[W/2-.5,89]],type)
  // enamel fallen off at the edges and around the bolts, rust running from it
  const chip=(x,y,rx,ry)=>{blot(x,y,rx,ry,old,{rough:.3});blot(x+.3,y+.3,rx*.86,ry*.84,rust,{rough:.4});blot(x+.6,y+.8,rx*.5,ry*.5,deep,{rough:.4})}
  for(const [x,y,rx,ry] of [[2,3,9,6],[36,0,11,4],[W,H-3,11,8],[1,H-2,8,9],[W-1,44,4,9],[0,55,3.4,8],[58,H,10,4],[63,37.5,5,3],[17,40,3.4,2.4],[W-3,2,8,5],[36,90,4,2]])chip(x,y,rx,ry)
  for(let i=0;i<13;i++){const x=between(2,W-2),y=pick([0,4,8,40,62]),l=between(9,30);fill(curve([[x-1.1,y],[x+1.1,y],[x+.7,y+l*.6],[x,y+l],[x-.8,y+l*.5],[x-1.1,y]],4),pick([rust,[200,146,98],[204,158,112]]),.85)}
  g=keep
  // hung on the frame: its left bolt broke, that corner sank
  const TL=[1018.8,321.5],TR=[1110,306.5],BR=[1109.6,411.5],BL=[1018.4,413]
  // what was the old board above is the dark of the trees again
  fill(hand([[1018.6,312.5],[1110.5,303],[1110.5,309],[1018.6,324]],.2,6),[50,92,86])
  for(let i=0;i<26;i++)dab(between(1020,1070),between(314,321),between(2,4),between(1,2),between(0,3),pick([[44,86,80],[38,76,74],[62,106,84]]))
  fill(curve([[1019,325],[1019,318.6],[1032,317.4],[1046,314],[1064,312.6],[1064,320],[1019,325]],4),[36,72,70])
  // two hangers, the left one empty
  fill([[1033,300.6],[1037.5,300],[1037.2,309],[1033.6,309.4]],[150,112,84]);stroke([1033.4,301],[1033.6,309.4],.7,[52,36,30])
  g.save();fill([[TL[0]+1.2,TL[1]+1.6],[TR[0]+1,TR[1]+1.6],[BR[0]+1,BR[1]+1.4],[BL[0]+1.2,BL[1]+1.4]],[24,30,28],.9)
  const n=368;for(let i=0;i<n;i++){const t=i/n,x=mix(TL[0],TR[0],t),y=mix(TL[1],TR[1],t),h=mix(BL[1],BR[1],t)-y;g.drawImage(flat,t*W*Q,0,W*Q/n,H*Q,x,y,(TR[0]-TL[0])/n+.12,h)}
  g.restore()
  stroke(TL,TR,1.1,[70,44,34],{from:.8,to:.8});stroke(BL,BR,1.2,[58,38,32],{from:.8,to:.8});stroke(TL,BL,.8,[92,60,44],{from:.8,to:.8});stroke(TR,BR,1,[58,38,32],{from:.8,to:.8})
  stroke([TL[0]+1.5,TL[1]+1.5],[TR[0]-1.5,TR[1]+1.4],.8,[250,242,222],{from:.6,to:.4})
}
function boardGreen(){
  seed(5)
  // the vine at its upper right corner, as it was
  const spots=[];for(const [x,y,rx,ry,n] of [[1104,309,9,4,12],[1108,322,5,9,12],[1107,342,5,9,11],[1092,308,8,3,7],[1108,358,3,7,5]])for(let i=0;i<n;i++)spots.push([x+between(-rx,rx),y+between(-ry,ry)])
  spots.push([1088,313],[1086.4,317.6],[1088.4,322],[1086.8,326.4],[1101,330],[1099.6,349],[1101.4,354])
  foliage(spots,[[76,116,54],[104,146,62],[132,168,76],[92,132,58]],6)
}

// ---- 4. the shelter ------------------------------------------------------------------------------------
const line=[50,38,34]
// Its back wall rises to the right the nearer it is to the roof.
const slope=y=>-(397-y)/91*.155
const sheet=(x,y,w,h,tone,turn=0)=>{const a=slope(y)+turn,b=slope(y+h)+turn;return [[x,y],[x+w,y+w*a],[x+w-h*turn,y+w*b+h],[x-h*turn,y+h]]}
function shelter(){
  seed(57)
  // the notice: 避難, evacuation
  const Q=16,W=28,H=51,flat=new OffscreenCanvas(W*Q,H*Q),keep=g,page=[172,170,148],red=[138,60,48],grey=[106,104,92];g=flat.getContext('2d');g.scale(Q,Q)
  fill([[0,0],[W,0],[W,H],[0,H]],page)
  for(let i=0;i<7;i++)blot(between(0,W),between(0,H),between(3,8),between(2,6),blend(page,[150,142,118],between(.3,.7)),{rough:.35})
  g.fillStyle=rgb(red);g.textAlign='center';g.textBaseline='middle';g.font='800 13px "Yu Gothic"';g.fillText('避',7.4,9);g.fillText('難',20.6,9)
  fill([[1.6,17],[W-1.6,17],[W-1.6,20.6],[1.6,20.6]],red)
  for(const [y,l] of [[23.2,24],[25.6,17]])fill([[2,y],[2+l,y],[2+l,y+.9],[2,y+.9]],grey)
  // the map: a river, two roads, the way out as a red arrow
  fill([[2.4,29],[W-2.4,29],[W-2.4,48.4],[2.4,48.4]],[148,152,126])
  within([[2.4,29],[W-2.4,29],[W-2.4,48.4],[2.4,48.4]],()=>{
    ink(curve([[1,45],[9,41],[14,44],[27,38]]),2,[108,130,130],{from:1,to:1});ink([[1,34],[27,33]],1.1,[180,176,154],{from:1,to:1});ink([[18.5,28],[17,49]],1.1,[180,176,154],{from:1,to:1})
    ink([[6,46],[9,37.5],[19.5,34.5]],1.3,red,{from:1,to:1});fill([[18.4,32],[23.4,33.4],[19.6,37]],red)
  })
  // damp at the bottom, streaks of dust below the title, a torn corner
  fill(curve([[0,H],[0,44],[6,47],[12,45.5],[19,48.5],[28,46],[W,H],[0,H]],4),[122,112,88],.6);for(let i=0;i<9;i++)dab(between(1,W),between(30,42),between(8,20),between(.8,2),Math.PI/2,pick([[150,144,118],[176,174,154]]),.55)
  g=keep
  const a=[860.6,311.6],b=[889.4,307],d=[889,360.4],e=[860.4,363.6]
  fill([[a[0]+.8,a[1]+1.4],[b[0]+.9,b[1]+1.4],[d[0]+.9,d[1]+1.4],[e[0]+.8,e[1]+1.3]],[30,50,46],.8)
  within([[a[0],a[1]],[884.6,307.8],[886,311.4],[b[0],310.6],d,e],()=>{for(let i=0;i<112;i++){const t=i/112,y=mix(a[1],b[1],t);g.drawImage(flat,t*W*Q,0,W*Q/112,H*Q,mix(a[0],b[0],t),y,28.8/112+.1,mix(e[1],d[1],t)-y)}})
  fill([[884.6,307.8],[886,311.4],[889.4,310.6]],[188,184,162])
  stroke(e,d,.55,line,{a:.8});stroke([b[0],311],d,.5,line,{a:.7})
  // notes and photos of the missing, pinned one over the other
  const papers=[[150,146,124],[164,158,134],[138,142,128],[156,144,114]]
  const note=(x,y,w,h,turn,photo)=>{
    fill(sheet(x+.6,y+.8,w,h,0,turn),[44,40,34],.75);const p=sheet(x,y,w,h,0,turn);fill(p,photo?[172,166,146]:pick(papers))
    const inside=(u,v)=>[mix(mix(p[0][0],p[1][0],u),mix(p[3][0],p[2][0],u),v),mix(mix(p[0][1],p[1][1],u),mix(p[3][1],p[2][1],u),v)]
    if(photo){fill([inside(.13,.1),inside(.87,.1),inside(.87,.72),inside(.13,.72)],pick([[86,98,96],[104,92,78]]));const [hx,hy]=inside(.5,.36);blot(hx,hy,w*.15,h*.13,[178,152,124],{rough:.05});fill([inside(.24,.72),inside(.34,.55),inside(.66,.55),inside(.76,.72)],pick([[62,66,72],[132,72,58]]))}
    else for(let v=.24;v<.85;v+=.2)stroke(inside(.16,v),inside(between(.6,.86),v),.42,[88,84,74],{from:1,to:1})
    const [nx,ny]=inside(.5,.06);blot(nx,ny,.6,.6,pick([[150,58,48],[60,84,96]]),{rough:.05,n:6})
  }
  for(const n of [[899.5,322,8,10.5,.05,1],[909,317,7.4,9,-.08,0],[917.6,318,8,10.5,.03,1],[926.4,313.6,6.6,8.4,.1,0],[901,336.6,7,8,-.1,0],[909.4,331,8.4,11,.04,1],[919.4,333,6.6,8,.12,0],[927,328,7.6,10,-.05,1],[904,349,7,8.4,.16,0],[914,347,7.4,9.6,-.04,1],[923.6,345,6.6,7.6,.05,0]])note(...n)
  for(const n of [[770,331,5.6,7.4,.04,1],[777,335,5,6,-.1,0],[771.6,342,5,6.4,.1,0],[778.6,344,5.8,7.8,0,1]])note(...n)

  // the backpack on the bench: a rolled blanket on top, one strap down over the edge
  const olive=[104,102,74],pale=[138,132,94],dim=[70,68,52],leather=[92,64,48]
  fill(curve([[762,433.4],[776,437.4],[794,435.4],[791,431],[766,430],[762,433.4]],4),[44,36,30],.7)
  const bag=[[768.6,433.4],[765.4,428],[766.6,419],[768.6,413],[787.4,411.6],[790,419],[791.2,428],[788.6,434.6],[778,435.2]],pocket=[[772.6,425.4],[786.4,424.8],[787.2,432.4],[773,433]]
  const flap=[[767.6,414],[788,412.4],[789.4,420.4],[784,423.4],[776,423.8],[767,420.6]]
  fill(curve([...bag,bag[0]],3),olive)
  within(curve([...bag,bag[0]],3),()=>{fill(hand([[785,410],[793,410],[793,436],[783.4,436],[786.6,424]],.4,3),dim);fill(hand([[763,412],[770.6,412],[768.8,424],[770.6,436],[763,436]],.4,3),pale)})
  fill(hand(pocket,.25,3),blend(olive,pale,.35));ink([...pocket,pocket[0]],.5,line,{from:.7,to:.7})
  fill(curve([...flap,flap[0]],3),blend(olive,pale,.55));fill(hand([[782,412.8],[788,412.4],[789.4,420.4],[784,423]],.3,3),blend(olive,dim,.3));ink(curve([flap[5],flap[4],flap[3],flap[2]]),.7,line,{from:.8,to:.8})
  stroke([777.6,420],[778,428.4],1.5,leather,{from:1,to:1});fill([[776.6,425.4],[779.4,425.3],[779.5,427.8],[776.7,427.9]],[150,140,112])
  ink(curve([...bag,bag[0]],3),.65,line,{from:.8,to:.8})
  const roll=[[764.4,408.4],[767,405.6],[788,403.6],[791.4,406.4],[791.6,410.4],[789,412.8],[768,415],[765,412.6]]
  fill(roll,[128,82,66]);fill([[766,406.4],[788,404.2],[790,406.4],[766,408.8]],[158,112,88]);fill([[768,412.8],[791.4,410],[789,412.8],[768,415]],[92,60,52])
  for(const x of [771.6,784]){const y=415-(x-767)*.1;stroke([x,y-9.2],[x+.3,y+.2],1.3,leather,{from:1,to:1})}
  ink([...roll,roll[0]],.65,line,{from:.8,to:.8});ink(curve([[766.6,408],[765.8,410.6],[767.4,412.4],[768.4,410.4],[767.2,409.4]]),.45,line)
  ink(curve([[767,419],[762.6,425],[761.6,433],[763.4,441],[766.6,443.4]]),1.3,leather,{from:1,to:.8});ink(curve([[768,427],[765,434],[766.6,443.4]]),1,blend(leather,line,.4),{from:1,to:.8})

  // the dented suitcase before the bench
  const top=[[793,461.4],[797.4,457.6],[817.6,459],[815,463]],front=[[793,461.4],[815,463],[815,474.4],[793.2,472.6]],end=[[815,463],[817.6,459],[817.4,469.8],[815,474.4]],hide=[112,84,64]
  fill(curve([[790,472.6],[800,476.4],[816,478],[822,472],[817,468],[793,469],[790,472.6]],4),[38,40,44],.75)
  fill(front,hide);fill(top,[142,114,88]);fill(end,blend(hide,line,.5))
  within(front,()=>{for(let i=0;i<8;i++)dab(between(794,814),between(463,474),between(4,8),between(1.2,2.2),between(-.1,.25),pick([[96,72,56],[128,98,74],[84,62,50]]),.8)
    blot(799.6,469.6,2.6,1.9,[72,54,44],{rough:.35});blot(799,469,1.3,.8,[146,114,88],{rough:.3})
    for(const [x,y] of [[793,461.2],[815,463],[793.2,472.8],[815,474.6]])blot(x,y,2.4,2,[66,50,42],{rough:.15})})
  stroke([793.2,466],[815,467.7],.5,line,{from:1,to:1});for(const x of [797.6,810])fill([[x,465],[x+1.7,465.1],[x+1.7,468.2],[x,468.1]],[164,154,126])
  ink(curve([[801.6,466.8],[802.2,470],[806.2,470.4],[806.8,467.2]]),.9,[58,42,36],{from:1,to:1})
  ink([...front,front[0]],.6,line,{from:.8,to:.8});ink([top[0],top[1],top[2],top[3]],.5,line,{from:.8,to:.8});ink([end[1],end[2],end[3]],.6,line,{from:.8,to:.8})

  // a storm lantern at the foot of the first post
  g.save();g.translate(688,453);g.scale(1.15,1.15)
  const iron=[78,80,76],shine=[150,150,136]
  fill(curve([[-5,0],[1,2.6],[10,1],[5,-1.8],[-5,0]],4),[44,46,50],.7)
  fill(hand([[-3.6,0],[3.6,0],[2.9,-3.4],[-2.9,-3.4]],.1,3),iron);fill([[-3.6,0],[-1.9,0],[-1.6,-3.4],[-2.9,-3.4]],shine)
  fill(curve([[-2.3,-3.4],[-3.1,-6.4],[-2,-9.4],[2,-9.4],[3.1,-6.4],[2.3,-3.4]],4),[88,104,100]);dab(-1.3,-6.4,4.4,1.2,1.5,[164,176,162]);stroke([.2,-3.6],[.2,-5.4],.8,[196,168,110],{from:1,to:1})
  fill(hand([[-3.1,-9.2],[3.1,-9.2],[1.7,-12],[1.5,-13.4],[-1.5,-13.4],[-1.7,-12]],.1,3),iron);fill([[-3.1,-9.2],[-1.4,-9.2],[-.7,-13.4],[-1.5,-13.4]],shine)
  for(const k of [-1,1])ink(curve([[k*3.3,-.8],[k*4.3,-6],[k*2.6,-11]]),.7,[56,52,48],{from:1,to:.8});ink(curve([[-3.7,-8],[-3.2,-14.6],[0,-17],[3.2,-14.6],[3.7,-8]]),.5,line,{from:1,to:1})
  ink([[-3.6,0],[3.6,0]],.7,line,{from:.8,to:.8});ink([[-3,-3.4],[3,-3.4]],.4,line);ink([[-3.1,-9.2],[3.1,-9.2]],.5,line,{from:.8,to:.8});g.restore()
}
// A sheet of the roof is gone: the sky looks through between the rafters. (ruins.md names the hole for the plates.)
const hole=[[689.6,175.6],[704,181],[709,186.4],[715.4,187.6],[722.6,193.4],[712,199.6],[706.4,206],[694,211.6],[683.6,217.8],[672,213.6],[664.4,213],[649,207.2],[660,198.4],[668.6,190],[680,183.4]]
function roof(){
  seed(63)
  const edge=hand(hole,.5,4)
  fill(edge,[92,176,224])
  within(edge,()=>{
    fill(curve([[640,216],[650,203],[662,200],[668,194],[678,197],[684,204],[694,206],[700,214],[690,224],[640,224],[640,216]],5),[226,236,240]);fill(curve([[640,220],[656,210],[672,208],[684,212],[692,220],[640,226],[640,220]],5),[190,206,220])
    // the purlin and the rod still cross it
    fill([[664,186.6],[667,184.6],[708.6,205.6],[705.6,207.6]],[70,52,42]);fill([[666.4,184.9],[667.4,184.3],[709,205.2],[708.2,205.9]],[146,116,88])
  })
  ink([[671.4,166.6],[694,196],[722.6,233.4]],.8,[44,36,32],{from:1,to:1})
  // torn tin along the edge, lit from above
  for(let i=0;i<edge.length;i++){const [x,y]=edge[i],[u,v]=edge[(i+1)%edge.length];stroke([x,y],[u,v],.7,[40,32,28],{from:1,to:1});if(random()<.3)dab(x,y,between(3,5),1.3,between(0,3),pick([[142,86,54],[176,150,116]]))}
  for(const [x,y,l,w,turn] of [[709,187,13,5,2.2],[652,206,11,4,-.35],[686,216,10,4.6,1.2]]){const cx=x+Math.cos(turn)*l*.4,cy=y+Math.sin(turn)*l*.4;dab(cx,cy,l,w,turn,[78,54,42]);dab(cx-.5,cy-.6,l*.8,w*.4,turn,[150,104,72])}
  ink(curve([[694,175],[699,182],[699.4,190],[699.6,199]]),.7,[66,78,46],{from:1,to:.3})
  foliage([[694,177.6],[698,180],[701.6,181.6],[697,184.4],[700.6,186],[699,190.4],[701.4,194],[690,178.4],[704.6,184],[699.6,198.6]],[[72,112,54],[104,146,62],[134,170,78]],5)
  // the sheet itself hangs by one nail from the eave
  const tin=[[521.4,244],[534.6,247.2],[539,284.6],[533.4,287.4],[526.6,283]],q=(u,v)=>[mix(mix(521.4,534.6,u),mix(526,539.2,u),v),mix(mix(244,247.2,u),mix(284,285.4,u),v)]
  fill(tin,[128,92,68])
  within(tin,()=>{for(let i=0;i<6;i++){const u=i/6;fill([q(u,-.1),q(u+.075,-.1),q(u+.075,1.1),q(u,1.1)],[172,142,112]);fill([q(u+.1,-.1),q(u+.15,-.1),q(u+.15,1.1),q(u+.1,1.1)],[86,60,48])}
    for(let i=0;i<9;i++){const [px,py]=q(random(),random());blot(px,py,between(1.4,3.4),between(2,5),pick([[140,78,46],[116,64,42],[150,142,126]]),{rough:.4,n:7})}})
  ink([...tin,tin[0]],.75,line,{from:.8,to:.8});blot(523.4,247.4,.8,.8,line,{rough:.05,n:6})
}

// ---- 5. poles, wires, signal, bridge, platform -----------------------------------------------------------
function poles(){
  seed(71)
  const wire=[52,54,56],cable=(points,w=.8)=>ink(curve(points,12),w,wire,{from:1,to:.9,wild:0})
  // the second pole fell into the trees
  const foot=[438,392],head=[409,298],at=t=>[mix(foot[0],head[0],t),mix(foot[1],head[1],t)],shade=[104,110,104],lit=[178,182,166]
  ink([at(0),at(.5),at(1)],4.6,shade,{from:1,to:.72,wild:.03});ink([at(0),at(.5),at(1)].map(([x,y])=>[x-1,y+.3]),1.9,lit,{from:1,to:.8,wild:.05})
  for(const [t,w] of [[.93,9],[.8,7.5]]){const [x,y]=at(t),dx=Math.cos(-.31),dy=Math.sin(-.31);stroke([x-w*dx,y-w*dy],[x+w*dx,y+w*dy],1.7,[92,80,70],{from:1,to:1});for(const u of [-1,-.55,.55,1])stroke([x+u*w*dx,y+u*w*dy],[x+u*w*dx-.9,y+u*w*dy-2.6],1.3,[206,208,194],{from:1,to:.8})}
  ivy([at(0),at(.18),at(.34),at(.5)],[[58,96,66],[92,134,74],[132,166,84],[170,190,104]],{size:3.6,wide:3.2,dense:.9})
  leaves(435,391,9,7,[[70,110,74],[104,144,78],[142,174,88],[178,196,106]],{grain:6});leaves(426,390,6,4.5,[[82,122,80],[120,156,84],[158,184,96]],{grain:5})
  // what is left of the line: one wire still reaches it, one is torn and swings to the ground, stubs
  cable([[554.6,169.6],[536,190],[512,213],[474,246],[438,276],[at(.93)[0]+8,at(.93)[1]-5.4]],.8)
  cable([[557.4,171.6],[553.6,183],[551.4,199]]);cable([[547.4,250.4],[545.4,282],[546.4,318],[543.6,352],[537,384],[531.6,404],[527,418],[519,423.4],[509,422.4],[503,425.4]],.85)
  cable([[555.6,169.4],[549,173.4],[545.6,181],[546.6,187]],.65)
  // the lamp on the pole hangs down, dead
  // the signal is blind and has nodded
  clone([[393,342],[405.4,342],[405.4,363],[393,363]],-9.6,.6)
  const S=(x,y)=>{const c=Math.cos(.42),s=Math.sin(.42);return [399.4+x*c-y*s,361+x*s+y*c]}
  stroke([398.4,364],[398.2,359],1.9,[150,148,136],{from:1,to:1})
  fill([S(-3.8,-18),S(3.4,-18),S(3.6,-1),S(-3.6,-1)],[62,58,54]);fill([S(-3.8,-18),S(-1.9,-18),S(-1.8,-1),S(-3.6,-1)],[112,94,82])
  for(const y of [-14,-9.3,-4.6]){const [x1,y1]=S(.7,y);blot(x1,y1,1.9,1.9,y>-6?[92,44,38]:[26,32,32],{rough:.04});ink(curve([S(-1.6,y-1.4),S(.7,y-2.8),S(3,y-1.4)]),.8,[34,30,30],{from:1,to:1})}
  ink([S(-3.8,-18),S(3.4,-18),S(3.6,-1),S(-3.6,-1),S(-3.8,-18)],.6,[44,36,34],{from:.8,to:.8})
  ivy([[398.6,416],[397.4,402],[399.4,390],[397.8,380]],[[66,104,66],[104,144,76],[146,176,90],[178,196,108]],{size:3,wide:1.9,dense:.7})
}
function bridge(){
  seed(83)
  // its middle fell: the trees behind it show, the broken ends hang
  clone([[305,353],[322.6,356.4],[322.6,363.6],[305,361]],0,-9)
  fill(hand([[305,357.4],[311,357],[317,359.4],[322.6,359.6],[322.6,366],[305,363]],.4,2),[112,156,130]);for(let i=0;i<8;i++)dab(between(306,322),between(357,365),between(3,6),between(1.6,3),between(-.5,.5),pick([[98,144,120],[124,168,138],[106,150,126]]))
  const deck=[62,98,84],top=[128,160,136]
  fill([[303,357.2],[306.4,357.6],[308.6,359.4],[307,360.6],[308,362.4],[303,361]],deck);fill([[321.6,360.4],[325,361],[325,366.4],[320.8,365.4],[321.8,363.4],[319.8,362.6]],deck)
  // the piece that hangs from its iron
  fill([[319.6,364.2],[322.4,365.2],[318.8,376.4],[315.4,375.2]],deck);fill([[319.6,364.2],[320.6,364.6],[316.8,375.6],[315.4,375.2]],top)
  for(const [a,b] of [[[308.2,360],[311.4,361.6]],[[307.8,361.6],[309.8,365]],[[321,362],[317.8,361.2]]])stroke(a,b,.6,deck,{from:1,to:.6})
  dab(306,357,5,1.6,.2,[120,164,112]);dab(323.6,360.4,5,1.6,.2,[120,164,112])
}
function platform(){
  seed(97)
  // one kerb stone sank: the painted stone itself, five pixels lower and a little askew
  const left=[757.4,543],back=[803.8,539.4],corner=[861,556.2],right=[811.2,562],down=5.4
  fill(hand([left,back,corner,right],.2,6),[44,38,34])
  fill([left,back,[back[0],back[1]+down],[left[0],left[1]+down+.4]],[118,104,86]);fill([back,corner,[corner[0]-6,corner[1]+down-1],[back[0],back[1]+down]],[70,66,52])
  for(let i=0;i<8;i++){const t=random();dab(mix(left[0],back[0],t),mix(left[1],back[1],t)+between(1.4,4),between(4,8),between(1,2),-.07,pick([[96,86,72],[138,122,100]]))}
  g.save();trace([[750,547.6],[left[0],left[1]+down],[back[0],back[1]+down],[corner[0]-9,corner[1]+1],[right[0]-.6,right[1]+.6],[810.4,600],[750,600]]);g.clip()
  g.translate(784,560);g.rotate(.018);g.translate(-784,-560);clone([[756.6,543],[803.8,539.4],[862,556],[811.4,562],[810.2,587.4],[757.6,565.6]].map(([x,y])=>[x,y+down]),0,down);g.restore()
  ink(hand([[left[0],left[1]+down],[784,547.2],[back[0],back[1]+down]],.15,5,false),.7,[50,40,36]);ink(hand([right,[811.4,574],[810.6,588.6]],.2,5,false),1,[40,32,30],{from:1,to:.7});ink(hand([left,[757.2,556],[758.4,570]],.2,5,false),1,[40,32,30],{from:1,to:.7})
  ink(hand([left,back,corner],.2,6,false),.6,[58,46,40])
  // the crack in the wall, wide enough for a hand, iron in it
  const crack=[[911.6,643],[914.4,651],[912.6,657],[914,662],[910.6,668],[914.8,673],[913.6,680],[917,686],[914.6,694],[919.6,700],[917.8,708],[921,713],[919.6,722],[929.6,722],[930.4,714],[926.6,708],[930.6,699],[927.4,694],[928,688],[923.4,683],[926.4,674],[923.6,669],[924.4,664],[919.8,659],[922.8,649]]
  fill(hand(crack.map(([x,y],i)=>[x+(i>12?2.2:-.5),y]),.35,3),[166,150,122]);fill(hand(crack,.35,3),[34,31,30])
  within(crack,()=>{for(let i=0;i<9;i++){const t=random();blot(mix(918,926,t),mix(655,715,t),between(1,2.6),between(1.6,3.6),pick([[70,60,50],[56,50,44]]),{rough:.35,n:7})}})
  ink(curve([[909.6,664],[917,667.4],[926,663.6],[931,667]]),1.2,[104,74,58],{from:1,to:.6});ink(curve([[913,690],[921,692.6],[929.6,689],[932,682]]),1.2,[104,74,58],{from:1,to:.6})
  for(const p of [[[929.6,697],[938,702],[941,711],[948,716]],[[911,667],[903,672],[900,682]],[[922.8,651],[931,656],[934,664]]])ink(hand(p,.5,3,false),.9,[56,46,42],{from:1,to:.1})
}
// The far sleepers of the clear track: the painting only smears them. Its rails stay, all of this lies between them.
function track(){
  seed(113)
  const left=y=>325.6+(y-418)*.44,right=y=>343.2+(y-418)*.958,outer=y=>382.6+(y-446)*1.2
  const at=(t,y)=>[mix(left(y),right(y),t),y-(y-397)*.0147*t],misty=(tone,y)=>blend(tone,[190,178,150],.42*Math.max(0,Math.min(1,(457-y)/48)))
  const rows=[];for(let y=456.3;rows.length<12;){const p=5.8*((y-397)/58)**.65*between(.9,1.1);rows.push([y,p]);y-=p}
  const [end,last]=rows[11],wood=[[160,140,110],[144,124,96],[170,152,122],[150,132,100],[138,118,90]],gone={1:[.62,1],3:[0,.2],4:[.7,1],6:[0,.34],9:[.5,1]}
  fill([at(0,end-last*.8),at(1,end-last*.8),at(1,457),at(0,457)],misty([156,140,102],440))
  rows.forEach(([y,p],i)=>{
    const tone=misty(wood[(i*2+1)%5],y),pale=misty([204,188,156],y),dark=misty([68,52,42],y),high=p*between(.6,.74),off=between(-.05,.05)*p
    const edge=(a,b,v,lift=0)=>[0,.25,.5,.75,1].map(t=>{const [x,w]=at(mix(a,b,t),y);return [x,w-v+off*(t-.5)*2+between(-lift,lift)]})
    // earth and small stones between two sleepers
    for(let k=0;k<6;k++){const [x,v]=at(random(),y-p*between(.76,.96));dab(x,v,between(3,6),p*.24,between(-.1,.1),misty(pick([[176,160,122],[136,118,90],[162,158,106]]),y))}
    fill([...edge(0,1,high,.12),...edge(0,1,0).reverse()],tone)
    // the grain: two long dabs, one end is worn paler
    for(let k=0;k<2;k++){const [x,v]=at(between(.15,.85),y-p*between(.22,.45));dab(x,v,(right(y)-left(y))*between(.25,.45),p*.18,-.012,blend(tone,k?pale:dark,.24))}
    // the light upper edge and the dark line below, each broken where earth lies over it
    const [g0,g1]=gone[i]||[2,2],line=(v,width,colour,a,b)=>{for(const [u,w] of [[a,Math.min(b,g0)],[Math.max(a,g1),b]])if(w-u>.08)ink(edge(u,w,v,.08),width,colour,{from:.8,to:.6})}
    line(high,Math.max(.5,p*.17),pale,between(0,.12),between(.72,.98));line(0,Math.max(.6,p*.2),dark,0,1)
  })
  // a few ends look out beside the rail, half in the earth
  for(const [i,l] of [[0,9.5],[1,5.5],[3,5]]){
    const [y,p]=rows[i],x=outer(y),d=(y-397)*.018,tone=misty(wood[(i*2+1)%5],y)
    fill(curve([[x,y-p*.62-d],[x+l*.6,y-p*.64-d],[x+l,y-p*.46-d],[x+l*.96,y-p*.1-d],[x+l*.5,y-d],[x,y-d]],3),tone)
    ink([[x,y-p*.62-d],[x+l*.5,y-p*.64-d],[x+l*.85,y-p*.58-d]],p*.15,misty([204,188,156],y));ink([[x,y-d],[x+l*.5,y-d],[x+l*.95,y-p*.06-d]],p*.18,misty([68,52,42],y),{from:1,to:.4})
  }
  // grass came up between them: long low patches over the dark line, ragged on top
  for(const [i,t,w] of [[1,.27,4.6],[1,.52,5.4],[4,.74,7.5],[5,.86,3.6],[7,.24,4.2],[10,.7,3.4]]){
    const [y,p]=rows[i]
    ;[[128,140,80],[152,166,94],[176,188,112]].forEach((tone,k)=>{
      const c=misty(tone,y),m=w*(1-.28*k),top=[],low=[],n=Math.round(m*.8)+4,rise=between(-.22,.22)
      for(let j=0;j<=n;j++){const u=j/n*2-1,[x,v]=at(t,y),r=(1-Math.abs(u)**5)*(1+rise*u)
        top.push([x+u*m-k*.5,v-p*(.12+r*(.68-.08*k)*(j%2?1:.5)*between(.75,1.15))]);low.unshift([x+u*m-k*.5,v+p*(.12*r-.17*k)+between(-.16,.16)*p*.5])}
      fill([...top,...low],c)})
  }
}
function platformGreen(){
  seed(101)
  const tones=[[78,98,58],[108,130,70],[140,158,86],[170,182,110]]
  for(const [x,y,w,n] of [[846,557,11,20],[832,553,6,7],[776,548.6,7,8],[795,546.6,4,4]])for(let i=0;i<n;i++)grass(x+between(-w,w),y+between(-.6,1),between(4,n>9?10:7),pick([[92,108,62],[118,138,74],[146,162,92],[168,180,112]]),between(-.6,.7),1.2)
  for(const way of [[[919,667],[923,672],[920,678]],[[923,688],[927,696],[924,704],[928,714]]])ink(curve(way),.8,[70,84,48],{from:1,to:.4})
  foliage([[921,668],[925,671],[919,674],[924,690],[928,693],[922,696],[926.6,699],[930.6,703],[924.4,705],[929,709.6],[921.4,712],[926,715]],[[84,118,62],[110,146,68],[138,168,84]],6.4)
}

// ---- the layers ----------------------------------------------------------------------------------
// city: only where the sky was. back, middle, front: as they are. board: under the vine of the painting.
const layers={city,back(){bridge()},middle(){poles();track();railcar();roof();shelter();platform()},board,front(){railcarGreen();railcarGrass();boardGreen();platformGreen()}}
let source
window.setSource=async url=>{source=new Image();source.src=url;await source.decode()}
window.names=Object.keys(layers)
window.paintLayer=name=>{
  const canvas=document.createElement('canvas');canvas.width=1280*K;canvas.height=720*K
  g=canvas.getContext('2d');g.scale(K,K);layers[name]()
  return canvas.toDataURL('image/png').split(',')[1]
}
