// The fir as a real 3D model: node build/fir/export.mjs [folder]  writes fir.bin and fir.json into src/assets/fir.
// The tree itself, its lights and balls come from ../picture/fir.js, here it becomes what the video card draws.
//
// fir.bin, little endian, every block starts at a multiple of 4. fir.json: blocks {name:{offset,count,stride}} in bytes.
// Positions are metres of layout.js: u16 x3 -> box[0]+v/65535*(box[1]-box[0]). Directions and normals i8 x3, v/127.
// Shares 0..1 are u8/255. circuits u8 x4, one for each string: light e=v*v/(1-v*v) with v=u8/255.
//   branch  number in fir.json branches, 65535: the trunk, then s is height/top (top 14.75).
//   s       place along the branch, 0 at the trunk. twig: number in block twigs, 65535: sits on the branch itself.
//   along   place on the side twig, 0 at the branch, 1 at its tip. Everything smaller goes with the twig at this place.
// wood, snow  corners, stride 24: 0 position u16x3, 6 twig u16, 8 branch u16, 10 s u8, 11 along u8, 12 normal i8x3,
//             15 open u8 (open sky), 16 circuits u8x4, 20 last u8, 21..23 empty. last: wood radius, 255 = 0.25 m;
//             snow "hold": the corner is gone when the snow of its branch falls below that share.
// woodIndex, snowIndex, starIndex   u16 (stride 2), plain triangles.
// star        as wood, last: skin, 0 brass, 1 frosted glass. It goes with the trunk at s=1.
// kinds       corners of the shoots, stride 16: 0 position i16x3 (the shoot grows along +y, 16384 = 0.2 m and is exactly that
//             long: scale everything by length/0.2), 6 normal i8x3, 9 tip u8 (0 at the twig, 255 the needle's tip),
//             10 side i8x3 (half width of the needle there, 127 = 4 mm, 0 on its middle line). Triangles without indices.
//             fir.json kinds [kind][level] = {first,count}, level 0 1 2: 40, 20, 10 needles. Kinds 8 and 9 are the
//             inside of the crown: 14, 10, 8 broad dark leaves of needles that close the view cheaply.
// shoots      instances, the most important first, the first half is a complete thinner tree. stride 24: 0 foot u16x3, 6 twig u16,
//             8 branch u16, 10 s u8, 11 along u8, 12 direction i8x3, 15 kind u8, 16 roll u8 (255 = one turn), 17 length u8 (255 = 0.2 m),
//             18 open u8, 19 tone u8 (0 brown inside, 255 young tip), 20 circuits u8x4.
//             Frame: y = direction, x = unit(cross(y,[0,1,0])), z = cross(x,y) (looks up), then both turn about y by the roll.
// powder      u8, one for every shoot in the same order: share of the shoot's upper side that is white with fine snow.
// twigs       f32 x12, stride 48: foot x y z, branch, direction x y z (from the foot to the tip), s, length m, mass kg, area m2, snow kg.
// fir.json    top, foot, branches [{axis: 8 points, length, thick, mass, snow, area}], star {at,normal,radius,panes},
//             bulbs, balls {fields:[...], rows:[[...]]}, wires [{circuit, points: rows of wireFields}]. branch -1: trunk, twig -1: none.
//             What hangs between two twigs is at mix(place(branch,s,twig,along), place(branch2,s2,twig2,along2), share).
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {tools} from '../picture/fir.js'
const {TAU,mix,clamp,smooth,add,dot,cross,unit,dice,noise,foot,eye,top,facing,taper,weigh,heap,turned,place,snowfall,snowflake,flat}=tools
const out=process.argv[2]??fileURLToPath(new URL('../../src/assets/fir/',import.meta.url)),started=Date.now()
const most={shoots:22000,twigs:3000,snowCell:.081},none=65535
const box=[[-11.6,-.2,-29.2],[-1.4,16.4,-17.6]]

const {branches,bulbs,wires,balls,open}=tools.dressed(),random=dice(1509)

// ---- numbers ------------------------------------------------------------------------------------
// Branches that move by themselves; short ones at the trunk and the last ones at the top go with the trunk.
const own=branches.filter(b=>!b.inner&&b.t<.95);own.forEach((b,i)=>{b.number=i})
for(const b of branches){
  b.number??=-1
  b.foot=b.number<0?clamp((b.axis[0]?.p[1]??top-.3)/top):0
  b.of=[];b.strands.forEach(one=>{for(let i=0;i<one.count;i++)b.of[one.first+i]=one})
}
const twigs=[]
function twigOf(b,k){
  if(b.number<0||k<0)return -1
  const one=b.twigs[k]
  if(!lively.has(one))return -1
  if(one.number===undefined){one.number=twigs.length
    // its line goes from the foot to the tip: long ones bend
    const strand=b.strands.find(s=>s.twig===k),o=(strand.first+strand.count-1)*10,p=b.pieces,line=add([p[o]+p[o+3]*p[o+6],p[o+1]+p[o+4]*p[o+6],p[o+2]+p[o+5]*p[o+6]],one.p,-1)
    twigs.push({...one,d:unit(line),long:Math.hypot(...line),branch:b.number,mass:.02,snow:0,area:0,own:one});one.row=twigs[one.number]}
  return one.number
}
// Where a piece of a branch is held: branch, s, twig, along.
function grip(b,piece){
  const one=b.of[piece],s=b.pieces[piece*10+7],on=b.pieces[piece*10+8]
  if(b.number<0)return [-1,b.foot,-1,0]
  const twig=one?twigOf(b,one.twig):-1
  return twig<0?[b.number,s,-1,0]:[b.number,one.s,twig,one.level===2||one.level===4?on:one.on]
}

// ---- the crown as a cloud -----------------------------------------------------------------------
// How much needles and wood stand in every cell, and from that how much sky a place sees.
const cell=.2,size=box[0].map((v,k)=>Math.ceil((box[1][k]-v)/cell)+1),cloud=new Float32Array(size[0]*size[1]*size[2])
const at=(x,y,z)=>x+size[0]*(y+size[1]*z)
for(const b of branches)for(let i=0;i<b.pieces.length;i+=10){
  const q=box[0].map((v,k)=>Math.floor((b.pieces[i+k]-v)/cell));if(q.some((v,k)=>v<0||v>=size[k]))continue
  cloud[at(...q)]+=b.pieces[i+6]*.03/cell**3*(b.pieces[i+9]===1?.6:1)
}
const sky=new Float32Array(cloud.length),ways=[]
for(let i=0;i<34;i++){const y=(i+.5)/34*1.15-.15,a=i*2.39996,r=Math.sqrt(1-y*y);ways.push([Math.cos(a)*r,y,Math.sin(a)*r,Math.max(.12,y+.25)])}
for(let z=0;z<size[2];z++)for(let y=0;y<size[1];y++)for(let x=0;x<size[0];x++){
  let sum=0,all=0
  for(const [a,b,c,w] of ways){
    let deep=0,p=x+.5+a*.8,q=y+.5+b*.8,r=z+.5+c*.8
    for(let k=0;k<26&&deep<6;k++){
      const i=Math.floor(p),j=Math.floor(q),l=Math.floor(r);if(i<0||j<0||l<0||i>=size[0]||j>=size[1]||l>=size[2])break
      deep+=cloud[at(i,j,l)]*cell;p+=a;q+=b;r+=c
    }
    sum+=w*Math.exp(-deep*.55);all+=w
  }
  sky[at(x,y,z)]=sum/all
}
function openAt([x,y,z]){
  const p=[x,y,z].map((v,k)=>clamp((v-box[0][k])/cell-.5,0,size[k]-1.001)),i=p.map(Math.floor),f=p.map((v,k)=>v-i[k])
  let sum=0;for(let c=0;c<8;c++){const [a,b,d]=[c&1,c>>1&1,c>>2];sum+=sky[at(i[0]+a,i[1]+b,i[2]+d)]*(a?f[0]:1-f[0])*(b?f[1]:1-f[1])*(d?f[2]:1-f[2])}
  return sum
}
// Light of the four strings: steep near the bulbs, nothing beyond a metre.
const lamps=new Map(),lampKey=(x,y,z)=>(Math.floor(x)+100)*1e6+(Math.floor(y)+10)*1e3+Math.floor(z)+100
for(const b of bulbs){const k=lampKey(...b.at);if(!lamps.has(k))lamps.set(k,[]);lamps.get(k).push(b)}
function circuits([x,y,z]){
  const e=[0,0,0,0]
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)for(const one of lamps.get(lampKey(x+a,y+b,z+c))??[]){
    const d=(one.at[0]-x)**2+(one.at[1]-y)**2+(one.at[2]-z)**2;if(d<1)e[one.circuit]+=(one.kind==='glass'?.017:.0042)/(d+.0016)*Math.exp(-2.4*Math.sqrt(d))*(1-d)
  }
  return e.map(v=>Math.round(255*Math.sqrt(v/(1+v))))
}

// ---- the kinds of shoots ------------------------------------------------------------------------
// Needles stand all round the twig and point forward; some kinds are flatter, some thin and old, some end in a bud.
const kindCorners=[],kinds=[]
for(let kind=0;kind<10;kind++){
  const levels=[],broad=kind>7
  for(const many of broad?[18,16,14]:[40,20,10]){
    const dice2=dice(900+kind*10),first=kindCorners.length,shape=[
      {flat:0,lean:.78,long:.25},{flat:.2,lean:.66,long:.27},{flat:.5,lean:.84,long:.26},{flat:.65,lean:.74,long:.28},
      {flat:.1,lean:.56,long:.24},{flat:.35,lean:.92,long:.22},{flat:0,lean:.7,long:.21},{flat:.5,lean:.62,long:.3},{flat:.2,lean:.8,long:.38},{flat:.5,lean:.9,long:.4}][kind]
    const bend=t=>[.02*Math.sin(kind*2.1)*t*t,t*.2,.014*Math.cos(kind*1.7)*t*t],half=broad?.0118:many===40?.0024:many===20?.0042:.0062
    const put=(p,n,tip,side)=>kindCorners.push([p,n,tip,side])
    // the twig: three thin sides to a point
    for(let k=0;k<(many<12?1:3);k++){
      const q=j=>{const a=j/3*TAU+kind,m=[Math.cos(a),0,Math.sin(a)];return [add(bend(0),m,.0032),m]},[a,na]=q(k),[c,nc]=q(k+1)
      put(a,na,0,na.map(v=>v*.0032));put(c,nc,0,nc.map(v=>v*.0032));put(bend(.97),unit(add(na,nc)),0,[0,0,0])
    }
    for(let k=0;k<many;k++){
      const t=clamp((k+.5+.7*(dice2()-.5))/many)*.97,base=bend(t),turn=k*2.39996+(dice2()-.5)*.7
      const round=unit([Math.cos(turn),0,Math.sin(turn)*(1-shape.flat)+shape.flat*.18])
      // at the end of the shoot they close to a brush
      const lean=shape.lean*(1-.55*smooth(.72,1,t))*(.85+.3*dice2()),long=.2*shape.long*(.78+.4*dice2())*(1-.25*smooth(.8,1,t))*(broad?1:many===10?1.3:1.12)
      const way=unit(add([0,Math.sqrt(1-Math.min(.98,lean)**2),0],round,lean)),side=unit(cross(way,unit([dice2()-.5,dice2()-.5,dice2()-.5]))),n=unit(add(round,way,.2))
      put(add(base,side,half),n,0,side.map(v=>v*half));put(add(base,side,-half),n,0,side.map(v=>-v*half));put(add(base,way,long),n,1,[0,0,0])
    }
    levels.push({first,count:kindCorners.length-first})
  }
  kinds.push(levels)
}

// ---- shoots -------------------------------------------------------------------------------------
// Every twig is a row of shoots. The nearest come first; what stands behind enough others, also when the
// branches move half a metre, is left out.
const places=[]
for(const b of branches){
  const line=(first,count,long,level,s,on)=>{
    const p=b.pieces,n=Math.max(1,Math.round(long/.16)),part=count/n
    for(let k=0;k<n;k++){
      const i=(first+Math.floor(k*part))*10,j=(first+Math.min(count-1,Math.floor((k+1)*part)-(part<1?0:1)))*10
      const a=[p[i],p[i+1],p[i+2]],e=[p[j]+p[j+3]*p[j+6],p[j+1]+p[j+4]*p[j+6],p[j+2]+p[j+5]*p[j+6]],d=add(e,a,-1),l=Math.hypot(...d)
      if(l<.02)continue
      places.push({b,piece:i/10,at:a,dir:d.map(v=>v/l),long:clamp(l*1.14,.08,.2),level,s,tip:(k+1)/n,on,away:Math.hypot(a[0],a[1]-eye[1],a[2])})
    }
  }
  for(const one of b.strands)line(one.first,one.count,one.long,one.level,one.s,one.on)
  const wood=b.pieces.length/10-b.strands.reduce((n,one)=>n+one.count,0)
  for(let i=0;i<wood;i++){line(i,1,b.pieces[i*10+6],1,b.pieces[i*10+7],0);if(i<wood*.42&&places.length)places.at(-1).probe=true}
}
places.sort((a,b)=>a.away-b.away)
const mesh=.05,wide=250,high=340,shut=new Float32Array(wide*high),middle=flat([foot[0],0,foot[2]])
const spot=p=>{const q=flat(p);return [Math.floor((q[0]-middle[0])/mesh+wide/2),Math.floor((q[1]+3)/mesh)]}
const deepAt=(x,y)=>{let sum=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)sum+=shut[clamp(x+i,0,wide-1)+clamp(y+j,0,high-1)*wide];return sum/9}
const taken=[]
for(const one of places){
  const mid=add(one.at,one.dir,one.long/2),[x,y]=spot(mid)
  one.deep=deepAt(x,y);(one.b.deepOf??=[])[one.piece]=one.deep
  let least=one.deep;for(const [i,j] of [[7,0],[-7,0],[0,7],[0,-7]])least=Math.min(least,deepAt(x+i,y+j))
  if(one.probe||least>1.6||one.deep>2)continue
  one.inner=one.deep>.5&&least>.06
  if(one.inner)one.long=Math.min(.2,one.long*1.25)
  if(!open(...mid)||!open(...add(one.at,one.dir,one.long*.85))||balls.some(b=>Math.abs(b.at[1]-mid[1])<.15&&Math.hypot(...add(b.at,mid,-1))<b.size*1.05))continue
  // what grows behind others, or close beside its neighbours, may be missing
  if(random()>(one.inner?.75:1))continue
  one.kind=one.inner?8+Math.floor(random()*2):Math.floor(random()*8);one.roll=((random()-.5)*.22+1)%1
  taken.push(one)
  const l=one.long,flatness=Math.sqrt(1-Math.min(1,dot(one.dir,unit(add(eye,mid,-1)))**2)*.8)
  for(const t of [.2,.5,.8]){const [i,j]=spot(add(one.at,one.dir,l*t));if(i>=0&&j>=0&&i<wide&&j<high)shut[i+j*wide]+=l*(one.inner?.05:.0165)*flatness/3/mesh**2}
}
// Which of them are ever seen? Depth pictures with cells of 2 cm, at rest and with every branch swung another way.
const poses=[],near2=.02,W2=620,H2=860
function swing(b,k,p){
  if(!k||b.number<0)return p
  const [u,v]=b.swing[k-1],a=b.axis[0].p,d=add(p,a,-1),c=Math.cos(u),s=Math.sin(u),q=[d[0]*c+d[2]*s,d[1],d[2]*c-d[0]*s]
  return add([a[0],a[1]+v*Math.hypot(q[0],q[2]),a[2]],q)
}
const pixel=p=>{const q=flat(p);return [Math.floor((q[0]-middle[0])/near2+W2/2),Math.floor((q[1]+2.6)/near2),Math.hypot(p[0],p[1]-eye[1],p[2])]}
for(const b of own)b.swing=Array.from({length:6},()=>{const a=.36/Math.max(1.2,b.long);return [(random()*2-1)*a,(random()*2-1)*a]})
for(const one of taken){
  const y=one.dir,right=Math.abs(y[1])>.999?[1,0,0]:unit(cross(y,[0,1,0])),up=cross(right,y),c=Math.cos(one.roll*TAU),s=Math.sin(one.roll*TAU),k=one.long/.2,{first,count}=kinds[one.kind][2]
  const X=add(right.map(v=>v*c),up,s),Z=add(up.map(v=>v*c),right,-s)
  one.points=[one.at,add(one.at,y,one.long/2)]
  for(let i=first+3;i<first+count;i+=3){const a=kindCorners[i][0],e=kindCorners[i+2][0];for(const t of [.35,.95]){const p=[0,1,2].map(j=>mix(a[j],e[j],t)*k);one.points.push(add(add(add(one.at,X,p[0]),y,p[1]),Z,p[2]))}}
  one.sight=0
}
for(let k=0;k<7;k++){
  const depth=new Float32Array(W2*H2).fill(1e9),spots=taken.map(one=>one.points.map(p=>{const [i,j,d]=pixel(swing(one.b,k,p));return i<0||j<0||i>=W2||j>=H2?null:[i+j*W2,d]}))
  for(const l of spots)for(const q of l)if(q&&q[1]<depth[q[0]])depth[q[0]]=q[1]
  spots.forEach((l,n)=>{let seen=0;for(const q of l)if(q&&q[1]<=depth[q[0]]+.012)seen++;taken[n].sight+=seen/l.length*(k?1:2)/8})
  poses.push(depth)
}
// Can a place be seen in any of these pictures, past the needles?
const visible=(b,p)=>poses.some((depth,k)=>{const [i,j,d]=pixel(swing(b,k,p));for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)if((depth[clamp(i+a,0,W2-1)+clamp(j+c,0,H2-1)*W2]??0)>d-.06)return true;return false})
const never=taken.filter(one=>one.sight===0).length
taken.forEach(one=>{one.worth=one.sight*(.8+.4*random())*(one.inner?2.4:1)});taken.sort((a,b)=>b.worth-a.worth)
const early=taken.slice(0,most.shoots).filter(one=>one.sight>0)
// The side twigs that swing by themselves: those with the most needles in view.
const carrier=one=>one.b.number<0?undefined:one.b.twigs[one.b.of[one.piece]?.twig],weight=new Map()
for(const one of early)if(carrier(one))weight.set(carrier(one),(weight.get(carrier(one))??0)+one.sight*one.long)
const lively=new Set([...weight].sort((a,b)=>b[1]-a[1]).slice(0,most.twigs).map(([twig])=>twig))

// ---- bytes --------------------------------------------------------------------------------------
const blocks={},pieces=[];let used=0
function block(name,count,stride,fill){
  const bytes=new Uint8Array(Math.ceil(count*stride/4)*4);fill(new DataView(bytes.buffer))
  blocks[name]={offset:used,count,stride};pieces.push(bytes);used+=bytes.length
}
const share=v=>Math.round(255*clamp(v)),signed=v=>Math.round(127*clamp(v,-1,1)),id=v=>v<0?none:v
const setPlace=(view,o,p,[low,high]=box)=>p.forEach((v,k)=>view.setUint16(o+k*2,Math.round(65535*clamp((v-low[k])/(high[k]-low[k]))),true))
// A mesh with corners that are used again. held: [branch,s,twig,along].
function corners(){
  const list=[],index=[]
  return {list,index,
    add(p,n,held,last=0,sky=null,light=null){list.push({p,n,held,last,sky,light});return list.length-1},
    save(name,bounds=box){
      if(list.length>65535){console.log('TOO MANY',name,list.length,index.length/3);return}
      block(name,list.length,24,view=>list.forEach(({p,n,held,last,sky,light},i)=>{
        const o=i*24;setPlace(view,o,p,bounds);view.setUint16(o+6,id(held[2]),true);view.setUint16(o+8,id(held[0]),true);view.setUint8(o+10,share(held[1]));view.setUint8(o+11,share(held[3]))
        n.forEach((v,k)=>view.setInt8(o+12+k,signed(v)));view.setUint8(o+15,share(sky??openAt(p)*(name==='snow'?mix(.3,1,smooth(-.7,.35,n[1])):1)));(light??circuits(p)).forEach((v,k)=>view.setUint8(o+16+k,v));view.setUint8(o+20,last)
      }))
      block(name+'Index',index.length,2,view=>index.forEach((v,i)=>view.setUint16(i*2,v,true)))
    }}
}

// ---- wood ---------------------------------------------------------------------------------------
const wood=corners()
function pipe(points,radius,sides,held){
  let side,last=null
  points.forEach((q,i)=>{
    const t=unit(add(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)],-1))
    side=unit(side?add(side,t,-dot(side,t)):cross(t,Math.abs(t[1])<.8?[0,1,0]:[1,0,0]))
    const other=cross(t,side),r=radius(i),h=held(i),sky=openAt(q),light=circuits(q)
    const ring=Array.from({length:sides},(_,k)=>{const a=k/sides*TAU,m=add(side.map(v=>v*Math.cos(a)),other,Math.sin(a));return wood.add(add(q,m,r),m,h,share(r/.25),sky,light)})
    if(last)for(let k=0;k<sides;k++){const l=(k+1)%sides;wood.index.push(last[k],last[l],ring[l],last[k],ring[l],ring[k])}
    last=ring
  })
}
const stem=Array.from({length:40},(_,i)=>[foot[0]+.03*noise(i*.3,1,1),Math.max(.05,mix(-.1,top-.1,i/39)),foot[2]+.03*noise(i*.3,5,1)])
pipe(stem,i=>mix(.23,.016,i/39)+.09*Math.exp(-i/39*30),12,i=>[-1,stem[i][1]/top,-1,0])
const shown=new Map()
for(const one of early){
  if(!shown.has(one.b))shown.set(one.b,{deep:9,strands:new Map()})
  const b=shown.get(one.b),s=one.b.of[one.piece];if(one.inner)continue;b.deep=Math.min(b.deep,one.deep)
  if(s){const k=s.twig;b.strands.set(k,Math.min(b.strands.get(k)??9,one.deep))}
}
for(const [b,{deep,strands}] of shown){
  if(b.axis.length){
    const n=Math.max(3,Math.ceil(b.long/(deep<.5?.34:.6))),m=b.axis.length-1,line=Array.from({length:n+1},(_,i)=>{const q=i/n*m,j=Math.min(m-1,Math.floor(q));return add(b.axis[j].p,add(b.axis[j+1].p,b.axis[j].p,-1),q-j)})
    pipe(line,i=>Math.max(.0035,taper(b.long,i/n)),b.number>=0&&deep<.4&&b.long>1.6?4:3,i=>b.number<0?[-1,b.foot,-1,0]:[b.number,i/n,-1,0])
  }
  // side twigs that can be seen between their needles
  for(const [k,near] of strands){
    if(near>.1||k<0)continue
    const strand=b.strands.find(s=>s.twig===k&&(s.level===2||s.level===4));if(strand.long<.3)continue
    const n=strand.long>.8?2:1,p=b.pieces,line=Array.from({length:n+1},(_,i)=>{const j=strand.first+Math.min(strand.count-1,Math.floor(i/n*strand.count)),o=j*10;return i<n?[p[o],p[o+1],p[o+2]]:add([p[o],p[o+1],p[o+2]],[p[o+3],p[o+4],p[o+5]],p[o+6])})
    const t=twigOf(b,k);pipe(line,i=>mix(.0035+.0045*strand.long,.0022,i/n),3,i=>b.number<0?[-1,b.foot,-1,0]:t<0?[b.number,strand.s,-1,0]:[b.number,strand.s,t,i/n])
  }
}

// ---- snow ---------------------------------------------------------------------------------------
// Snow lies on a branch as one long soft body: thick over the wood, along the side twigs it gets thinner and
// ends before their tips. How much, that is said by the sky above and by the places where the wind lets it lie.
const snow=corners(),limit=1.5
// The sky is compared with what is usual at that height, or only the top would be white.
const bands=Array.from({length:14},()=>[])
for(const b of own)for(let i=0;i<b.axis.length;i++)if(b.axis[i].s>.35){const p=add(b.axis[i].p,[0,1,0],.12);bands[clamp(Math.floor(p[1]/top*14),0,13)].push(openAt(p))}
const usual=bands.map(l=>l.length?l.sort((a,b)=>a-b)[l.length>>1]:.2)
usual[0]=usual[1]
const usualAt=y=>{const q=clamp(y/top*14-.5,0,12.999),i=Math.floor(q);return mix(usual[i],usual[i+1],q-i)}
const loadAt=([x,y,z],sky)=>mix(-.2,.5,smooth(.3,1.2,sky/usualAt(y)))+.06*smooth(.8,.93,y/top)+.26*noise(x*1.5,y*2,z*1.5)+.10*noise(x*4.3+3,y*4.3,z*4.3)
const hush={quad(){}}
for(const b of branches){
  const all=[],lumps=[],from=[],{pieces:p,front}=b
  for(let i=0;i<p.length;i+=10){
    const [x,y,z,dx,dy,dz,long,s,on,level]=p.slice(i,i+10)
    if(level>2||s<.16||level===1&&s>.97)continue
    const mid=[x+dx*long*.5,y+dy*long*.5,z+dz*long*.5],load=loadAt(mid,openAt(add(mid,[0,1,0],.12)))+.14*smooth(.35,.65,s),full=clamp(load*1.9+.1)
    if(load<-.04)continue
    const end=.34+.5*full,out=on/end
    if(level===2&&out>1)continue
    // where a bulb or a ball hangs there is none
    if((lamps.get(lampKey(...mid))??[]).some(q=>Math.hypot(q.at[0]-mid[0],(q.at[1]-mid[1])*.6,q.at[2]-mid[2])<(q.kind==='glass'?.06:.035))||balls.some(q=>Math.hypot(...add(q.at,mid,-1))<q.size+.06))continue
    const thin=smooth(.72,.98,s),r=(level===1?mix(.11,.15,full):mix(.115,.075,out)*mix(.86,1.1,full))*mix(1,.8,thin)
    const lump=[mid[0],mid[1]+.03,mid[2],r,(level===1?mix(.065,.14,full):mix(.095,.03,out)*mix(.65,1.1,full))*mix(1,.58,thin),.024,(level===1?1:mix(1,.62,out))*mix(.55,1,clamp(full*2.2))]
    all.push(lump)
    let k=i/10;while(k>0&&b.deepOf?.[k]===undefined&&k>i/10-4)k--
    if(shown.has(b)&&(b.deepOf?.[k]??9)<(front>-.45?limit:.6)){lumps.push(lump);from.push([i/10,full,s,level===2?out:0])}
  }
  b.load=all.length?snowfall(hush,all,.06,null,0,.32,null)*60:0
  if(!lumps.length)continue
  const index=new Map(),grid=new Map(),key=(x,y,z)=>Math.floor(x/.12)*73856093^Math.floor(y/.12)*19349663^Math.floor(z/.12)*83492791
  lumps.forEach((l,i)=>{const k=key(l[0],l[1],l[2]);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i)})
  const corner=(q,n)=>{
    let k=index.get(q);if(k!==undefined)return k
    let best=9,near=0
    for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(let e=-1;e<2;e++)for(const i of grid.get(key(q[0]+a*.12,q[1]+c*.12,q[2]+e*.12))??[]){const l=lumps[i],d=Math.hypot(q[0]-l[0],(q[1]-l[1])*1.6,q[2]-l[2])/l[3];if(d<best){best=d;near=i}}
    const [piece,full,s,out]=from[near]
    // the thin parts far out go first, in patches, the thick body over the wood last
    const hold=clamp(.1+.26*s*s+.3*(1-full)+.24*out+.3*noise(q[0]*2.6+5,q[1]*2.6,q[2]*2.6)+.08*noise(q[0]*13,q[1]*13,q[2]*13),.04,.97)
    k=snow.add(q,n,grip(b,piece),share(hold));index.set(q,k);return k
  }
  snowfall({quad(a,c,d,e,na,nc,nd,ne){
    // the eye never moves: what looks away from it stays away, also when the bough tilts, and what needles always hide
    const v=add(eye,a,-1),n=add(add(na,nc),add(nd,ne));if(dot(n,v)<-1.1*Math.hypot(...v)||![a,d].some(q=>visible(b,q)))return
    const [i,j,k,l]=[corner(a,na),corner(c,nc),corner(d,nd),corner(e,ne)];snow.index.push(i,j,k,i,k,l)
  }},lumps,most.snowCell,null,.45,.32,()=>50,.05)
}
// the snow round the foot of the trunk stands still
const mound=snow.list.length
{
  const rows=8,around=40,wide=a=>1.05+.22*noise(Math.sin(a)*1.7,3,Math.cos(a)*1.7),ids=[]
  const spotAt=(i,k)=>{const a=k/around*TAU,r=wide(a)*i/rows,x=foot[0]+Math.sin(a)*r,z=foot[2]+Math.cos(a)*r,e=1-i/rows;return [x,e*e*(3-2*e)*(.2+.06*noise(x*1.7,1,z*1.7)+.03*noise(x*5,2,z*5)),z]}
  const look=(i,k)=>{if(!i)return [0,1,0];const q=cross(add(spotAt(Math.min(rows,i+1),k),spotAt(i-1,k),-1),add(spotAt(i,k+1),spotAt(i,k-1),-1));return unit(q[1]<0?q.map(v=>-v):q)}
  for(let i=0;i<=rows;i++)ids.push(Array.from({length:around},(_,k)=>snow.add(spotAt(i,k),look(i,k),[-1,0,-1,0],0)))
  for(let i=0;i<rows;i++)for(let k=0;k<around;k++){const l=(k+1)%around;snow.index.push(ids[i][k],ids[i+1][k],ids[i+1][l],ids[i][k],ids[i+1][l],ids[i][l])}
}

// ---- the last choice of the shoots --------------------------------------------------------------
// What the snow hides makes room for those that stand in front of it: from below a bough is green, not white.
{
  const cover=new Float32Array(W2*H2).fill(1e9)
  for(let i=0;i<snow.index.length;i+=3){
    const q=[0,1,2].map(k=>snow.list[snow.index[i+k]].p)
    for(const [a,b] of [[0,0],[1,0],[0,1],[.5,0],[0,.5],[.5,.5],[.25,.25]]){const [x,y,d]=pixel(q[0].map((v,k)=>v+(q[1][k]-v)*a+(q[2][k]-v)*b));for(let j=0;j<2;j++)for(let e=0;e<2;e++)if(x+e>=0&&y+j>=0&&x+e<W2&&y+j<H2){const o=x+e+(y+j)*W2;if(d<cover[o])cover[o]=d}}
  }
  for(const one of taken){
    let hidden=0,before=0
    for(const p of one.points){const [i,j,d]=pixel(p),s=i<0||j<0||i>=W2||j>=H2?1e9:cover[i+j*W2];if(d>s+.04)hidden++;else if(s-d<.4)before++}
    one.worth*=(1-.9*hidden/one.points.length)*(1+1.6*before/one.points.length)
  }
  taken.sort((a,b)=>b.worth-a.worth)
}
const shoots=taken.slice(0,most.shoots).filter(one=>one.sight>0)
// a random order that prefers what is seen well: every beginning of the list is a whole tree
shoots.forEach(one=>{one.rank=random()-.5*smooth(.1,.6,one.sight)});shoots.sort((a,b)=>a.rank-b.rank)

// Scraps of snow that are left where the rest is hidden, or that no twig carries any more, go away.
{
  const n=snow.list.length,up=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},bodies=new Map(),near=new Map(),key=p=>p.map(v=>Math.floor(v/.1)).join()
  for(let i=0;i<snow.index.length;i+=3){const r=find(snow.index[i]);up[find(snow.index[i+1])]=r;up[find(snow.index[i+2])]=r}
  const put=p=>{const k=key(p);if(!near.has(k))near.set(k,[]);near.get(k).push(p)}
  for(const {p} of wood.list)put(p);for(const one of shoots)for(const t of [0,.5,1])put(add(one.at,one.dir,one.long*t))
  for(let i=0;i<n;i++){const r=find(i);if(!bodies.has(r))bodies.set(r,[]);bodies.get(r).push(snow.list[i].p)}
  const stay=new Map([...bodies].map(([r,l])=>{
    const wide=Math.hypot(...[0,1,2].map(k=>l.reduce((m,p)=>Math.max(m,p[k]),-1e9)-l.reduce((m,p)=>Math.min(m,p[k]),1e9)))
    const held=l.some(p=>[-1,0,1].some(a=>[-1,0,1].some(b=>[-1,0,1].some(c=>near.get(key([p[0]+a*.1,p[1]+b*.1,p[2]+c*.1]))?.some(q=>Math.hypot(...add(p,q,-1))<.055)))))
    // the mound at the foot lies on the ground
    return [r,r>=mound||wide>=.17&&held]
  }))
  const number=new Map(),list=[],index=[]
  for(let i=0;i<snow.index.length;i+=3)if(stay.get(find(snow.index[i])))for(let k=0;k<3;k++){const c=snow.index[i+k];if(!number.has(c)){number.set(c,list.length);list.push(snow.list[c])}index.push(number.get(c))}
  snow.list.splice(0,n);snow.index.splice(0,snow.index.length);for(const c of list)snow.list.push(c);for(const c of index)snow.index.push(c)
}

// ---- star ---------------------------------------------------------------------------------------
function solid(list,held,sky){
  const m=corners(),known=new Map()
  list.forEach(({skin,p,n})=>{for(let i=0;i<p.length;i+=3){const q=[p[i],p[i+1],p[i+2]],r=[n[i],n[i+1],n[i+2]],k=skin+q.map(v=>v.toFixed(4))+r.map(v=>v.toFixed(1));let c=known.get(k);if(c===undefined){c=m.add(q,r,held,skin==='frost'?1:0,sky,[0,0,0,0]);known.set(k,c)}m.index.push(c)}})
  return m
}
const flake=[],gold={brass:heap('brass',flake),frost:heap('frost',flake)},crown=[foot[0],top+.5,foot[2]]
const front=place(crown,Math.atan2(facing[0],facing[2])*.8,.2),panes=snowflake({brass:gold.brass,glass:gold.frost},front)
turned(gold.brass,place([foot[0],top-.22,foot[2]]),[[.038,0],[.054,.04],[.036,.1],[.026,.34],[.034,.46],[0,.5]],12)
gold.brass.flush();gold.frost.flush()
const star=solid(flake,[-1,1,-1,0],1)

// ---- weights of the twigs, ornaments ------------------------------------------------------------
const held=(b,p)=>{const [n,s,t,a]=grip(b,p);return [n,+s.toFixed(3),t,+a.toFixed(2)]}
const both=([a,c,share])=>[...held(...a),...held(...c),+share.toFixed(2)]
const r3=v=>Math.round(v*1e3)/1e3,two=['branch','s','twig','along','branch2','s2','twig2','along2','share']
const tied={
  bulbs:{fields:['x','y','z','size','circuit','u','glass','tone',...two],rows:bulbs.map(b=>[...b.at.map(r3),+b.size.toFixed(4),b.circuit,+b.u.toFixed(4),b.kind==='glass'?1:0,b.tone,...both(b.grips)])},
  balls:{fields:['x','y','z','size','skin','ribbed','hang','branch','s','twig','along'],rows:balls.map(b=>[...b.at.map(r3),+b.size.toFixed(4),b.skin,b.ribbed?1:0,r3(b.hang),...held(...b.grip)])},
  wireFields:['x','y','z','u',...two],wires:wires.map(w=>({circuit:w.circuit,points:w.points.map((p,i)=>[...p.slice(0,3).map(r3),+p[8].toFixed(3),...both(w.grips[i])])})),
}
const shootRows=shoots.map(one=>{
  const tip=one.level===1?1:one.tip,h=grip(one.b,one.piece),mid=add(one.at,one.dir,one.long/2)
  return {one,h,sky:openAt(mid),light:circuits(mid),tone:clamp(.16+.34*smooth(.25,.9,one.s)+.4*tip*tip+.22*(random()-.5)-.2*smooth(.5,2,one.deep))}
})
// needles and wood of every strand rest on its side twig
for(const b of own)b.strands.forEach(s=>{const row=b.twigs[s.twig]?.row;if(row){row.mass+=s.long*.018;row.area+=s.long*.03*.75}})
for(const b of own){const rows=b.twigs.filter(t=>t.row),all=b.twigs.reduce((v,t)=>v+t.long,0);for(const t of rows)t.row.snow=b.load*.7*t.long/all}

wood.save('wood');snow.save('snow');star.save('star')
block('kinds',kindCorners.length,16,view=>kindCorners.forEach(([p,n,tip,side],i)=>{const o=i*16;p.forEach((v,k)=>view.setInt16(o+k*2,Math.round(v/.2*16384),true));n.forEach((v,k)=>view.setInt8(o+6+k,signed(v)));view.setUint8(o+9,share(tip));side.forEach((v,k)=>view.setInt8(o+10+k,signed(v/.004)))}))
block('shoots',shootRows.length,24,view=>shootRows.forEach(({one,h,sky,light,tone},i)=>{
  const o=i*24;setPlace(view,o,one.at);view.setUint16(o+6,id(h[2]),true);view.setUint16(o+8,id(h[0]),true);view.setUint8(o+10,share(h[1]));view.setUint8(o+11,share(h[3]))
  one.dir.forEach((v,k)=>view.setInt8(o+12+k,signed(v)));view.setUint8(o+15,one.kind);view.setUint8(o+16,Math.floor(one.roll*255));view.setUint8(o+17,share(one.long/.2))
  view.setUint8(o+18,share(sky));view.setUint8(o+19,share(tone));light.forEach((v,k)=>view.setUint8(o+20+k,v))
}))
// fine snow on the upper side of the shoots, most of it round the cushions
block('powder',shootRows.length,1,view=>shootRows.forEach(({one,sky},i)=>{const p=add(one.at,one.dir,one.long/2);view.setUint8(i,share(one.inner?0:smooth(-.3,.28,loadAt(p,openAt(add(p,[0,1,0],.12))))*mix(.65,1,random())))}))
block('twigs',twigs.length,48,view=>twigs.forEach((t,i)=>[...t.p,t.branch,...t.d,t.s,t.long,t.mass,t.area,t.snow].forEach((v,k)=>view.setFloat32(i*48+k*4,v,true))))

const axisOf=b=>Array.from({length:8},(_,i)=>{const n=b.axis.length-1,q=i/7*n,j=Math.min(n-1,Math.floor(q));return add(b.axis[j].p,add(b.axis[j+1].p,b.axis[j].p,-1),q-j).map(r3)})
const round=v=>Array.isArray(v)?v.map(round):typeof v==='number'?r3(v):v
const data={top,foot,box,blocks,kinds,
  branches:own.map(b=>{const w=weigh({members:[b]});return {axis:axisOf(b),length:r3(b.long),thick:+w.thick.toFixed(4),mass:r3(w.mass),snow:r3(b.load),area:r3(w.area)}}),
  star:{at:crown.map(r3),normal:round(front.turn([0,0,1])),radius:.8,panes:round(panes)},...tied}
mkdirSync(out,{recursive:true})
const bin=Buffer.concat(pieces),text=JSON.stringify(data)
writeFileSync(out+'/fir.bin',bin);writeFileSync(out+'/fir.json',text)
const needles=shoots.length,tri=l=>needles*(kinds[0][l].count/3)
console.log('places',places.length,'taken',taken.length,'never seen',never,'shoots',shoots.length,'twigs',twigs.length,'branches',own.length)
console.log('usual sky by height',usual.map(v=>v.toFixed(2)).join(' '));console.log('inner',shoots.filter(s=>s.inner).length,'wood of twigs',wood.list.length,'snow corners',snow.list.length);console.log('triangles: wood',wood.index.length/3,'snow',snow.index.length/3,'star',star.index.length/3,'shoots with 40 20 10 needles',tri(0),tri(1),tri(2))
console.log('bytes',Object.entries(blocks).map(([k,b])=>k+' '+(b.count*b.stride/1024).toFixed(0)).join(', '),'KB | bin',(bin.length/1048576).toFixed(2),'json',(text.length/1048576).toFixed(2),'MB |',((Date.now()-started)/1000).toFixed(1),'s')
