// Geometry for the picture, made by hand: flat polygons and smooth nets, collected by material.
// A kit is one part of the castle. Every primitive works in local metres; place() moves and turns
// them, drum() rolls a flat wall round a tower. Normals are taken from the finished points.
export const TAU=Math.PI*2
export const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
// The same random numbers in every run. dice(7).in(a,b) is a number between a and b.
export function dice(seed){
  let n=seed|0
  const roll=()=>{n=n+0x6d2b79f5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  roll.in=(a,b)=>a+(b-a)*roll()
  return roll
}
const hash=(x,y,z)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683)|0;h=Math.imul(h^h>>>13,1274126177);h=Math.imul(h^h>>>15,1911520717);return((h^h>>>16)>>>0)/2147483648-1}
// Smooth noise, -1..1.
export function noise(x,y,z=0){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);x-=i;y-=j;z-=k
  const u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10)
  const flat=k=>mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v)
  return z?mix(flat(k),flat(k+1),z*z*(3-2*z)):flat(k)
}
export function fbm(x,y,z=0,octaves=4,gain=.5){
  let sum=0,a=1,all=0
  for(let o=0;o<octaves;o++){sum+=a*noise(x,y,z);all+=a;a*=gain;x=x*2.03+17.1;y=y*2.03+9.7;z=z&&z*2.03+4.3}
  return sum/all
}
export const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const unit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}

// Growing lists of one material.
class Store{
  constructor(){this.p=new Float32Array(3072);this.n=new Float32Array(3072);this.t=new Float32Array(1024);this.i=new Uint32Array(3072);this.v=0;this.c=0}
  room(v,c){
    const more=(list,need)=>{if(list.length>=need)return list;const next=new list.constructor(Math.max(need,list.length*2));next.set(list);return next}
    this.p=more(this.p,(this.v+v)*3);this.n=more(this.n,(this.v+v)*3);this.t=more(this.t,this.v+v);this.i=more(this.i,this.c+c)
  }
  add(p,n,tint){const {v}=this;this.p.set(p,v*3);this.n.set(n,v*3);this.t[v]=tint;return this.v++}
  tri(a,b,c){this.i[this.c++]=a;this.i[this.c++]=b;this.i[this.c++]=c}
}

export class Kit{
  // px: metres of one point of the 4K picture at this place, small things choose their nets by it.
  constructor(px=.02){this.px=px;this.skins=new Map();this.skin='limestone';this.tint=0;this.m=[1,0,0,0,1,0,0,0,1,0,0,0];this.bend=null}
  use(skin,tint=0){this.skin=skin;this.tint=tint;return this}
  store(){let s=this.skins.get(this.skin);if(!s)this.skins.set(this.skin,s=new Store());return s}
  to(p){
    if(this.bend)p=this.bend(p)
    const m=this.m,[x,y,z]=p
    return [m[0]*x+m[3]*y+m[6]*z+m[9],m[1]*x+m[4]*y+m[7]*z+m[10],m[2]*x+m[5]*y+m[8]*z+m[11]]
  }
  // A new origin and a turn round the vertical, or three axes [x,y,z]. Inside drum() it stands free of the drum.
  place(at,turn,draw,scale=1){
    const old=this.m,bend=this.bend,c=Math.cos(turn)*scale,s=Math.sin(turn)*scale
    const axes=Array.isArray(turn)?turn.map(a=>a.map(v=>v*scale)):[[c,0,-s],[0,scale,0],[s,0,c]]
    this.bend=null
    const o=this.to(at),z=this.to([0,0,0]),way=a=>sub(this.to(a),z)
    this.m=[...way(axes[0]),...way(axes[1]),...way(axes[2]),...o]
    draw(this)
    this.m=old;this.bend=bend
  }
  // Everything drawn inside is rolled round an upright drum: x runs along its skin, z out of it.
  drum(radius,draw){
    const old=this.bend
    this.bend=([x,y,z])=>{const a=x/radius;return [(radius+z)*Math.sin(a),y,(radius+z)*Math.cos(a)]}
    draw(this)
    this.bend=old
  }
  // A flat convex polygon, its corners against the clock when seen from outside.
  poly(points){
    const q=points.map(p=>this.to(p)),n=[0,0,0],s=this.store()
    for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1])}
    const l=Math.hypot(...n)
    if(l<1e-10)return
    n[0]/=l;n[1]/=l;n[2]/=l
    s.room(q.length,q.length*3)
    const first=s.v
    for(const p of q)s.add(p,n,this.tint)
    for(let i=2;i<q.length;i++)s.tri(first,first+i-1,first+i)
  }
  // A smooth net: at(u,v) gives a point, u and v 0..1; u to the right, v up when seen from outside.
  // round: u closes on itself. keep(i,j): is this cell drawn. tone(u,v): a tint of its own.
  net(nu,nv,at,{round=false,flip=false,keep,tone}={}){
    nu=Math.max(1,Math.round(nu));nv=Math.max(1,Math.round(nv))
    const w=nu+1,h=nv+1,P=new Float64Array(w*h*3),N=new Float32Array(w*h*3),s=this.store()
    for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++,o+=3){const p=this.to(at(i/nu,j/nv));P[o]=p[0];P[o+1]=p[1];P[o+2]=p[2]}
    const sign=flip?-1:1
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const o=(j*w+i)*3
      const a=(j*w+(i?i-1:round?nu-1:0))*3,b=(j*w+(i<nu?i+1:round?1:nu))*3,c=((j?j-1:0)*w+i)*3,d=((j<nv?j+1:nv)*w+i)*3
      const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[d]-P[c],vy=P[d+1]-P[c+1],vz=P[d+2]-P[c+2]
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)*sign
      if(Math.abs(l)>1e-14){N[o]=x/l;N[o+1]=y/l;N[o+2]=z/l}
    }
    // Where a net closes in one point its neighbour knows the direction.
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(j*w+i)*3
      if(!N[o]&&!N[o+1]&&!N[o+2])for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[0,2],[2,0],[-2,0]]){
        const p=i+a,q=j+b;if(p<0||q<0||p>nu||q>nv)continue
        const k=(q*w+p)*3;if(N[k]||N[k+1]||N[k+2]){N[o]=N[k];N[o+1]=N[k+1];N[o+2]=N[k+2];break}
      }}
    s.room(w*h,nu*nv*6)
    const first=s.v
    s.p.set(P,first*3);s.n.set(N,first*3)
    if(tone)for(let j=0,o=first;j<h;j++)for(let i=0;i<w;i++)s.t[o++]=tone(i/nu,j/nv)
    else s.t.fill(this.tint,first,first+w*h)
    s.v+=w*h
    const near=(a,b)=>Math.abs(P[a*3]-P[b*3])+Math.abs(P[a*3+1]-P[b*3+1])+Math.abs(P[a*3+2]-P[b*3+2])<1e-9
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      if(keep&&!keep(i,j))continue
      const a=j*w+i,b=a+1,c=a+w,d=c+1
      if(!near(a,b))flip?s.tri(first+a,first+d,first+b):s.tri(first+a,first+b,first+d)
      if(!near(c,d))flip?s.tri(first+a,first+c,first+d):s.tri(first+a,first+d,first+c)
    }
  }
  // A ready net of triangles: places and directions of its corners.
  mesh(points,normals,index,tints){
    const s=this.store(),n=points.length/3,o=this.to([0,0,0])
    s.room(n,index.length)
    const first=s.v
    for(let i=0;i<n;i++){
      const d=sub(this.to([normals[i*3],normals[i*3+1],normals[i*3+2]]),o)
      s.add(this.to([points[i*3],points[i*3+1],points[i*3+2]]),unit(d),tints?tints[i]:this.tint)
    }
    for(const i of index)s.i[s.c++]=first+i
  }
  // profile: [[radius,y],...] from the bottom to the top, turned round the vertical.
  lathe(profile,{sides,from=0,to=TAU}={}){
    const most=Math.max(...profile.map(p=>p[0])),n=sides??clamp(Math.round(most*(to-from)/(this.px*5)),8,96),round=to-from>TAU-1e-6
    for(const run of runs(profile))this.net(n,run.length-1,(u,v)=>{const [r,y]=run[Math.round(v*(run.length-1))],a=mix(from,to,u);return [r*Math.sin(a),y,r*Math.cos(a)]},{round})
  }
  // profile: [[a,b],...], frames: [{o,a,b}], every point is o + a*A + b*B. closed: the way ends where it starts.
  sweep(profile,frames,{closed=false}={}){
    const n=frames.length-1
    for(const run of runs(profile))this.net(n,run.length-1,(u,v)=>{
      const f=frames[Math.round(u*n)],[a,b]=run[Math.round(v*(run.length-1))]
      return [f.o[0]+f.a[0]*a+f.b[0]*b,f.o[1]+f.a[1]*a+f.b[1]*b,f.o[2]+f.a[2]*a+f.b[2]*b]
    },{round:closed})
  }
  // A moulding along a line on the ground plan: way [[x,z],...] with the outside on its right hand when
  // seen from above, profile [[out,up],...] from the bottom to the top. joint: length of one stone.
  moulding(profile,way,y=0,{closed=false,joint=0,random}={}){
    const n=way.length,count=closed?n:n-1,at=i=>way[(i+n)%n]
    const side=i=>{const a=at(i),b=at(i+1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [-(b[1]-a[1])/l,(b[0]-a[0])/l]}
    const corner=i=>{
      if(!closed&&(i===0||i===n-1))return side(i?i-1:0)
      const p=side(i-1),q=side(i),k=1+p[0]*q[0]+p[1]*q[1]
      return [(p[0]+q[0])/k,(p[1]+q[1])/k]
    }
    const tint=this.tint
    for(let i=0;i<count;i++){
      const a=at(i),b=at(i+1),p=corner(i),q=corner(i+1),l=Math.hypot(b[0]-a[0],b[1]-a[1]),pieces=joint?Math.max(1,Math.round(l/joint)):1,gap=joint?.007/l:0
      const frame=t=>({o:[mix(a[0],b[0],t),y,mix(a[1],b[1],t)],a:[mix(p[0],q[0],t),0,mix(p[1],q[1],t)],b:[0,1,0]})
      for(let k=0;k<pieces;k++){
        if(random)this.tint=tint+random.in(-.6,.6)
        this.sweep(profile,[frame(k/pieces+(k?gap:0)),frame((k+1)/pieces-(k<pieces-1?gap:0))])
      }
    }
    this.tint=tint
  }
  // A round rod along points, radius a number or r(t).
  rod(points,radius,{sides=6,closed=false,up=[0,1,0]}={}){
    const n=points.length,r=typeof radius==='number'?()=>radius:radius,frames=[]
    let side=null
    for(let i=0;i<n;i++){
      const p=points[closed?(i-1+n-1)%(n-1):Math.max(0,i-1)],q=points[closed?(i+1)%(n-1):Math.min(n-1,i+1)],t=unit(sub(q,p))
      side=side?unit(sub(side,t.map(v=>v*dot(side,t)))):unit(cross(Math.abs(dot(up,t))>.95?[1,0,0]:up,t))
      const b=cross(t,side),k=r(i/(n-1));frames.push({o:points[i],a:side.map(v=>v*k),b:b.map(v=>v*k)})
    }
    this.net(n-1,sides,(u,v)=>{const f=frames[Math.round(u*(n-1))],a=v*TAU;return add(add(f.o,f.a,Math.cos(a)),f.b,Math.sin(a))},{round:closed,flip:true})
  }
  // A prism on the plane of a wall: outline against the clock, back, front, edges cut by bevel.
  // tilt: how the front leans, [per x, per y].
  prism(outline,back,front,bevel=0,tilt,closed=false){
    if(closed)this.poly(outline.map(p=>[p[0],p[1],back]).reverse())
    const n=outline.length,inner=bevel?inset(outline,bevel):outline
    let cx=0,cy=0
    for(const p of outline){cx+=p[0]/n;cy+=p[1]/n}
    const face=(p,d)=>[p[0],p[1],front-d+(tilt?(p[0]-cx)*tilt[0]+(p[1]-cy)*tilt[1]:0)]
    this.poly(inner.map(p=>face(p,0)))
    for(let i=0;i<n;i++){
      const a=outline[i],b=outline[(i+1)%n],k=(i+1)%n
      if(bevel)this.poly([face(a,bevel),face(b,bevel),face(inner[k],0),face(inner[i],0)])
      this.poly([[a[0],a[1],back],[b[0],b[1],back],face(b,bevel),face(a,bevel)])
    }
  }
  // The same outline seen from the side: [[out,up],...] against the clock, from x0 to x1.
  slab(outline,x0,x1){
    this.place([0,0,0],[[0,0,1],[0,1,0],[-1,0,0]],k=>k.prism(outline,-x1,-x0,0,null,true))
  }
  // An upright box with cut edges. without: letters of the sides nobody sees: l r b t f n
  // (left, right, bottom, top, far, near).
  box(x0,y0,z0,x1,y1,z1,bevel=0,without=''){
    const lo=[x0,y0,z0],hi=[x1,y1,z1],b=Math.min(bevel,(x1-x0)/2.1,(y1-y0)/2.1,(z1-z0)/2.1),names=['lr','bt','fn']
    const has=(axis,s)=>!without.includes(names[axis][s])
    for(let axis=0;axis<3;axis++)for(let s=0;s<2;s++){
      if(!has(axis,s))continue
      const u=(axis+1)%3,v=(axis+2)%3,put=(a,c)=>{const p=[0,0,0];p[axis]=s?hi[axis]:lo[axis];p[u]=a?hi[u]-b:lo[u]+b;p[v]=c?hi[v]-b:lo[v]+b;return p}
      const q=[put(0,0),put(1,0),put(1,1),put(0,1)];this.poly(s?q:q.reverse())
    }
    if(!(b>0))return
    for(let axis=0;axis<3;axis++){
      const u=(axis+1)%3,v=(axis+2)%3
      for(let s=0;s<2;s++)for(let t=0;t<2;t++){
        if(!has(u,s)||!has(v,t))continue
        const put=(end,first)=>{const p=[0,0,0];p[axis]=end?hi[axis]-b:lo[axis]+b;p[u]=(s?hi[u]:lo[u])+(first?0:s?-b:b);p[v]=(t?hi[v]:lo[v])+(first?t?-b:b:0);return p}
        const q=[put(0,1),put(1,1),put(1,0),put(0,0)];this.poly(s!==t?q:q.reverse())
      }
    }
    for(let k=0;k<8;k++){
      const s=[k&1,k>>1&1,k>>2]
      if(![0,1,2].every(a=>has(a,s[a])))continue
      const q=[0,1,2].map(a=>[0,1,2].map(i=>i===a?(s[i]?hi[i]:lo[i]):s[i]?hi[i]-b:lo[i]+b));this.poly((s[0]+s[1]+s[2])%2?q:q.reverse())
    }
  }
  // A worn stone: a box with round edges and a rough skin, chip: how much its edges have lost. cell: size of the net.
  stone(x0,y0,z0,x1,y1,z1,{round=.03,rough=.008,grain=9,cell=this.px*3.5,seed=0,without='',chip=0,worn=0}={}){
    const lo=[x0,y0,z0],hi=[x1,y1,z1],r=Math.min(round,(x1-x0)/2.05,(y1-y0)/2.05,(z1-z0)/2.05),names=['lr','bt','fn']
    const shape=p=>{
      const q=[0,1,2].map(i=>clamp(p[i],lo[i]+r,hi[i]-r)),d=sub(p,q),l=Math.hypot(...d)||1,n=[d[0]/l,d[1]/l,d[2]/l]
      const a=p[0]*grain+seed*7.3,b=p[1]*grain+seed*3.1,c=p[2]*grain+seed*5.7+.37
      let out=fbm(a,b,c,3)*rough+fbm(a*.23,b*.23,c*.23,2)*rough*1.6
      if(chip){const m=Math.max(Math.abs(n[0]),Math.abs(n[1]),Math.abs(n[2]));out-=smooth(1,.86,m)*chip*smooth(.02,.7,noise(a*.4+9,b*.4,c*.4))}
      // Feet have hollowed the middle of a step.
      const tread=worn&&n[1]>0?worn*n[1]*(1-((p[0]-(x0+x1)/2)/(x1-x0)*2)**2)*smooth(z0,z1,p[2]):0
      return [q[0]+n[0]*(r+out),q[1]+n[1]*(r+out)-tread,q[2]+n[2]*(r+out)-tread*.5]
    }
    // More points where the edge is round.
    const spread=(a,b)=>{const l=b-a,inside=Math.max(1,Math.round((l-2*r)/cell)),list=[];for(let i=0;i<3;i++)list.push(a+r*i/3);for(let i=0;i<=inside;i++)list.push(a+r+(l-2*r)*i/inside);for(let i=2;i>=0;i--)list.push(b-r*i/3);return list}
    for(let axis=0;axis<3;axis++)for(let s=0;s<2;s++){
      if(without.includes(names[axis][s]))continue
      const u=(axis+1)%3,v=(axis+2)%3,U=spread(lo[u],hi[u]),V=spread(lo[v],hi[v])
      this.net(U.length-1,V.length-1,(a,b)=>{const p=[0,0,0];p[axis]=s?hi[axis]:lo[axis];p[u]=U[Math.round(a*(U.length-1))];p[v]=V[Math.round(b*(V.length-1))];return shape(p)},{flip:!s})
    }
  }
  get triangles(){let n=0;for(const s of this.skins.values())n+=s.c/3;return n}
  // One mesh for every material. Attribute tint, -1..1: how much this stone or pane differs from its neighbours.
  group(THREE,name){
    const group=new THREE.Group();group.name=name
    for(const [skin,s] of this.skins){
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.BufferAttribute(s.p.slice(0,s.v*3),3))
      g.setAttribute('normal',new THREE.BufferAttribute(s.n.slice(0,s.v*3),3))
      g.setAttribute('tint',new THREE.BufferAttribute(s.t.slice(0,s.v),1))
      g.setIndex(new THREE.BufferAttribute(s.i.slice(0,s.c),1))
      const mesh=new THREE.Mesh(g);mesh.name=name+'-'+skin;mesh.userData.skin=skin
      group.add(mesh)
    }
    this.skins.clear()
    return group
  }
}
// Pieces of an outline between its sharp corners.
function runs(profile){
  const out=[[profile[0]]]
  for(let i=1;i<profile.length;i++){
    const run=out[out.length-1]
    run.push(profile[i])
    if(i===profile.length-1)break
    const a=profile[i-1],b=profile[i],c=profile[i+1],p=Math.atan2(b[1]-a[1],b[0]-a[0]),q=Math.atan2(c[1]-b[1],c[0]-b[0])
    let turn=Math.abs(q-p);if(turn>Math.PI)turn=TAU-turn
    if(turn>.62)out.push([b])
  }
  return out
}
// A convex outline moved inwards by d.
function inset(points,d){
  const n=points.length,lines=points.map((a,i)=>{const b=points[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;return [a[0]+nx*d,a[1]+ny*d,(b[0]-a[0])/l,(b[1]-a[1])/l]})
  return points.map((p,i)=>{
    const a=lines[(i+n-1)%n],b=lines[i],k=a[2]*b[3]-a[3]*b[2]
    if(Math.abs(k)<1e-6)return [b[0],b[1]]
    const t=((b[0]-a[0])*b[3]-(b[1]-a[1])*b[2])/k
    return [a[0]+a[2]*t,a[1]+a[3]*t]
  })
}
