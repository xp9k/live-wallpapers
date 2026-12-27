// The tall fir of the courtyard with its lights, balls and snowflake of glass and brass.
// Everything is triangles in the metres of layout.js, in its place already:
// the meshes have no transforms. One pixel of the 4K picture is a centimetre here, so a needle is
// a little longer and wider than a real one: it must be seen as a line, not as a grey veil.
const TAU=Math.PI*2
const foot=[-6.5,0,-24],eye=[0,2.3,0],top=14.75
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
const dice=n=>()=>{n=n+0x6d2b79f5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
// Smooth noise -1..1.
const hash=(x,y,z)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);h^=h>>>16;return (h&65535)/32767.5-1}
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);x-=i;y-=j;z-=k
  x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
  const a=mix(hash(i,j,k),hash(i+1,j,k),x),b=mix(hash(i,j+1,k),hash(i+1,j+1,k),x)
  const c=mix(hash(i,j,k+1),hash(i+1,j,k+1),x),d=mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),x)
  return mix(mix(a,b,y),mix(c,d,y),z)
}
// A smooth line through the points.
function curve(points,parts=8){
  const out=[],n=points.length,at=i=>points[clamp(i,0,n-1)]
  for(let i=0;i<n-1;i++)for(let k=0;k<parts;k++){
    const t=k/parts,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    out.push(b.map((v,j)=>.5*(2*v+(c[j]-a[j])*t+(2*a[j]-5*v+4*c[j]-d[j])*t*t+(3*v-a[j]-3*c[j]+d[j])*t*t*t)))
  }
  out.push(points[n-1])
  return out
}

// ---- triangles ----------------------------------------------------------------------------------
// The triangles of one skin, in arrays that grow; full arrays become meshes.
function heap(skin,meshes,most=1200000){
  let p=new Float32Array(9<<10),n=new Float32Array(9<<10),used=0
  const self={
    room(){
      if(used+9<=p.length)return
      if(p.length>=most*9)return self.flush()
      const size=Math.min(most*9,p.length*2),q=new Float32Array(size),m=new Float32Array(size)
      q.set(p);m.set(n);p=q;n=m
    },
    corner(x,y,z,a,b,c){p[used]=x;p[used+1]=y;p[used+2]=z;n[used]=a;n[used+1]=b;n[used+2]=c;used+=3},
    // The front is where the normals look.
    tri(a,b,c,na,nb=na,nc=na){
      const g=cross(add(b,a,-1),add(c,a,-1))
      if(dot(g,add(add(na,nb),nc))<0){[b,c,nb,nc]=[c,b,nc,nb]}
      self.room()
      self.corner(...a,...na);self.corner(...b,...nb);self.corner(...c,...nc)
    },
    quad(a,b,c,d,na,nb=na,nc=na,nd=na){self.tri(a,b,c,na,nb,nc);self.tri(a,c,d,na,nc,nd)},
    flush(){if(used)meshes.push({skin,p:p.slice(0,used),n:n.slice(0,used)});used=0}}
  return self
}
// A place with its own directions: right, up, front.
const place=(at,yaw=0,pitch=0,roll=0)=>{
  const [a,b]=[Math.cos(yaw),Math.sin(yaw)],[c,d]=[Math.cos(pitch),Math.sin(pitch)],[e,f]=[Math.cos(roll),Math.sin(roll)]
  const turn=([x,y,z])=>{[x,y]=[x*e-y*f,x*f+y*e];[y,z]=[y*c-z*d,y*d+z*c];return [x*a+z*b,y,-x*b+z*a]}
  return {turn,to:v=>add(at,turn(v))}
}
const inside=(outer,at,yaw=0,pitch=0,roll=0)=>{const inner=place(at,yaw,pitch,roll);return {turn:v=>outer.turn(inner.turn(v)),to:v=>outer.to(inner.to(v))}}
// Round pipe along the points.
function tube(h,points,radius,sides=5){
  let side
  const rings=points.map((q,i)=>{
    const t=unit(add(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)],-1))
    side=unit(side?add(side,t,-dot(side,t)):cross(t,Math.abs(t[1])<.8?[0,1,0]:[1,0,0]))
    const other=cross(t,side),r=typeof radius==='number'?radius:radius(i/(points.length-1))
    return Array.from({length:sides},(_,k)=>{const a=k/sides*TAU,m=add(add([0,0,0],side,Math.cos(a)),other,Math.sin(a));return [add(q,m,r),m]})
  })
  for(let i=1;i<rings.length;i++)for(let k=0;k<sides;k++){
    const [a,b,c,d]=[rings[i-1][k],rings[i-1][(k+1)%sides],rings[i][(k+1)%sides],rings[i][k]]
    h.quad(a[0],b[0],c[0],d[0],a[1],b[1],c[1],d[1])
  }
}
// A body turned on a lathe: outline [[radius, height], ...] from below. ribs and deep: a fluted wall.
function turned(h,f,outline,sides=16,ribs=0,deep=0){
  const rings=outline.map(([r,y],i)=>{
    const a=outline[Math.max(0,i-1)],b=outline[Math.min(outline.length-1,i+1)],m=Math.hypot(b[0]-a[0],b[1]-a[1])||1,out=(b[1]-a[1])/m,up=-(b[0]-a[0])/m
    return Array.from({length:sides+1},(_,k)=>{
      const t=k/sides*TAU,q=r*(1-deep*(.5+.5*Math.cos(t*ribs))),lean=-deep*ribs*.5*Math.sin(t*ribs)*out,c=Math.cos(t),s=Math.sin(t)
      return [f.to([q*c,y,q*s]),f.turn(unit([out*c+lean*s,up,out*s-lean*c]))]
    })
  })
  for(let i=1;i<rings.length;i++)for(let k=0;k<sides;k++){
    const [a,b,c,d]=[rings[i-1][k],rings[i-1][k+1],rings[i][k+1],rings[i][k]]
    if(outline[i-1][0]>1e-5)h.tri(a[0],b[0],c[0],a[1],b[1],c[1])
    if(outline[i][0]>1e-5)h.tri(a[0],c[0],d[0],a[1],c[1],d[1])
  }
}
const ball=(r,steps=10,from=-1,to=1)=>Array.from({length:steps+1},(_,i)=>{const a=mix(from,to,i/steps)*Math.PI/2;return [Math.abs(Math.cos(a))<1e-6?0:r*Math.cos(a),r*Math.sin(a)]})
// ---- snow ---------------------------------------------------------------------------------------
// Lying snow: soft lumps [x,y,z, radius, up, down, weight] melt into one body; its skin is found on a
// grid. cut(x,y,z) takes snow away. The noise gives the edge its crumbs. firm: how much must come
// together; above 1 a lump alone leaves nothing. least(height): corners that a body must have to stay,
// smaller crumbs would hang in the air. Gives back the cubic metres.
let field=new Float32Array(1),mark=new Int32Array(1)
function snowfall(h,lumps,cell=.022,cut=null,rough=1,firm=.25,least=null,grain=.16){
  if(!lumps.length)return 0
  const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9]
  for(const [x,y,z,r,u,d] of lumps){
    low[0]=Math.min(low[0],x-r);low[1]=Math.min(low[1],y-d);low[2]=Math.min(low[2],z-r)
    high[0]=Math.max(high[0],x+r);high[1]=Math.max(high[1],y+u);high[2]=Math.max(high[2],z+r)
  }
  const [X,Y,Z]=low.map((v,i)=>Math.ceil((high[i]-v)/cell)+4),[ox,oy,oz]=low.map(v=>v-1.5*cell),row=X,sheet=X*Y,size=sheet*Z
  if(field.length<size){field=new Float32Array(size);mark=new Int32Array(size)}else field.fill(0,0,size)
  for(const [x,y,z,r,u,d,w=1] of lumps){
    const a=[(x-r-ox)/cell,(y-d-oy)/cell,(z-r-oz)/cell].map(Math.ceil),b=[(x+r-ox)/cell,(y+u-oy)/cell,(z+r-oz)/cell].map(Math.floor)
    for(let k=a[2];k<=b[2];k++)for(let j=a[1];j<=b[1];j++){
      const dz=(oz+k*cell-z)/r,dy=oy+j*cell-y,v=dy/(dy>0?u:d),rest=1-dz*dz-v*v
      if(rest<=0)continue
      for(let i=a[0];i<=b[0];i++){const dx=(ox+i*cell-x)/r,q=rest-dx*dx;if(q>0)field[i+j*row+k*sheet]+=w*q*q}
    }
  }
  let full=0
  for(let k=0,o=0;k<Z;k++)for(let j=0;j<Y;j++)for(let i=0;i<X;i++,o++){
    const v=field[o]
    if(v>.02){
      const x=ox+i*cell,y=oy+j*cell,z=oz+k*cell
      field[o]=cut&&cut(x,y,z)?-.1:v<firm*5?v-firm*(1+rough*(.5*noise(x*11,y*11,z*11)+.4*noise(x*27+9,y*27,z*27))):v-firm
      if(field[o]>0)full++
    }else field[o]=-firm
  }
  const steps=[0,1,row,row+1,sheet,sheet+1,sheet+row,sheet+row+1],points=[],normals=[],f=new Float32Array(8)
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0,o=j*row+k*sheet;i<X-1;i++,o++){
    let signs=0
    for(let c=0;c<8;c++)if((f[c]=field[o+steps[c]])>0)signs|=1<<c
    if(!signs||signs===255)continue
    let x=0,y=0,z=0,n=0
    for(let c=0;c<8;c++)for(let bit=1;bit<8;bit*=2)if(!(c&bit)&&(f[c]>0)!==(f[c|bit]>0)){
      const t=f[c]/(f[c]-f[c|bit]);n++
      x+=(c&1)+(bit===1?t:0);y+=(c>>1&1)+(bit===2?t:0);z+=(c>>2)+(bit===4?t:0)
    }
    mark[o]=points.length
    points.push([ox+(i+x/n)*cell,oy+(j+y/n)*cell,oz+(k+z/n)*cell])
    const g=unit([f[0]+f[2]+f[4]+f[6]-f[1]-f[3]-f[5]-f[7],f[0]+f[1]+f[4]+f[5]-f[2]-f[3]-f[6]-f[7],f[0]+f[1]+f[2]+f[3]-f[4]-f[5]-f[6]-f[7]]),s=points.length*3
    normals.push(unit([g[0]+grain*hash(s,1,7),g[1]+grain*hash(s,2,7),g[2]+grain*hash(s,3,7)]))
  }
  const ways=[[1,row,sheet],[row,sheet,1],[sheet,1,row]],faces=[],whole=new Int32Array(points.length).map((_,i)=>i),head=i=>{while(whole[i]!==i)i=whole[i]=whole[whole[i]];return i}
  for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1,o=1+j*row+k*sheet;i<X-1;i++,o++){
    const full=field[o]>0
    for(const [s,a,b] of ways)if(full!==field[o+s]>0){
      const q=[mark[o-a-b],mark[o-b],mark[o],mark[o-a]],m=normals[q[0]],c=points[q[0]],r=head(q[0])
      for(let k=1;k<4;k++)whole[head(q[k])]=r
      // nobody sees the side that looks down and away from us
      if(m[1]<.1&&m[0]*(eye[0]-c[0])+m[1]*(eye[1]-c[1])+m[2]*(eye[2]-c[2])<-.12*Math.hypot(c[0],c[1]-eye[1],c[2]))continue
      faces.push(q)
    }
  }
  const sizes=new Int32Array(points.length)
  for(let i=0;i<points.length;i++)sizes[head(i)]++
  for(const q of faces)if(!least||sizes[head(q[0])]>=least(points[q[0]][1]))h.quad(...q.map(c=>points[c]),...q.map(c=>normals[c]))
  return full*cell**3
}

// ---- the tree -----------------------------------------------------------------------------------
// How far the branches reach at a height, 0 at the lowest, 1 at the top.
const reach=t=>(4.75*Math.pow(1-t,.96)+.14)*(1-.06*Math.exp(-t*14))
const lowest=1.75
// Direction from the trunk to the viewer, seen from above.
const facing=unit([eye[0]-foot[0],0,eye[2]-foot[2]])

// The branches of the tree. pieces: the twigs as short straight parts, ten numbers each:
// x,y,z, direction, length, place on the branch 0..1, place on the twig 0..1, level
// (1 branch, 2 side twig, 3 its twigs, 4 hangs down, 5 stands up).
function grow(first){
  let source=first
  const random=()=>source(),short=[]
  const between=(a,b)=>a+(b-a)*random(),branches=[]
  // still: it goes with the trunk
  function branch(y,angle,scale,still=false){
    // The tree has grown fuller on some sides than on others.
    const t=clamp((y-lowest)/(top-lowest)),long=reach(t)*scale*(1+mix(.07,.12,smooth(0,.15,t))*noise(Math.sin(angle)*1.6,y*.6,Math.cos(angle)*1.6+4)),parts=Math.max(5,Math.ceil(long/.12)),step=long/parts
    // Low branches are long, hang down and turn up at the end; high ones rise.
    let rise=mix(-.1,.55,Math.pow(t,1.5))+between(-.1,.1)
    const sag=mix(.54,.32,t)*between(.8,1.25),lift=mix(.95,.4,t)*between(.75,1.3),bend=between(-.22,.22)
    const axis=[],pieces=[],strands=[],twigs=[]
    let own=-1
    // the lowest ones keep their tips well above the snow, a piece of the trunk stays free
    for(let k=0;k<12;k++){let h=y,least=y;for(let i=0;i<parts;i++){const s=i/parts;h+=Math.sin(rise-1.6*sag*s+lift*s*s)*step;least=Math.min(least,h)}if(least>1.15)break;rise+=.05}
    let p=[foot[0]+Math.sin(angle)*.05,y,foot[2]+Math.cos(angle)*.05]
    for(let i=0;i<=parts;i++){
      const s=i/parts,e=Math.max(rise-1.6*sag*s+lift*s*s,p[1]<.3?.02:-2),a=angle+bend*s,d=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)]
      axis.push({p,d,s})
      p=add(p,d,step)
    }
    const at=s=>{const i=Math.min(parts-1,Math.floor(s*parts)),k=s*parts-i;return {p:add(axis[i].p,add(axis[i+1].p,axis[i].p,-1),k),d:axis[i].d}}
    // A twig: bends forward and hangs a little.
    // strands: first piece, how many, level, the side twig that carries it and the place on that one.
    function twig(p,d,long,s,level,hang,ahead,on=0){
      const n=Math.max(1,Math.round(long/.055)),step=long/n
      if(level===2||level===4){own=twigs.length;twigs.push({p,d,long,s,level})}
      strands.push({first:pieces.length/10,count:n,level,s,long,twig:own,on})
      for(let i=0;i<n;i++){
        if(p[1]<.9&&d[1]<0)d=unit([d[0],d[1]*smooth(.68,.9,p[1]),d[2]])
        pieces.push(p[0],p[1],p[2],d[0],d[1],d[2],step,s,(i+.5)/n,level)
        p=add(p,d,step)
        d=unit([d[0]+ahead[0]*.07+between(-.04,.04),d[1]-hang+between(-.04,.04),d[2]+ahead[2]*.07+between(-.04,.04)])
      }
    }
    for(let i=1;i<=parts;i++){const a=axis[i-1];pieces.push(...a.p,...a.d,step,a.s,a.s,1)}
    // The fan of side twigs, widest before the middle, pointed at the end.
    const wide=Math.min(1.5,long*mix(.42,.52,t))*between(.88,1.12)
    let side=random()<.5?1:-1
    for(let s=.1+.02*random();s<.985;s+=between(.08,.115)/long){
      const {p,d}=at(s),right=unit(cross(d,[0,1,0])),up=cross(right,d)
      const l=Math.max(.07,wide*Math.pow(Math.sin(Math.PI*Math.pow(clamp(s*.93+.05),.8)),.8)*between(.72,1.12)*(s>.9?.8:1))
      side=-side
      const open=between(.8,1.05),go=unit(add(add(add([0,0,0],d,Math.cos(open)),right,side*Math.sin(open)),up,between(-.3,.12)))
      const start=pieces.length
      twig(p,go,l,s,2,mix(.06,.03,t)*Math.min(1,.8/l),d)
      const many=(pieces.length-start)/10
      // the third order, on both sides of the longer ones
      if(l>.2){
        let turn=1
        for(let q=.1+.05*random();q<l-.05;q+=between(.07,.1)){
          const k=q/l,i=start+Math.min(many-1,Math.floor(k*many))*10,base=add(pieces.slice(i,i+3),pieces.slice(i+3,i+6),k*l-(i-start)/10*l/many),m=Math.min(.34,(l-q)*.6+.05)*between(.7,1.1),o=between(.7,1)
          const flat=unit(cross(go,up))
          turn=-turn
          // now and then one stands up through the snow
          const high=random()<.16
          twig(base,unit(add(add(add([0,0,0],go,Math.cos(o)),flat,turn*Math.sin(o)),up,high?between(.4,.8):between(-.2,.08))),m,s,high?5:3,high?.01:.05,d,k)
        }
      }
      // some hang under the branch and close the view to the trunk
      if(random()<.75&&p[1]>1.25)twig(add(p,up,-.01),unit([d[0]*.4+between(-.3,.3),-1,d[2]*.4+between(-.3,.3)]),between(.16,.5)*mix(1,.6,t),s,4,.05,d)
    }
    branches.push({axis,pieces,strands,twigs,t,long,angle,inner:still,front:Math.sin(angle)*facing[0]+Math.cos(angle)*facing[2]})
  }
  let y=lowest,turn=random()*TAU
  while(y<top-.35){
    const t=(y-lowest)/(top-lowest),n=Math.round(mix(7,5,t)),gap=mix(.62,.4,clamp(t/.72))*mix(1,.56,smooth(.68,.8,t))
    // high up every second one is so short that it goes with the trunk
    const still=()=>t>.74&&random()<.55
    // here and there a branch is missing: the dark of the tree shows
    const gone=a=>t>.1&&t<.7&&Math.abs(Math.sin(a)*facing[2]-Math.cos(a)*facing[0])<.7&&noise(Math.sin(a)*2.1+7,y*1.1,Math.cos(a)*2.1)<-.55
    // behind the trunk nobody misses one
    const behind=a=>Math.sin(a)*facing[0]+Math.cos(a)*facing[2]<-.45
    turn+=TAU/n*.5+between(-.2,.2)
    for(let i=0;i<n;i++){
      const a=turn+i/n*TAU+between(-.2,.2)
      if(gone(a)||behind(a)&&random()<.3)short.push([y,a,.4]);else branch(y+between(-.12,.12),a,random()<.1?between(.75,.85):between(.9,1.05),still())
      if(t<.97)for(const q of [.3,.75])short.push([y+gap*((i*.618+q)%1),turn+(i+q)/n*TAU,mix(.27,.55,smooth(.6,.8,t))])
      const b=turn+(i+.5)/n*TAU+between(-.25,.25)
      if(random()<(behind(b)?.12:.42)&&!gone(b))branch(y+gap*between(.3,.7),b,between(.62,.95),still())
    }
    y+=gap*between(.9,1.08)
  }
  // the leader and the last small branches round it
  for(let i=0;i<6;i++)branch(top-.33+.03*i,i*2.4,1.5)
  const pieces=[]
  for(let i=0;i<11;i++)pieces.push(foot[0],top-.6+i*.055,foot[2],0,1,0,.055,1,.5,1)
  branches.push({axis:[],pieces,strands:[],twigs:[],t:1,long:.6,angle:0,inner:true,front:1})
  // Short ones in the gaps and close to the trunk hide it. Their own dice leave the others as they are.
  source=dice(77)
  for(const [y,angle,scale] of short)branch(y,angle+between(-.2,.2),scale*between(.75,1.25),true)
  return branches
}

// ---- boughs -------------------------------------------------------------------------------------
// Nobody can move six hundred branches one by one: neighbours that grow side by side swing as one
// bough. Short ones at the trunk and the very top belong to the trunk, number -1.
const parts=8
function tie(branches,most=106){
  const free=branches.filter(b=>{b.bough=-1;return !b.inner&&b.t<.95&&b.long>reach(b.t)*.62})
  // Two branches are near each other when their feet and their tips are. Behind the tree fewer boughs will do.
  const marks=free.map(b=>{const tip=b.axis.at(-1).p,k=mix(.72,1,smooth(-.45,.05,b.front));return [(tip[0]-foot[0])*k,tip[1]*1.3*k,(tip[2]-foot[2])*k,b.axis[0].p[1]*1.3*k]})
  const off=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2+(a[3]-b[3])**2
  let seeds=[marks[0]]
  const far=marks.map(m=>off(m,seeds[0]))
  while(seeds.length<Math.min(most,free.length)){
    const i=far.indexOf(Math.max(...far));seeds.push(marks[i]);marks.forEach((m,k)=>{far[k]=Math.min(far[k],off(m,marks[i]))})
  }
  let own=[]
  for(let round=0;round<12;round++){
    own=marks.map(m=>{let best=0,d=1e9;seeds.forEach((s,k)=>{const e=off(m,s);if(e<d){d=e;best=k}});return best})
    seeds=seeds.map((s,k)=>{const sum=[0,0,0,0];let n=0;marks.forEach((m,i)=>{if(own[i]===k){const w=free[i].long**2;n+=w;m.forEach((v,j)=>{sum[j]+=v*w})}});return n?sum.map(v=>v/n):s})
  }
  const boughs=seeds.map((_,k)=>{
    const members=free.filter((_,i)=>own[i]===k)
    if(!members.length)return null
    const main=members.reduce((a,b)=>b.long>a.long?b:a),n=main.axis.length-1 // its line is the line of its longest branch
    const axis=Array.from({length:parts},(_,i)=>{const q=i/(parts-1)*n,j=Math.min(n-1,Math.floor(q));return add(main.axis[j].p,add(main.axis[j+1].p,main.axis[j].p,-1),q-j)})
    return {members,axis,length:main.long,front:main.front}
  }).filter(Boolean)
  // short branches go with the bough that is nearest to their middle and their tip
  for(const b of branches)if(!b.inner&&b.t<.95&&!free.includes(b)){
    const off=axis=>[.5,1].reduce((sum,s)=>{const p=b.axis[Math.round(s*(b.axis.length-1))].p;return sum+Math.min(...axis.map(q=>Math.hypot(...add(p,q,-1))))},0)
    boughs.reduce((best,one)=>{const d=off(one.axis);return d<best[0]?[d,one]:best},[1e9,null])[1].members.push(b)
  }
  // the farthest first
  const away=b=>Math.hypot(...add(b.axis[4],eye,-1))
  boughs.sort((a,b)=>away(b)-away(a))
  boughs.forEach((bough,k)=>{for(const b of bough.members)b.bough=k})
  return boughs
}
// The place of a point along the line of a bough, 0 at the stem, 1 at the tip. The renderer and the simulation use the same.
export function along(axis,[x,y,z]){
  let best=1e9,at=0
  for(let i=0;i<axis.length-1;i++){
    const a=axis[i],b=axis[i+1],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],k=clamp(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]))
    const e=(a[0]+d[0]*k-x)**2+(a[1]+d[1]*k-y)**2+(a[2]+d[2]*k-z)**2
    if(e<best){best=e;at=(i+k)/(axis.length-1)}
  }
  return at
}
const wood=850,shoot=.018,powder=95 // kg in a cubic metre of green wood, of a metre of twig with needles, in a cubic metre of snow
const thickness=long=>.012+.0075*long,taper=(long,s)=>mix(thickness(long),.004,Math.pow(s,.7))
// What the simulation wants to know about a bough: kilograms, the area the wind meets.
function weigh({members}){
  let mass=0,stiff=0
  const cell=.08,cells=[new Set(),new Set()]
  for(const {pieces,long,axis} of members){
    stiff+=thickness(long)**4
    for(let i=0;i<axis.length-1;i++)mass+=Math.PI*taper(long,axis[i].s)**2*long/(axis.length-1)*wood
    for(let i=0;i<pieces.length;i+=10){
      if(pieces[i+9]>1)mass+=pieces[i+6]*shoot
      const y=Math.floor(pieces[i+1]/cell)*4096
      cells[0].add(y+Math.floor(pieces[i]/cell));cells[1].add(y+Math.floor(pieces[i+2]/cell))
    }
  }
  // a bough of needles lets a quarter of the wind through
  return {thick:Math.pow(stiff,.25),mass,area:(cells[0].size+cells[1].size)/2*cell*cell*.75}
}
// How often a twig is covered by others that stand nearer to us, for the branches of the list.
function look(branches,name){
  const cell=.0024,wide=440,high=420,left=foot[0]/-foot[2]-wide/2*cell,low=-.16,closed=new Float32Array(wide*high),order=[]
  branches.forEach((branch,b)=>{
    const {pieces}=branch;branch[name]=new Float32Array(pieces.length/10)
    for(let i=0;i<pieces.length;i+=10)order.push([Math.hypot(pieces[i],pieces[i+1]-eye[1],pieces[i+2]),b,i])
  })
  order.sort((a,b)=>a[0]-b[0])
  for(const [,b,i] of order){
    const {pieces}=branches[b],x=Math.round((pieces[i]/-pieces[i+2]-left)/cell),y=Math.round(((pieces[i+1]-eye[1])/-pieces[i+2]-low)/cell)
    let sum=0
    for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++){const c=clamp(x+j,0,wide-1)+clamp(y+k,0,high-1)*wide;sum+=closed[c];closed[c]+=.075*pieces[i+6]/.055}
    branches[b][name][i/10]=sum/9
  }
}
// seen: how carefully a twig is drawn, 0..1. Every bough is a picture of its own and must be whole when its
// neighbours move away; only what lies deep behind many others gets fewer needles.
function appear(branches,boughs){
  look(branches,'deep')
  const lists=[branches.filter(b=>b.bough<0),...boughs.map(b=>b.members)]
  for(const list of lists){
    look(list,'own')
    for(const b of list)b.seen=b.own.map((v,i)=>(1-smooth(1.5,3,v))*(1-.62*smooth(3,8,b.deep[i])))
  }
}

// Needles stand round the twig, point forward and up; each is one slim triangle that turns its flat side to us.
function needles(green,white,brown,branches,open,random){
  for(const {pieces,seen} of branches)for(let i=0;i<pieces.length;i+=10){
    const [px,py,pz,dx,dy,dz,step,s,along,level]=pieces.slice(i,i+10)
    if(level===1&&s<.2)continue
    const near=seen[i/10]>.3,dense=mix(34,290,seen[i/10]),many=Math.floor(step*dense+random())
    let ax=dz,az=-dx,l=Math.hypot(ax,az)
    if(l<.05){ax=1;az=0;l=1}
    ax/=l;az/=l
    // up, square to the twig
    const bx=dy*az,by=dz*ax-dx*az,bz=-dy*ax
    let ex=eye[0]-px,ey=eye[1]-py,ez=eye[2]-pz;const el=Math.hypot(ex,ey,ez);ex/=el;ey/=el;ez/=el
    let ox=px-foot[0],oz=pz-foot[2];const ol=Math.hypot(ox,oz)+.3;ox/=ol;oz/=ol
    const frost=near?.09*smooth(.3,.7,s)*clamp(.5+1.2*noise(px*2.3,py*2.3,pz*2.3)):0,dry=s<.45?.25*(1-s/.45):0
    for(let k=0;k<many;k++){
      const q=step*random(),x=px+dx*q,y=py+dy*q,z=pz+dz*q
      if(!open(x,y,z))continue
      // fewer look down
      let a=random()*TAU;if(Math.sin(a)<-.5&&random()<.6)a=-a
      const c=Math.cos(a),u=Math.sin(a),rx=ax*c+bx*u,ry=by*u,rz=az*c+bz*u
      const lean=.62+.3*random(),fw=Math.sqrt(1-lean*lean),size=(near?.05:.06)*(.7+.45*random())*(along>.9?.8:1)
      const nx=dx*fw+rx*lean,ny=dy*fw+ry*lean,nz=dz*fw+rz*lean
      // its width lies across our view, more or less
      const jx=ex+random()-.5,jy=ey+random()-.5,jz=ez+random()-.5
      let wx=ny*jz-nz*jy,wy=nz*jx-nx*jz,wz=nx*jy-ny*jx
      const w=(near?.0034:.0078)/(Math.hypot(wx,wy,wz)||1);wx*=w;wy*=w;wz*=w
      let mx=rx*.6+ox*.45+ex*.25,my=ry*.6+.35,mz=rz*.6+oz*.45+ez*.25;const m=Math.hypot(mx,my,mz)||1;mx/=m;my/=m;mz/=m
      const cold=u>.1&&random()<frost,h=cold?white:random()<dry?brown:green,long=cold?size*.6:size
      h.room()
      h.corner(x-wx,y-wy,z-wz,mx,my,mz)
      h.corner(x+wx,y+wy,z+wz,mx,my,mz)
      h.corner(x+nx*long,y+ny*long,z+nz*long,mx,my,mz)
    }
  }
}

// Snow lies on the twigs in flat cushions, thicker over the branch, and leaves the ends of the twigs free.
function cushions(h,branches,open,random){
  let volume=0
  for(const {pieces,front,seen,t} of branches){
    const lumps=[],near=front>-.35
    for(let i=0;i<pieces.length;i+=10){
      const [x,y,z,dx,dy,dz,long,s,along,level]=pieces.slice(i,i+10)
      if(level>3||s<.25||near&&seen[i/10]<.15)continue
      const load=.55*noise(x*1.7,y*2.4,z*1.7)+.36*noise(x*4.3+3,y*4.3,z*4.3)+.13*noise(x*11,y*11,z*11)+mix(-.2,.21,smooth(.25,.7,s))-.13*t-.13*smooth(.55,.85,t)
      if(load<-.06||level>1&&along>.55+.6*load||level===1&&s>.93)continue
      // flat, and thin where the snow ends
      const full=clamp(load*2.1+.12),r=(level===1?.125:level===2?.112:.094)*mix(.85,1.12,full)*(1-.2*along*(level>1?1:0))*mix(1,.78,t)
      if(near||s>.55&&random()<.5)lumps.push([x+dx*long*.5,y+dy*long*.5+.02,z+dz*long*.5,r,r*mix(.4,.8,full),r*.26,mix(.35,1,full)])
    }
    volume+=snowfall(h,lumps,near?.02:.05,near?(x,y,z)=>!open(x,y,z):null,1,near?.78:.4,y=>near?mix(150,45,smooth(.6,2.4,y)):0)
  }
  return volume
}

// ---- lights and balls ---------------------------------------------------------------------------
// The picture as the eye has it, on a plane through the stem: metres to the right and up.
const flat=([x,y,z])=>[x/-z*-foot[2],(y-eye[1])/-z*-foot[2]]
// The outermost twigs by direction and height, and the smooth outline of the tree over their tips.
function outside(branches){
  const A=160,H=160,far=new Float32Array(A*H),what=new Array(A*H),round=a=>(a%A+A)%A
  for(const branch of branches)for(let i=0;i<branch.pieces.length;i+=10){
    const {pieces}=branch
    if(pieces[i+9]===4)continue
    const x=pieces[i]-foot[0],y=pieces[i+1],z=pieces[i+2]-foot[2],r=Math.hypot(x,z),turn=Math.atan2(x,z),a=round(Math.floor(turn/TAU*A)),b=Math.floor(y/top*H)
    if(b<0||b>=H)continue
    if(r>far[a+b*A]){far[a+b*A]=r;what[a+b*A]={at:pieces.slice(i,i+3),bough:branch.bough,r,turn,grip:[branch,i/10]}}
  }
  // narrow gaps between the tips are closed, then everything is made soft
  const pass=(from,many,wide,start,join,end=v=>v)=>from.map((_,c)=>{let v=start;for(let k=-wide;k<=wide;k++)v=join(v,many==='turn'?from[round(c%A+k)+Math.floor(c/A)*A]:from[c%A+clamp(Math.floor(c/A)+k,0,H-1)*A]);return end(v)})
  const mean=(from,many,wide)=>pass(from,many,wide,0,(a,b)=>a+b,v=>v/(wide*2+1))
  let hull=pass(far,'up',2,0,Math.max)
  hull=pass(pass(hull,'turn',5,0,Math.max),'turn',5,99,Math.min)
  for(let k=0;k<2;k++)hull=mean(mean(hull,'turn',3),'up',2)
  const cell=(angle,y)=>[round(Math.floor(angle/TAU*A)),clamp(Math.floor(y/top*H),0,H-1)]
  return {
    hull:(angle,y)=>{const [a,b]=cell(angle,y);return hull[a+b*A]},
    near:(angle,y)=>{const [a,b]=cell(angle,y),list=[];for(let k=-4;k<=4;k++)for(let j=-1;j<=1;j++){const one=what[round(a+j)+clamp(b+k,0,H-1)*A];if(one&&!list.includes(one))list.push(one)}return list},
    middle:y=>{const b=cell(0,y)[1]*A;let sum=0;for(let a=0;a<A;a++)sum+=hull[a+b];return sum/A},
  }
}
// Four strings wind round the tree one beside the other. Every string has its place first: it climbs
// steadily, the next one a hand's breadth or two above it, along the outline of the tree. Then it is laid
// on twigs close to that line and hangs between them. u runs from the plug at the foot to the top.
function garlands(branches,boughs,random,tiny=1200,large=300){
  const {hull,near,middle}=outside(branches),bulbs=[],wires=[],strings=4,seen=[],lines=[]
  const place=(bough,at)=>bough<0?clamp(at[1]/top):along(boughs[bough].axis,at)
  const front=one=>Math.sin(one.angle)*facing[0]+Math.cos(one.angle)*facing[2]
  for(let circuit=0;circuit<strings;circuit++){
    // the way round, from the top down
    const way=[]
    let angle=.6+circuit/strings*TAU,y=14.2
    while(y>1.2){
      const r=Math.max(.22,hull(angle,y)),step=.1/r
      // high up, what stands nearer to us looks higher: the height as we see it is what must be even
      way.push({angle,y,r,aim:(y-eye[1])*-foot[2]/(-foot[2]-middle(y)*Math.cos(angle))})
      angle+=step;y-=step/TAU*strings*mix(.335,.265,smooth(7,13,y))
    }
    // the twigs that carry it, chosen for the string as a whole
    const twigs=[]
    way.forEach(({angle,y,r,aim},i)=>{
      for(const {at,bough,r:own,turn,grip} of near(angle,y)){
        const real=angle+((turn-angle)/TAU-Math.round((turn-angle)/TAU))*TAU
        twigs.push({at:add(at,[0,1,0],.022),bough,grip,angle:real,r:own,i,own:70*(flat(at)[1]-aim)**2+2.4*(r-own)**2,sum:1e9,from:null})
      }
    })
    let first=0
    for(const b of twigs){
      if(b.i<4)b.sum=b.own
      while(twigs[first].i<b.i-17)first++
      for(let k=first;twigs[k].i<b.i;k++){
        const a=twigs[k];if(b.angle<a.angle+.02)continue
        const gap=Math.hypot(...add(b.at,a.at,-1));if(gap<.3)continue
        const cost=a.sum+b.own+1.2*(gap-.55)**2+1.5*(b.r-a.r)**2/gap
        if(cost<b.sum){b.sum=cost;b.from=a}
      }
    }
    const holds=[]
    for(let one=twigs.filter(b=>b.i>way.length-8).reduce((a,b)=>b.sum<a.sum?b:a);one;one=one.from)holds.unshift({at:one.at,grip:one.grip,bough:one.bough,s:place(one.bough,one.at),angle:one.angle})
    // between two of them the string hangs
    const line=[]
    holds.forEach((b,i)=>{
      const a=holds[i-1];if(!a)return
      // a span is drawn whole, from twig to twig, when one of its ends is on our side
      const shown=Math.max(front(a),front(b))>-.3
      const wide=Math.hypot(...add(b.at,a.at,-1)),n=Math.max(2,Math.round(wide/.04)),deep=Math.min(.15,wide*.05+wide*wide*.08)*(a.bough===b.bough?.55:1)
      for(let k=0;k<n;k++){
        const t=k/n,at=add(add(a.at,add(b.at,a.at,-1),t),[0,-1,0],4*deep*t*(1-t))
        const one={at,angle:mix(a.angle,b.angle,t),bough:a.bough,s:a.s,bough2:b.bough,s2:b.s,share:t,grips:t>.5?[b.grip,a.grip,1-t]:[a.grip,b.grip,t],shown,knot:k%3===0&&(!k||n-k>1)}
        if(a.bough===b.bough)Object.assign(one,{s:mix(a.s,b.s,t),s2:mix(a.s,b.s,t),share:0})
        else if(t>.5)Object.assign(one,{bough:b.bough,s:b.s,bough2:a.bough,s2:a.s,share:1-t})
        line.push(one)
      }
    })
    line.reverse()
    // length, and the share of the bulbs: by the length that we see, few on the far side
    let run=0,sum=0
    line.forEach((one,i)=>{
      if(i){
        const last=line[i-1],d=Math.hypot(...add(one.at,last.at,-1)),[a,b]=[flat(one.at),flat(last.at)],side=smooth(-.2,.12,front(one))
        run+=d;sum+=mix(d*.07,mix(d,Math.hypot(a[0]-b[0],a[1]-b[1]),.8),side)
      }
      one.run=run;one.sum=sum
    })
    lines.push(line)
    // the wire where we can see it, about every 12 cm and at every twig that holds it
    let piece=null
    line.forEach((one,i)=>{
      if(!one.shown&&!line[i+1]?.shown){piece=null;return}
      if(!piece){piece=[];wires.push({circuit,points:piece,grips:[]})}
      if(one.knot)wires.at(-1).grips.push(one.grips)
      if(one.knot)piece.push([...one.at,one.bough,one.s,one.bough2,one.s2,one.share,one.run/run])
    })
  }
  // Would a bulb make a cluster? No more than five in any circle of 25 cm that we see, 6 cm along a string.
  const crowded=(at,circuit)=>{
    const p=flat(at),near=seen.filter(q=>Math.abs(q.p[0]-p[0])<.25&&Math.abs(q.p[1]-p[1])<.25)
    if(near.some(q=>q.circuit===circuit&&Math.hypot(...add(q.at,at,-1))<.066))return true
    if(near.length<5)return false
    const all=[p,...near.map(q=>q.p)],r=.1255
    for(let i=0;i<all.length;i++)for(let j=0;j<all.length;j++){
      const [a,b]=[all[i],all[j]],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);if(i===j||d>r*2||d<1e-9)continue
      const h=Math.sqrt(r*r-d*d/4)/d,c=[(a[0]+b[0])/2-dy*h,(a[1]+b[1])/2+dx*h]
      if(all.filter(q=>Math.hypot(q[0]-c[0],q[1]-c[1])<r+1e-6).length>5)return true
    }
    return false
  }
  const many=(tiny+large)/strings,every=(tiny+large)/large,last=lines.map(()=>-1),next=lines.map(()=>0)
  for(let n=0;n<many;n++)lines.forEach((line,circuit)=>{
    const {run,sum}=line.at(-1),want=(n+.5+.3*(random()-.5))/many*sum
    while(next[circuit]<line.length-1&&line[next[circuit]].sum<want)next[circuit]++
    const glass=n%every===2,q=random(),turn=[random(),random(),random()],size=glass?.0235*(.9+.24*random()):.0075*(.9+.2*random())
    // glass bulbs hang out and down from the wire, fairy lights sit on it
    const hung=one=>{
      const out=[Math.sin(one.angle),0,Math.cos(one.angle)]
      const lean=glass?unit([out[0]*.7+turn[0]*.7-.35,-.55-.5*turn[1],out[2]*.7+turn[2]*.7-.35]):unit([out[0]+turn[0]-.5,turn[1]-.3,out[2]+turn[2]-.5])
      return {lean,at:add(one.at,lean,glass?size*1.9:.024)}
    }
    let found=null
    for(let k=0;k<60&&!found;k++){
      const i=next[circuit]+(k%2?1:-1)*Math.ceil(k/2)
      if(i<=last[circuit]||i>=line.length)continue
      const one=hung(line[i]);if(line[i].shown&&crowded(one.at,circuit))continue
      found={...one,i}
    }
    found??={...hung(line[Math.min(line.length-1,last[circuit]+2)]),i:Math.min(line.length-1,last[circuit]+2)}
    last[circuit]=found.i
    const {bough,s,bough2,s2,share,grips,run:length,shown}=line[found.i]
    if(shown)seen.push({at:found.at,p:flat(found.at),circuit})
    bulbs.push({at:found.at,grips,size,circuit,u:length/run,kind:glass?'glass':'fairy',bough,s,bough2,s2,share,tone:q<.5?0:q<.75?1:q<.9?2:3,lean:found.lean})
  })
  bulbs.sort((a,b)=>a.circuit-b.circuit||a.u-b.u)
  return {bulbs,wires:wires.filter(w=>w.points.length>2)}
}
function hangBalls(branches,boughs,bulbs,random,count=90){
  const tips=[],balls=[]
  for(const branch of branches)if(branch.bough>=0)for(let i=0,{pieces,t,bough}=branch;i<pieces.length;i+=10){
    const [x,y,z,dx,dy,dz,long,s,along,level]=pieces.slice(i,i+10)
    if(level!==2||along<.7||s<.5||s>.94||y<1.05||t>.93)continue
    const out=unit([x-foot[0],0,z-foot[2]])
    tips.push({grip:[branch,i/10],at:[x+dx*long,y+dy*long,z+dz*long],out,bough,front:dot(out,facing),r:Math.hypot(x-foot[0],z-foot[2])/reach(clamp((y-lowest+.2)/(top-lowest)))})
  }
  for(let i=tips.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tips[i],tips[j]]=[tips[j],tips[i]]}
  const kinds=['silver','teal','berry']
  let behind=0
  for(const gap of [.8,.66,.54,.44])for(const {at,out,front,r,bough,grip} of tips){
    if(balls.length>=count)break
    if(r<.72||front<-.1&&behind>=12)continue
    // hang: from the twig down to the middle of the ball
    const size=mix(.097,.066,at[1]/top)*(.78+.42*random()),hang=size*1.4+.02,c=add(add(at,out,.02),[0,1,0],-hang)
    const seen=flat(c)
    if(balls.some(b=>{const p=flat(b.at);return Math.hypot(p[0]-seen[0],p[1]-seen[1])<(b.size+size)*1.35}))continue
    if(balls.some(b=>Math.hypot(...add(b.at,c,-1))<gap)||bulbs.some(b=>Math.hypot(...add(b.at,c,-1))<size+b.size*2+.012))continue
    if(front<-.1)behind++
    // the colour that is rarest near by
    const near=kinds.map(k=>balls.filter(b=>b.skin===k).reduce((sum,b)=>sum+1/(.2+Math.hypot(...add(b.at,c,-1))**2),0)+random()*.8)
    balls.push({at:c,grip,size,skin:kinds[near.indexOf(Math.min(...near))],ribbed:random()<.3,bough,s:along(boughs[bough].axis,at),hang})
  }
  return balls
}
// Bulbs and balls keep the needles and the snow away from themselves, also a little way towards us.
function clearing(bulbs,balls){
  const cell=.16,cells=new Map(),key=(x,y,z)=>Math.floor(x/cell)*73856093^Math.floor(y/cell)*19349663^Math.floor(z/cell)*83492791
  function keep(at,r){
    const [a,b]=[-1,1].map(s=>at.map(v=>Math.floor((v+s*r)/cell)))
    for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++){
      const k=x*73856093^y*19349663^z*83492791;if(!cells.has(k))cells.set(k,[]);cells.get(k).push([...at,r*r])}
  }
  const ahead=at=>unit(add(eye,at,-1))
  for(const {at,size,kind} of bulbs)for(let i=0;i<9;i++)keep(add(at,ahead(at),i*.045),kind==='glass'?size*1.25:.022)
  for(const {at,size} of balls)for(let i=0;i<5;i++)keep(add(at,ahead(at),i*size*.8),size*(i?.92:1.06))
  return (x,y,z)=>{
    const list=cells.get(key(x,y,z))
    if(list)for(const [a,b,c,r] of list)if((x-a)**2+(y-b)**2+(z-c)**2<r)return false
    return true
  }
}

// ---- the snowflake -------------------------------------------------------------------------------
// Eight points of frosted glass in a frame of old brass, lit from inside at run time. Gives back the
// panes as [part, points] in the world, for the light.
function snowflake({brass,glass},f){
  const panes=[],on=(a,r,side=0,z=0)=>[Math.sin(a)*r+Math.cos(a)*side,Math.cos(a)*r-Math.sin(a)*side,z]
  const bead=(a,r,size)=>turned(brass,inside(f,on(a,r)),ball(size,8),12),wire=(list,thick)=>tube(brass,list.map(q=>f.to(q)),thick,6)
  const rim=(r,thick)=>wire(Array.from({length:49},(_,i)=>on(i/48*TAU,r)),thick)
  // A long pane with a ridge, front and back, its edges are set in brass.
  function pane(part,a,from,wide,at,to,deep){
    const [inner,left,right,tip]=[on(a,from),on(a,at,-wide),on(a,at,wide),on(a,to)]
    for(const z of [deep,-deep]){
      const ridge=on(a,at,0,z)
      for(const side of [left,right]){
        const face=(p,q,r)=>{let n=unit(cross(add(q,p,-1),add(r,p,-1)));if(n[2]*z<0)n=n.map(v=>-v);glass.tri(f.to(p),f.to(q),f.to(r),f.turn(n))}
        face(inner,side,ridge);face(side,tip,ridge)
      }
      if(z>0)wire([inner,ridge,tip],.0028)
    }
    for(const side of [left,right])wire([inner,side,tip],.0068)
    panes.push([part,[inner,left,tip,right].map(q=>f.to(q))])
  }
  // Barbs of brass, as before: thin blades with a ridge.
  function blade(g,a,to,wide,deep=wide*.55){
    const p=(r,side,z)=>g.to(on(a,r,side,z)),mid=to*.24
    for(const z of [deep,-deep])for(const side of [wide,-wide]){
      const n=g.turn(unit(add(on(a,0,Math.sign(side)),[0,0,Math.sign(z)*1.3])))
      brass.tri(p(0,0,z*.5),p(mid,side,0),p(mid,0,z),n);brass.tri(p(mid,0,z),p(mid,side,0),p(to,0,0),n);brass.tri(p(0,0,z*.5),p(0,side*.4,0),p(mid,side,0),n)
    }
  }
  for(let i=0;i<8;i++){
    const a=i/8*TAU,long=i%2?.62:.8
    pane('arm',a,.135,i%2?.05:.062,i%2?.25:.28,long,.032)
    for(const [r,l] of [[.38,.18],[.5,.13],[.62,.08]])if(r<long-.1)for(const s of [1,-1])blade(inside(f,on(a,r)),a+s*TAU/8,l,.017)
    bead(a,long+.008,.018)
    // short petals between the arms, a fine ray on both sides of them
    const b=a+TAU/16
    pane('petal',b,.14,.03,.225,.39,.02);wire([on(b,.39),on(b,.51)],.0058);bead(b,.515,.018)
    for(const k of [.27,.73]){const c=a+k*TAU/8;wire([on(c,.13),on(c,.42)],.0055);bead(c,.423,.012)}
  }
  rim(.134,.0145);rim(.325,.0068)
  // the heart: glass cut in facets
  for(const z of [1,-1])for(const [r,h,q,y] of [[.126,0,.086,.046],[.086,.046,0,.07]])for(let i=0;i<8;i++){
    const p=(r,h,k)=>f.to(on((k+.5)/8*TAU,r,0,h*z)),n=f.turn(unit([...on((i+1)/8*TAU,y-h).slice(0,2),(r-q)*z]))
    if(q)glass.quad(p(r,h,i),p(r,h,i+1),p(q,y,i+1),p(q,y,i),n);else glass.tri(p(r,h,i),p(r,h,i+1),p(0,y,0),n)
  }
  panes.push(['heart',Array.from({length:8},(_,i)=>f.to(on((i+.5)/8*TAU,.126)))])
  return panes
}

// ---- all together -------------------------------------------------------------------------------
// trunk and boughs: groups that are drawn alone; the rest of a bough is for the simulation. balls, bulbs and wires
// are drawn at run time. data: the same without the groups, as picture.json wants it.
// Old way, until render.js has changed: fir is one group with everything, a bulb is also a list
// [x,y,z, colour index, size].
// The tree with its lights and balls, before anything is made of triangles.
function dressed(random=dice(20241)){
  const branches=grow(random),boughs=tie(branches),{bulbs,wires}=garlands(branches,boughs,dice(4242)),balls=hangBalls(branches,boughs,bulbs,random)
  return {branches,boughs,bulbs,wires,balls,open:clearing(bulbs,balls)}
}
export const tools={dressed,TAU,mix,clamp,smooth,add,dot,cross,unit,dice,noise,hash,foot,eye,top,facing,grow,tie,look,weigh,taper,heap,tube,turned,ball,place,inside,snowfall,garlands,hangBalls,snowflake,flat}
export function fir(THREE){
  const random=dice(20241)
  const heaps=(list,names)=>Object.fromEntries(names.map(name=>[name,heap(name,list)])),shut=heaps=>{for(const h of Object.values(heaps))h.flush()}
  const group=(list,name)=>{
    const whole=new THREE.Group();whole.name=name
    for(const {skin,p,n} of list){
      const geometry=new THREE.BufferGeometry()
      geometry.setAttribute('position',new THREE.BufferAttribute(p,3))
      geometry.setAttribute('normal',new THREE.BufferAttribute(n,3))
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))
      mesh.userData.skin=skin
      whole.add(mesh)
    }
    return whole
  }
  const {branches,boughs,bulbs,wires,balls,open}=dressed(random)
  appear(branches,boughs)
  // Wood, needles and snow of some branches. Gives back the cubic metres of snow.
  function dress(h,list){
    for(const {axis,pieces,long,seen} of list){
      if(axis.length)tube(h.bark,axis.map(a=>a.p),s=>taper(long,s),5)
      for(let i=0;i<pieces.length;i+=10)if(pieces[i+9]>1&&pieces[i+7]>.15){
        if(seen[i/10]<.1)continue
        // flat strips that look at us: they are thinner than a pixel
        const p=pieces.slice(i,i+3),d=pieces.slice(i+3,i+6),q=add(p,d,pieces[i+6]),e=unit(add(eye,p,-1)),w=unit(cross(d,e)),r=pieces[i+9]===2?.0045:.0028
        if(pieces[i+9]===2)h.bark.quad(add(p,w,r),add(p,w,-r),add(q,w,-r),add(q,w,r),e)
        else h.bark.tri(add(p,w,r),add(p,w,-r),q,e)
      }
    }
    needles(h.needle,h.snow,h.bark,list,open,random)
    return cushions(h.snow,list,open,random)
  }
  const trunkParts=[],trunk=heaps(trunkParts,['needle','snow','ground','bark'])
  // it begins inside the snow round it: nothing of the courtyard covers what would stand below
  tube(trunk.bark,Array.from({length:40},(_,i)=>[foot[0]+.03*noise(i*.3,1,1),Math.max(.05,mix(-.1,top-.1,i/39)),foot[2]+.03*noise(i*.3,5,1)]),t=>mix(.23,.016,t)+.09*Math.exp(-t*30),14)
  dress(trunk,branches.filter(b=>b.bough<0))
  // the snow round the trunk, part of the courtyard
  {
    const rows=16,around=72,wide=a=>1.05+.22*noise(Math.sin(a)*1.7,3,Math.cos(a)*1.7)
    const at=(i,k)=>{const a=k/around*TAU,r=wide(a)*i/rows,x=foot[0]+Math.sin(a)*r,z=foot[2]+Math.cos(a)*r,e=1-i/rows;return [x,e*e*(3-2*e)*(.2+.06*noise(x*1.7,1,z*1.7)+.03*noise(x*5,2,z*5)),z]}
    const look=(i,k)=>{if(!i)return [0,1,0];const q=cross(add(at(Math.min(rows,i+1),k),at(i-1,k),-1),add(at(i,k+1),at(i,k-1),-1));return unit(q[1]<0?q.map(v=>-v):q)}
    for(let i=0;i<rows;i++)for(let k=0;k<around;k++)trunk.ground.quad(at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1),look(i,k),look(i+1,k),look(i+1,k+1),look(i,k+1))
  }
  shut(trunk)
  const limbs=boughs.map((bough,k)=>{
    const list=[],h=heaps(list,['needle','snow','bark']),snow=dress(h,bough.members)*powder
    shut(h)
    return {group:group(list,'bough '+k),axis:bough.axis,length:bough.length,...weigh(bough),snow}
  })

  const flake=[],gold=heaps(flake,['brass','frost'])
  // the flake looks down to the courtyard
  const crown=[foot[0],top+.5,foot[2]]
  const front=place(crown,Math.atan2(facing[0],facing[2])*.8,.2),panes=snowflake({brass:gold.brass,glass:gold.frost},front)
  turned(gold.brass,place([foot[0],top-.22,foot[2]]),[[.038,0],[.054,.04],[.036,.1],[.026,.34],[.034,.46],[0,.5]],12)
  shut(gold)

  field=new Float32Array(1);mark=new Int32Array(1)

  const star={at:crown,normal:front.turn([0,0,1]),radius:.8,panes,group:group(flake,'star')},round=(v,k=1e3)=>Array.isArray(v)?v.map(q=>round(q,k)):typeof v==='number'?Math.round(v*k)/k:v
  const plain=(list,names)=>list.map(one=>Object.fromEntries(names.map(name=>[name,round(one[name],name==='size'||name==='thick'||name==='u'?1e4:1e3)])))
  const result={trunk:group(trunkParts,'trunk'),boughs:limbs,balls,star,wires,
    bulbs:bulbs.map(b=>Object.assign([...b.at,b.tone,b.size],b)),
    data:{trunk:{foot,top},boughs:plain(limbs,['axis','length','thick','mass','snow','area']),balls:plain(balls,['at','size','skin','ribbed','bough','s','hang']),star:{at:round(crown),normal:round(star.normal),radius:star.radius,panes:round(panes)},
      bulbs:plain(bulbs,['at','size','circuit','u','kind','bough','s','bough2','s2','share','tone']),wires:wires.map(w=>({circuit:w.circuit,points:round(w.points)}))},
    get fir(){
      const old=group(ornaments(heaps,balls,bulbs,wires),'fir')
      old.add(result.trunk,star.group,...limbs.map(b=>b.group))
      Object.defineProperty(result,'fir',{value:old})
      return old
    }}
  return result
}
// Balls, bulbs and wires as triangles, for the old plate and for pictures of the model.
function ornaments(heaps,balls,bulbs,wires){
  const list=[],random=dice(99),h=heaps(list,['snow','iron','glass','silver','teal','berry','brass'])
  for(const {points} of wires)tube(h.iron,points.map(p=>p.slice(0,3)),.0034,3)
  for(const {at,lean,size,kind} of bulbs){
    if(kind==='fairy'){turned(h.glass,place(at),[[0,-size],[size,0],[0,size]],5);continue}
    const f=place(at,Math.atan2(lean[0],lean[2]),Math.acos(clamp(lean[1],-1,1)))
    turned(h.glass,f,[[size*.45,-size*.95],[size*.8,-size*.6],[size,0],[size*.9,size*.55],[size*.55,size*1.15],[size*.2,size*1.5],[0,size*1.6]],10)
    turned(h.iron,f,[[0,-size*2],[size*.55,-size*1.95],[size*.6,-size*.8],[size*.45,-size*.7]],8)
  }
  for(const {at,size,skin,ribbed,hang} of balls){
    const f=place(at,random()*TAU)
    if(ribbed)turned(h[skin],f,ball(size,18),60,10,.07)
    else turned(h[skin],f,ball(size,18),36)
    turned(h.brass,f,[[size*.3,size*.94],[size*.3,size*1.13],[size*.24,size*1.18],[0,size*1.2]],14)
    tube(h.brass,Array.from({length:11},(_,i)=>f.to([Math.sin(i/10*TAU)*size*.13,size*1.3+Math.cos(i/10*TAU)*size*.13,0])),.0035,5)
    tube(h.iron,[f.to([0,size*1.4,0]),add(at,[0,1,0],hang)],.0025,4)
  }
  for(const one of Object.values(h))one.flush()
  return list
}
