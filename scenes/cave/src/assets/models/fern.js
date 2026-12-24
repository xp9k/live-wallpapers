// Fronds and small plants, grown by rule. All lie flat: x across, y along the stem 0..1, z out of
// the face, in units of the length of the stem. Every model returns plain arrays for a buffer
// geometry: position, normal, uv (along and across a leaflet), leafy (see plants-frond.glsl).
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}

export function maker(seed=1){
  const position=[],uv=[],leafy=[],index=[]
  let state=seed*7919+13
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const point=(x,y,z,u,v,blade,s,own)=>{
    position.push(x,y,z);uv.push(u,v);leafy.push(blade,s,own)
    return position.length/3-1
  }
  // A triangle always faces +z, stems aside.
  const tri=(a,b,c)=>{
    const [ax,ay,bx,by,cx,cy]=[a,a,b,b,c,c].map((i,k)=>position[i*3+k%2])
    if((bx-ax)*(cy-ay)-(by-ay)*(cx-ax)<0)index.push(a,c,b);else index.push(a,b,c)
  }
  // A leaflet from b in direction angle (0 = along the stem, + = to the right).
  // rows: cross sections [way, half width]; fold lifts the edges; teeth push them out and in.
  function leaflet({x,y,z=0,angle,length,width,rows,fold=.25,curl=0,sag=0,teeth=0,own=random(),s0=0,s1=1,cut=0}){
    const place=(f,w)=>{
      const turn=angle+curl*f,l=length*f
      const cx=x+Math.sin(angle+curl*f*.5)*l,cy=y+Math.cos(angle+curl*f*.5)*l
      return [cx+Math.cos(turn)*w,cy-Math.sin(turn)*w,z+Math.abs(w)*fold-sag*f*f*length]
    }
    let last=null
    rows.forEach(([f,w],i)=>{
      const s=mix(s0,s1,f),half=w*width/2
      const out=teeth?(i%2?1+teeth:1-teeth):1,lead=teeth&&i%2?teeth*.12:0
      const add=(k,g)=>{
        const p=place(Math.min(1,f+g),half*k*out)
        return point(...p,f,k*Math.min(1,w+.15),1,s,own)
      }
      const row=w<1e-4?[add(0,0)]:[add(-1,lead),add(0,0),add(1,lead)]
      if(last){
        if(row.length===3&&last.length===3)for(const k of [0,1]){
          tri(last[k],last[k+1],row[k]);tri(last[k+1],row[k+1],row[k])
        }else if(last.length===3){tri(last[0],last[1],row[0]);tri(last[1],last[2],row[0])}
        else{tri(last[0],row[0],row[1]);tri(last[0],row[1],row[2])}
      }
      last=row
    })
  }
  // The smallest leaf of a frond: a folded diamond, or a rounder blade for the near ones.
  function pinnule(x,y,z,angle,length,width,drop,own,s,round){
    const dx=Math.sin(angle),dy=Math.cos(angle),w=width/2
    const put=(f,k,u=f)=>point(x+dx*length*f+dy*w*k,y+dy*length*f-dx*w*k,z-drop*length*f*f+Math.abs(k)*w*.5,u,Math.sign(k),1,s,own)
    const base=put(0,0),tip=put(1,0)
    if(!round){const a=put(.32,-1),b=put(.32,1);tri(base,a,tip);tri(base,tip,b);return}
    const a=put(.25,-.95),b=put(.25,.95),c=put(.70,-.78),d=put(.70,.78)
    tri(base,a,b);tri(a,c,b);tri(b,c,d);tri(c,tip,d)
  }
  // A round stem through points [x,y,z,radius].
  function stem(points,sides=3,own=.5,s=0){
    let last=null
    points.forEach(([x,y,z,r],i)=>{
      const p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)]
      let dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];const l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l
      // Two axes across the stem.
      let ax=dy,ay=-dx,az=0;const m=Math.hypot(ax,ay)
      if(m<1e-3){ax=1;ay=0}else{ax/=m;ay/=m}
      const bx=ay*dz-az*dy,by=az*dx-ax*dz,bz=ax*dy-ay*dx
      const ring=[]
      for(let k=0;k<sides;k++){
        const a=k/sides*Math.PI*2+.5,c=Math.cos(a)*r,d=Math.sin(a)*r
        ring.push(point(x+ax*c+bx*d,y+ay*c+by*d,z+az*c+bz*d,0,0,0,s,own))
      }
      if(last)for(let k=0;k<sides;k++){const n=(k+1)%sides;index.push(last[k],last[n],ring[k],last[n],ring[n],ring[k])}
      last=ring
    })
  }
  function done(){
    // Smooth normals within every leaflet and stem.
    const normal=new Float32Array(position.length)
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=[index[i]*3,index[i+1]*3,index[i+2]*3],p=position
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
      for(const j of [a,b,c])for(let k=0;k<3;k++)normal[j+k]+=n[k]
    }
    for(let i=0;i<normal.length;i+=3){
      const l=Math.hypot(normal[i],normal[i+1],normal[i+2])||1
      normal[i]/=l;normal[i+1]/=l;normal[i+2]/=l
    }
    return {position:new Float32Array(position),normal,uv:new Float32Array(uv),leafy:new Float32Array(leafy),index}
  }
  return {point,tri,leaflet,pinnule,stem,random,done}
}
const straight=(n,r)=>Array.from({length:n+1},(_,i)=>{const t=i/n;return [0,t,0,r*(1-.85*t)]})
// Cross sections of simple leaflets.
const oval=[[[0,.75],[1,0]],[[0,.6],[.5,1],[1,0]]]

// Lady fern and its kin: twice divided. shape(t) is the length of a pinna. Every pinnule is a
// leaf of its own on the thin axis of the pinna, with air between it and the next.
function bipinnate(detail,{seed,pairs,bare,shape,lobes,slim,swing}){
  const m=maker(seed),{random}=m
  pairs=Math.round(pairs*[.85,1,1][detail])
  m.stem(straight([4,8,14][detail],.0065))
  for(let i=0;i<pairs;i++)for(const side of [-1,1]){
    const f=(i+(side>0?.35:0)+random()*.18)/pairs,t=bare+(1-bare)*Math.pow(f,.92)
    const size=shape(f)*(.88+.22*random())
    if(size<.004||t>.995)continue
    const angle=side*(mix(1.42,.7,Math.pow(f,1.6))+swing*(random()-.5)),own=random(),curl=side*(-.32+.4*(random()-.5)),sag=.14+.32*random()
    m.leaflet({x:0,y:t,angle,length:size,width:.0055,rows:detail>1?[[0,1],[.5,.7],[1,0]]:[[0,1.2],[1,0]],fold:0,curl,sag,own,s0:.05})
    const n=Math.max(2,Math.round([5,10,lobes][detail]*Math.pow(size/.185,.6)))
    for(let j=0;j<n;j++)for(const way of [-1,1]){
      const k=(j+.4+(way*side>0?.25:0))/n,turn=angle+curl*k,l=size*k
      if(k>.99)continue
      const x=Math.sin(angle+curl*k*.5)*l,y=t+Math.cos(angle+curl*k*.5)*l
      const long=size*slim*(.85+.3*random())*Math.pow(1-k*.93,.8)*(j?1:.86)+.002
      m.pinnule(x,y,-sag*k*k*size,turn+way*(1.2-.45*k+.2*(random()-.5)),long,Math.min(size/n*1.08,long*.8),.12+.35*random(),own,mix(.05,1,k),detail>1)
    }
  }
  m.leaflet({x:0,y:.975,angle:0,length:.03,width:.007,rows:oval[0],s0:1})
  return m.done()
}
// Shield fern: undivided pinnae, toothed, with an ear at the base.
function shield(detail){
  const m=maker(5),{random}=m,pairs=[7,8,9][detail]
  m.stem(straight([4,8,14][detail],.0085))
  for(let i=0;i<pairs;i++)for(const side of [-1,1]){
    const f=(i+(side>0?.4:0)+random()*.15)/pairs,t=.13+.86*Math.pow(f,.9)
    const size=.215*Math.pow(Math.sin(Math.PI*Math.pow(mix(.36,1,f),.85)),.85)*(.93+.14*random())+.012
    const n=[2,7,15][detail],rows=[]
    for(let k=0;k<=n;k++){const w=k/n;rows.push([w,k===n?0:(.7+.45*Math.exp(-w*9)+.25*smooth(0,.2,w))*Math.pow(1-w,.85)])}
    m.leaflet({x:0,y:t,angle:side*mix(1.3,.6,f*f),length:size,width:size*.37+.006,rows,fold:.32,curl:-side*(.2+.25*random()),
      sag:.12+.2*random(),teeth:detail?.16:0,s0:.05,s1:1})
  }
  m.leaflet({x:0,y:.97,angle:0,length:.04,width:.014,rows:oval[1],s0:1})
  return m.done()
}
// Maidenhair spleenwort: small round leaflets in pairs on a dark thread.
function maidenhair(detail){
  const m=maker(9),{random}=m,pairs=[10,14,18][detail]
  m.stem(straight(8,.005))
  for(let i=0;i<pairs;i++)for(const side of [-1,1]){
    const f=(i+random()*.3)/pairs,t=.1+.88*f,size=.062*(1-.55*f*f)*(.8+.4*random())
    m.leaflet({x:side*.004,y:t,angle:side*(1.35-.5*f+.3*(random()-.5)),length:size,width:size*.85,
      rows:detail?[[0,.25],[.3,.9],[.7,.95],[.93,.5],[1,0]]:[[0,.3],[.55,1],[1,0]],fold:.12,s0:.1,s1:.8})
  }
  return m.done()
}
// A young frond, still rolled up like the head of a violin, covered with brown scales.
function fiddle(){
  const m=maker(3),{random}=m,line=[]
  for(let i=0;i<=8;i++)line.push([0,i/8*.82,0,.016-.004*i/8])
  for(let i=1;i<=26;i++){
    const a=i/26*Math.PI*4.2,r=.1*(1-.78*i/26)
    line.push([.004*Math.sin(a*3),.82+Math.sin(a)*r,.1-Math.cos(a)*r,.012*(1-.6*i/26)])
  }
  m.stem(line,5,.4,.2)
  for(let i=0;i<46;i++){
    const p=line[3+Math.floor(random()*(line.length-4))],a=random()*6.28
    m.leaflet({x:p[0]+Math.cos(a)*.01,y:p[1],z:p[2]+Math.sin(a)*.012,angle:(random()-.5)*2.6,length:.03+.03*random(),width:.009,rows:oval[0],fold:1.4,own:random(),s0:.9})
  }
  return m.done()
}
// A thread of grass.
function grass(){
  const m=maker(4)
  m.leaflet({x:0,y:0,angle:0,length:1,width:.034,rows:[[0,.6],[.25,1],[.55,.8],[.82,.45],[1,0]],fold:.7,s0:0,s1:1})
  return m.done()
}
// A creeping weed: small leaves of three lobes on thin stalks.
function weed(detail){
  const m=maker(12),{random}=m
  m.stem([[0,0,0,.010],[.03,.35,.01,.008],[-.01,.7,0,.007],[0,1,.02,.004]])
  const leaves=[[.18,1.25,.17],[.33,-1.2,.2],[.5,1.0,.23],[.66,-.9,.22],[.82,.65,.2],[.9,-.45,.16],[1,.05,.18]]
  for(const [t,a,size] of leaves){
    const own=random(),l=.13+.1*random(),x=Math.sin(a)*l,y=t+Math.cos(a)*l*.6,z=.05+.05*random(),turn=a+.5*(random()-.5)
    m.stem([[0,t,0,.005],[x*.6,mix(t,y,.5),z*.7,.004],[x,y,z,.003]],3,own)
    for(const [lobe,long] of [[-.95,.74],[0,1],[.95,.74]])
      m.leaflet({x,y,z,angle:turn+lobe,length:size*long,width:size*long*.52,rows:detail>1?[[0,.3],[.3,.8],[.6,1],[.82,.6],[1,0]]:oval[0],fold:.3,sag:.3,own,s0:.1,s1:.9})
  }
  return m.done()
}
// Fine roots and dead stalks: thin wavy threads that fork here and there.
function roots(detail){
  const m=maker(21),{random}=m,steps=[3,5,8][detail]
  for(let i=0;i<13;i++){
    let x=(random()-.5)*.16,z=(random()-.5)*.08
    const end=.35+.65*random(),lean=(random()-.5)*.28,phase=random()*6.28,own=random(),line=[]
    for(let k=0;k<=steps;k++){
      const t=k/steps
      line.push([x+lean*t+.028*Math.sin(t*9+phase)*t,t*end,z+.03*Math.cos(t*7+phase)*t,.0055*(1-.75*t)])
    }
    m.stem(line,3,own)
    for(let k=1;k<steps;k++)if(random()<.6){
      const [px,py,pz,r]=line[k],way=random()<.5?-1:1,l=.05+.1*random()
      m.stem([[px,py,pz,r*.6],[px+way*l*.6,py+l*.5,pz+.01,r*.5],[px+way*l*.8,py+l*1.2,pz,r*.3]],3,own)
    }
  }
  return m.done()
}
// Moss: a tiny star of pointed leaves around a short stem.
function moss(){
  const m=maker(8),{random}=m
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2+random(),up=i%2?.22:.5,x=Math.cos(a),y=Math.sin(a),w=.3
    const p=[m.point(-y*w,x*w,0,0,-1,1,0,random()),m.point(y*w,-x*w,0,0,1,1,0,.5),m.point(x*.75,y*.75,up,1,0,1,1,.5)]
    m.tri(...p)
  }
  return m.done()
}
// A fallen leaf, dry and curled.
function fallen(){
  const m=maker(6)
  m.stem([[0,0,0,.012],[.01,.2,.03,.012]])
  m.leaflet({x:0,y:.18,z:.03,angle:0,length:.82,width:.5,rows:[[0,.1],[.12,.6],[.25,.72],[.38,1],[.5,.86],[.65,.8],[.78,.46],[.9,.24],[1,0]],fold:.35,curl:.35,sag:.2,teeth:.1,s0:.2,s1:1})
  return m.done()
}
const lance=f=>.185*Math.pow(Math.sin(Math.PI*Math.pow(.17+.83*f,.75)),.9)
const broad=f=>.33*Math.pow(1-f,.8)*(1-.25*Math.exp(-f*14))
export const models={
  lady:detail=>bipinnate(detail,{seed:1,pairs:15,bare:.14,shape:lance,lobes:11,slim:.165,swing:.14}),
  buckler:detail=>bipinnate(detail,{seed:2,pairs:11,bare:.24,shape:broad,lobes:12,slim:.15,swing:.16}),
  shield,maidenhair,fiddle,grass,weed,roots,moss,fallen
}
