// Bodies of the soft corals from their skeletons: tubes along the branches and small forms set on points.
// Plain arrays, no three.js: build/models/soft.cjs uses the same code to work out the light in the crevices.
// Every point carries grain: how far out it sits (0 root, 1 tip), paleness of the tip, chance, how thin it is.

// The largest radius that a skeleton can store, see girth below.
export const thickest=.25
export function sink(){
  const position=[],normal=[],uv=[],grain=[],shade=[],index=[]
  return {position,normal,uv,grain,shade,index,
    point(x,y,z,a,b,c,u,v,reach,tip,chance,thin,open){
      position.push(x,y,z);normal.push(a,b,c);uv.push(u,v);grain.push(reach,tip,chance,thin);shade.push(open)
      return position.length/3-1
    }}
}
// nodes: position, parent (number of the node below), girth (root of the share of the thickest radius), reach, tip,
// chance, shade. sides: corners of a ring by radius, skip: leave out nodes between, least: thinnest radius,
// short: leave out side branches of fewer nodes, knots: how uneven the branches are, end: the last ring by its radius,
// dense: repeats of the texture per unit, every: leave out whole trees between, pick: only these nodes of a branch.
export function tubes(out,{position:p,parent,girth,reach,tip,chance,shade},{sides=()=>5,skip=1,least=0,short=0,knots=0,end=.45,thin=0,cap=true,dense=8,every=1,pick=null}={}){
  const count=parent.length,first=new Int32Array(count).fill(-1),next=new Int32Array(count).fill(-1),radius=i=>Math.max(least,girth[i]*girth[i]*thickest)
  for(let i=count-1;i>=0;i--)if(parent[i]!==i){next[i]=first[parent[i]];first[parent[i]]=i}
  const starts=[]
  for(let i=0;i<count;i++)if(parent[i]===i)starts.push([i,-1])
  // Trees of their own, like the fingers of an anemone, may be thinned out.
  if(every>1){const all=starts.splice(0);all.forEach((one,i)=>{if(i%every===0)starts.push(one)})}
  while(starts.length){
    const [start,from]=starts.pop(),chain=from<0?[]:[from]
    for(let i=start;i>=0;){
      chain.push(i)
      let main=-1
      for(let c=first[i];c>=0;c=next[c])if(main<0||girth[c]>girth[main])main=c
      for(let c=first[i];c>=0;c=next[c])if(c!==main)starts.push([c,i])
      i=main
    }
    if(from>=0&&chain.length-1<short)continue
    const kept=pick?pick.map(i=>chain[i]):chain.filter((_,i)=>i===0||i===chain.length-1||i%skip===0),n=kept.length
    if(n<2)continue
    const own=radius(chain[from<0?0:1]),around=sides(own),repeat=Math.max(1,Math.round(own*6.2832*dense))
    // A frame that is carried along without twisting.
    let ux=0,uy=0,uz=0,along=0,before=-1
    for(let k=0;k<n;k++){
      const i=kept[k]*3,a=kept[Math.max(0,k-1)]*3,b=kept[Math.min(n-1,k+1)]*3
      let tx=p[b]-p[a],ty=p[b+1]-p[a+1],tz=p[b+2]-p[a+2]
      const l=Math.hypot(tx,ty,tz)||1
      tx/=l;ty/=l;tz/=l
      if(!k){if(Math.abs(ty)<.9){ux=tz;uz=-tx;uy=0}else{ux=1;uy=0;uz=0}}
      let d=ux*tx+uy*ty+uz*tz
      ux-=d*tx;uy-=d*ty;uz-=d*tz
      d=Math.hypot(ux,uy,uz)||1
      ux/=d;uy/=d;uz/=d
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux
      if(k)along+=Math.hypot(p[i]-p[a],p[i+1]-p[a+1],p[i+2]-p[a+2])
      const node=kept[k],last=k===n-1
      let r=from>=0&&k===0?Math.min(radius(node),own*1.25):radius(node)
      if(knots)r*=1+knots*Math.sin(node*12.9898+4.1)
      if(last&&cap)r*=end
      const ring=out.position.length/3
      for(let e=0;e<=around;e++){
        const w=e/around*6.2831853,c=Math.cos(w),s=Math.sin(w),x=ux*c+vx*s,y=uy*c+vy*s,z=uz*c+vz*s
        const lean=last&&cap?.7:0,g=Math.hypot(1,lean)
        out.point(p[i]+x*r,p[i+1]+y*r,p[i+2]+z*r,(x+tx*lean)/g,(y+ty*lean)/g,(z+tz*lean)/g,e/around*repeat,along*dense,reach[node],tip[node],chance[node],thin,shade[node])
      }
      if(before>=0)for(let e=0;e<around;e++)out.index.push(before+e,before+e+1,ring+e,before+e+1,ring+e+1,ring+e)
      before=ring
      if(last&&cap){
        const top=out.point(p[i]+tx*r*.9,p[i+1]+ty*r*.9,p[i+2]+tz*r*.9,tx,ty,tz,.5*repeat,(along+r)*dense,reach[node],tip[node],chance[node],thin,shade[node])
        for(let e=0;e<around;e++)out.index.push(ring+e,ring+e+1,top)
      }
    }
  }
}
// Sets a small form upright on every point. points: position, normal (its up), size (share of scale), shade, reach,
// chance. form: position, normal, tip, index, up is y. every: leave out points between.
export function stamps(out,{position:p,normal:q,size,shade,reach,chance},form,{scale=1,every=1,tip=0,thin=1}={}){
  const n=form.position.length/3
  for(let k=0;k<size.length;k+=every){
    const i=k*3
    let [x,y,z]=[q[i],q[i+1],q[i+2]]
    const l=Math.hypot(x,y,z)||1,s=size[k]*scale,a=chance[k]*47
    x/=l;y/=l;z/=l
    // Any two directions across, turned by chance.
    let ux=Math.abs(y)<.9?z:1,uy=0,uz=Math.abs(y)<.9?-x:0
    const d=ux*x+uz*z
    ux-=d*x;uy-=d*y;uz-=d*z
    const g=Math.hypot(ux,uy,uz)
    ux/=g;uy/=g;uz/=g
    const vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux,c=Math.cos(a),e=Math.sin(a)
    const ax=ux*c+vx*e,ay=uy*c+vy*e,az=uz*c+vz*e,bx=vx*c-ux*e,by=vy*c-uy*e,bz=vz*c-uz*e,from=out.position.length/3
    for(let j=0;j<n;j++){
      const [f,h,o]=[form.position[j*3],form.position[j*3+1],form.position[j*3+2]],[m,t,w]=[form.normal[j*3],form.normal[j*3+1],form.normal[j*3+2]]
      out.point(p[i]+s*(ax*f+x*h+bx*o),p[i+1]+s*(ay*f+y*h+by*o),p[i+2]+s*(az*f+z*h+bz*o),
        ax*m+x*t+bx*w,ay*m+y*t+by*w,az*m+z*t+bz*w,f,h,reach[k],Math.max(tip,form.tip[j]),chance[k],thin,shade[k]*(form.open?form.open[j]:1))
    }
    for(const j of form.index)out.index.push(from+j)
  }
}
// The fringe on both sides of the arms of a feather star: narrow blades, close to each other.
// per: pairs for every node, long, wide: size of a blade.
export function fringe(out,{position:p,parent,reach,chance,shade},{per=3,long=.17,wide=.03,every=1}={}){
  for(let i=0,arm=0;i<parent.length;arm++){
    let end=i+1
    while(end<parent.length&&parent[end]!==end)end++
    if(arm%every){i=end;continue}
    // The arm rolls in one plane, the fringe stands across it.
    const n=end-i,at=k=>p.slice((i+k)*3,(i+k)*3+3),a=at(0),b=at(n>>1),c=at(n-1),u=b.map((v,e)=>v-a[e]),w=c.map((v,e)=>v-a[e])
    let q=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
    const l=Math.hypot(...q)||1
    q=q.map(v=>v/l)
    for(let k=1;k<n-1;k++)for(let j=0;j<per;j++){
      const t=j/per,s=(k+t)/(n-1),x=at(k),y=at(k+1),d=y.map((v,e)=>v-x[e]),g=Math.hypot(...d)||1,o=x.map((v,e)=>v+d[e]*t),length=long*Math.min(1,.35+3*s)*(1-.6*s*s)
      const up=[d[1]*q[2]-d[2]*q[1],d[2]*q[0]-d[0]*q[2],d[0]*q[1]-d[1]*q[0]].map(v=>v/g)
      for(const side of [-1,1]){
        // Blades point forwards and are a little lifted, like a shallow groove.
        const lift=.3+.25*Math.sin(k*7.3+j*2.1+side),to=o.map((v,e)=>v+length*(side*q[e]*.86+d[e]/g*.42+up[e]*lift)),m=up.map((v,e)=>v-side*q[e]*.35),h=Math.hypot(...m)
        const one=(v,tip)=>out.point(...v,...m.map(v=>v/h),tip,s,reach[i+k],tip,chance[i],1,shade[i+k]*(.6+.4*tip))
        out.index.push(one(o.map((v,e)=>v-d[e]/g*wide*.5),0),one(o.map((v,e)=>v+d[e]/g*wide*.5),0),one(to,1))
      }
    }
    i=end
  }
}
// A long polyp of a leather coral: a stalk with a small star.
export function bloom(){
  const position=[],normal=[],tip=[],open=[],index=[],add=(x,y,z,a,b,c,t,o)=>{position.push(x,y,z);normal.push(a,b,c);tip.push(t);open.push(o);return tip.length-1}
  const foot=[0,1,2].map(k=>{const a=k*2.0944;return [add(.1*Math.cos(a),-.1,.1*Math.sin(a),Math.cos(a),0,Math.sin(a),0,.55),add(.1*Math.cos(a),1.1,.1*Math.sin(a),Math.cos(a),0,Math.sin(a),.4,.95)]})
  foot.forEach(([a,b],k)=>{const [c,d]=foot[(k+1)%3];index.push(a,b,c,c,b,d)})
  for(let k=0;k<6;k++){
    const a=k*1.0472,c=Math.cos(a),s=Math.sin(a)
    index.push(add(-.2*s,1.1,.2*c,.3*c,.95,.3*s,.5,.9),add(.72*c,1.34,.72*s,.4*c,.9,.4*s,1,1),add(.2*s,1.1,-.2*c,.3*c,.95,.3*s,.5,.9))
  }
  return {position,normal,tip,open,index}
}
// A polyp with eight arms: 3 fine, 2 plain, 1 a star of six, 0 a mere bud.
export function polyp(fine){
  const position=[],normal=[],tip=[],open=[],index=[]
  const add=(x,y,z,a,b,c,t,o=1)=>{const l=Math.hypot(a,b,c)||1;position.push(x,y,z);normal.push(a/l,b/l,c/l);tip.push(t);open.push(o);return tip.length-1}
  if(!fine){
    const top=add(0,.9,0,0,1,0,1),ring=[0,1,2,3].map(k=>{const a=k*1.5708;return add(.62*Math.cos(a),.25,.62*Math.sin(a),Math.cos(a),.35,Math.sin(a),.5,.8)})
    ring.forEach((v,k)=>index.push(v,top,ring[(k+1)%4]))
    return {position,normal,tip,open,index}
  }
  if(fine===1){
    for(let k=0;k<6;k++){
      const a=k*1.0472,c=Math.cos(a),s=Math.sin(a)
      index.push(add(-.05*c-.25*s,.12,-.05*s+.25*c,-.3*s,1,.3*c,.15,.75),add(c,.62,s,.5*c,1,.5*s,1),add(-.05*c+.25*s,.12,-.05*s-.25*c,.3*s,1,-.3*c,.15,.75))
    }
    return {position,normal,tip,open,index}
  }
  const n=8,heart=add(0,.35,0,0,1,0,.15,.6),cup=[]
  for(let k=0;k<n;k++){
    const a=(k+.5)/n*6.2831853
    cup.push(add(.3*Math.cos(a),.4,.3*Math.sin(a),Math.cos(a),1.2,Math.sin(a),.25,.75))
  }
  for(let k=0;k<n;k++)index.push(cup[k],heart,cup[(k+1)%n])
  if(fine>2){
    const foot=[]
    for(let k=0;k<4;k++){const a=(k+.25)/4*6.2831853;foot.push(add(.16*Math.cos(a),-.35,.16*Math.sin(a),Math.cos(a),0,Math.sin(a),0,.5))}
    for(let k=0;k<4;k++)index.push(foot[k],cup[k*2],foot[(k+1)%4],foot[(k+1)%4],cup[k*2],cup[(k*2+2)%n])
  }
  for(let k=0;k<n;k++){
    // The arm springs from the rim between two corners of the cup, spreads and hangs a little.
    const a=k/n*6.2831853,c=Math.cos(a),s=Math.sin(a),l=cup[(k+n-1)%n],r=cup[k]
    if(fine>2){
      const w=.13,bx=.68*c,bz=.68*s,m=add(bx-w*s,.72,bz+w*c,c*.3-s*.5,1,s*.3+c*.5,.6),o=add(bx+w*s,.72,bz-w*c,c*.3+s*.5,1,s*.3-c*.5,.6),e=add(1.02*c,.6,1.02*s,c,.8,s,1)
      index.push(r,m,l,l,m,o,o,m,e)
    }else{const e=add(.98*c,.68,.98*s,c*.4,1,s*.4,1);index.push(r,e,l)}
  }
  return {position,normal,tip,open,index}
}
