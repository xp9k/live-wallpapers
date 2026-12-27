import * as T from '../../../../../build/libs/three/three.module.min.js'
import {pixels} from '../../modules/pixels.js'
import {surface,solid} from '../../modules/surface.js'
import flakes from '../textures/paint-flakes.webp'
import relief from '../textures/paint-relief.webp'
import stain from '../textures/paint-stain.webp'
import grain from '../textures/wood-grain.webp'
import paintHead from '../../shaders/paint.glsl'
import paintColor from '../../shaders/paint.frag'

const {sin,cos,abs,min,max,hypot,PI}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}

// Value noise, -1..1: wear of the wood must be the same on every start.
function lattice(i,j){
  let n=Math.imul(i,374761393)^Math.imul(j,668265263)
  n=Math.imul(n^n>>>13,1274126177)
  return ((n^n>>>16)>>>0)/2147483648-1
}
export function noise(x,y=0){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const s=u*u*(3-2*u),t=v*v*(3-2*v)
  const a=lattice(i,j)*(1-s)+lattice(i+1,j)*s,b=lattice(i,j+1)*(1-s)+lattice(i+1,j+1)*s
  return a*(1-t)+b*t
}

// An outline is the cross-section of a timber: corners [a,d,radius] in metres, counterclockwise
// with a to the right and d up. Rounded corners get an arc, long faces get points near their
// edges, where the paint wears first. Each point: a, d, girth from the start, worn 0..1, open 0..1.
function section(outline,plain,scars=[]){
  const n=outline.length,points=[]
  if(plain)outline=outline.map(([a,d])=>[a,d])
  const at=i=>outline[(i+n)%n]
  for(let i=0;i<n;i++){
    const [a,d,r=0]=at(i),[pa,pd]=at(i-1),[na,nd]=at(i+1)
    const before=hypot(pa-a,pd-d),after=hypot(na-a,nd-d)
    const ux=(pa-a)/before,uy=(pd-d)/before,vx=(na-a)/after,vy=(nd-d)/after
    const convex=ux*vy-uy*vx<0
    if(r){
      const cut=min(r,before*.45,after*.45)
      for(const t of r<.003?[0,1]:[0,.5,1]){
        const p=(1-t)*(1-t),q=2*t*(1-t),s=t*t
        points.push({a:(a+ux*cut)*p+a*q+(a+vx*cut)*s,d:(d+uy*cut)*p+d*q+(d+vy*cut)*s,worn:convex?1:0})
      }
    }else points.push({a,d,worn:0},{a,d,worn:0}) // twice: both faces keep their own normal
    const left=min(r,after*.45),right=min(at(i+1)[2]||0,after*.45),length=after-left-right
    const stops=length>.007?[...(r?[.0035]:[]),...(right?[length-.0035]:[])]:[]
    for(let x=.05;x<length-.03&&!plain;x+=.04)stops.push(x)
    // A narrow scar needs points of its own, or it falls between two of them.
    for(const [,sa,sd,,r] of scars){
      const s=(sa-a)*vx+(sd-d)*vy-left,off=abs((sa-a)*vy-(sd-d)*vx)
      if(off<.004&&r<.02&&!plain)stops.push(s-1.6*r,s,s+1.6*r)
    }
    stops.sort((p,q)=>p-q)
    stops.filter((s,k)=>s>.002&&s<length-.002&&(!k||s-stops[k-1]>.002)).forEach(s=>points.push({a:a+vx*(left+s),d:d+vy*(left+s),worn:0}))
  }
  // Paint leaves the edges first and stays longer a few millimetres away from them.
  let girth=0
  points.forEach((p,i)=>{const q=points[i-1];if(q)girth+=hypot(p.a-q.a,p.d-q.d);p.girth=girth})
  const edges=points.filter(p=>p.worn)
  for(const p of points)if(!p.worn)for(const e of edges)p.worn=max(p.worn,.55*Math.exp(-(((p.a-e.a)**2+(p.d-e.d)**2)/.004**2)))
  // Share of the half plane in front of a point that the timber itself does not cover.
  points.forEach((p,i)=>{
    const q=points[(i+points.length-1)%points.length],r=points[(i+1)%points.length]
    const l=hypot(r.a-q.a,r.d-q.d)||1,na=(r.d-q.d)/l,nd=-(r.a-q.a)/l
    p.na=na;p.nd=nd
    let light=0,total=0
    for(let k=0;k<13;k++){
      const angle=(k-6)*.235,c=cos(angle),s=sin(angle),x=na*c-nd*s,y=nd*c+na*s
      let near=.03
      for(let j=0;j<n;j++){
        const [ax,ay]=at(j),[bx,by]=at(j+1),ex=bx-ax,ey=by-ay,cross=x*ey-y*ex
        if(abs(cross)<1e-9)continue
        const t=((ax-p.a)*ey-(ay-p.d)*ex)/cross,u=((ax-p.a)*y-(ay-p.d)*x)/cross
        if(t>4e-4&&t<near&&u>=0&&u<=1)near=t
      }
      light+=c*near/.03;total+=c
    }
    p.open=light/total
  })
  return points
}
// How far the outline reaches in the direction sign (+-1) of a at the depth d.
export function reach(outline,sign,d){
  let far=-Infinity
  outline.forEach(([a,e],i)=>{
    const [b,f]=outline[(i+1)%outline.length]
    if((e-d)*(f-d)<=0)far=max(far,sign*(e===f?(sign>0?max(a,b):min(a,b)):a+(b-a)*(d-e)/(f-e)))
  })
  return sign*far
}

// Builds complete timbers into one geometry. A timber runs along x; a and d are the axes of its
// outline: {outline, x,a,d (unit vectors), from,to (metres or functions of a and d: mitres),
// curls: the number of flakes that are lifting off (hold is the map of the flakes),
// pitch (metres between sections), wear, edge, chips, tone:[light,yellow], scars:[x,a,d,rx,r,amount],
// bow (metres), caps:[start,end], buried: 1 or -1 when the side towards +a or -a is inside the wall,
// unseen: the depth d below which nobody looks closely, shade: false when its shadow does not matter}
// Plain copies of the timbers, without wear and a millimetre thinner, follow in the same buffers:
// they cast the shadow, and geometry.userData.view is the number of indices before them.
export function carpentry(timbers,coarse=1,hold=null){
  const strength=(u,v)=>{
    const {width,height,data}=hold,wrap=(x,n)=>((Math.floor(x*n)%n)+n)%n
    return data[(wrap(v,height)*width+wrap(u,width))*4]/255
  }
  const position=[],uv=[],fibre=[],coat=[],index=[]
  const make=(timber,number,plain)=>{
    const {outline,x:X,a:A,d:D,curls=0,wear=.06,edge=.5,chips=1,tone=[.5,.5],scars=[],bow=0,caps=[true,true],dirt=0,buried=0,unseen=-Infinity,joint:open=1}=timber
    const points=section(outline,plain,scars),seed=number*17.31+3.7
    const end=(e,p)=>typeof e==='function'?e(p.a,p.d):e
    // Backs and what lies behind the glass get long faces. Their edges stay straight, so that
    // they meet the finer faces beside them without a gap.
    const long=points.map((p,i)=>{
      const q=points[(i+1)%points.length],l=hypot(q.a-p.a,q.d-p.d)
      return !plain&&l>0&&max(p.worn,q.worn)<.3&&(q.a-p.a>.6*l||max(p.d,q.d)<unseen)
    })
    const starts=points.map(p=>end(timber.from,p)),stops=points.map(p=>end(timber.to,p))
    const first=min(...starts),last=max(...stops),pitch=(timber.pitch??.018)*coarse
    // Unequal steps keep the wear from looking machined.
    const xs=plain?[first,last]:[first,first+.0015,first+.006]
    if(!plain)for(let x=first+.006+pitch;x<last-.008;x+=pitch*(1+.45*lattice(xs.length,number)))xs.push(x)
    if(!plain)xs.push(last-.006,last-.0015,last)
    const flip=X[0]*(A[1]*D[2]-A[2]*D[1])+X[1]*(A[2]*D[0]-A[0]*D[2])+X[2]*(A[0]*D[1]-A[1]*D[0])
    const m=points.length+1,base=position.length/3
    const shiftU=.5+.5*lattice(number,91),shiftV=.5+.5*lattice(number,57),mirror=lattice(number,23)<0?-1:1
    const length=last-first,tail=points[points.length-1],around=tail.girth+hypot(points[0].a-tail.a,points[0].d-tail.d)
    for(const along of xs)for(let i=0;i<m;i++){
      const k=i%points.length,p=points[k],x=min(stops[k],max(starts[k],along))
      const near=min(x-starts[k],stops[k]-x)
      // Splinters start abruptly and run out along the grain.
      const jag=noise(x*46+seed*5,i*.13+seed),slow=noise(x*9+seed,seed),run=(x*21+seed)%1
      const splinter=max(0,jag*.8+slow*.5+.4*run-.5)
      const bite=p.worn*p.worn*chips*(.0007+.0052*splinter*splinter*1.6+.0006*noise(x*190,seed+i*.2))
      const uneven=plain?-.0012:.00045*noise(x*13+seed,p.girth*22+seed)+.00022*noise(x*70,p.girth*90+seed)
      const joint=plain?0:.0011*(1-smooth(0,.004,near))*open
      const off=(long[k]||long[(k+points.length-1)%points.length]?0:uneven-bite)-joint,bend=bow*sin(PI*(x-first)/length)
      const a=p.a+p.na*off+bend,d=p.d+p.nd*off+bend*.4
      for(let c=0;c<3;c++)position.push(X[c]*x+A[c]*a+D[c]*d)
      const girth=i===points.length?around:p.girth
      uv.push((mirror*x)/1.024+shiftU,flip*mirror*girth/.512+shiftV)
      fibre.push(mirror*X[0],mirror*X[1],mirror*X[2])
      let bare=wear+edge*p.worn*(.45+.75*noise(x*17+seed,seed*3)+.8*splinter*2)+.26*(1-smooth(0,.03,near))*open
      let soil=p.open*(.55+.45*smooth(-.002,.02,near))
      for(const [sx,sa,sd,rx,r,amount] of scars){
        const sway=.9*r*noise(x*38+sx*90,sa*70)
        const q=((x-sx)/rx)**2+((p.a-sa-p.nd*sway)**2+(p.d-sd+p.na*sway)**2)/(r*r)
        if(q<6)bare+=amount*Math.exp(-q)
      }
      coat.push(clamp(bare,0,1),clamp(soil-dirt),clamp(tone[0]+.12*noise(x*4+seed,seed)),clamp(tone[1]+.25*noise(x*3,seed+p.girth*8)))
    }
    for(let i=0;i<m-1;i++){
      const o=points[i],e=points[(i+1)%points.length],l=hypot(e.a-o.a,e.d-o.d)
      if(!plain&&l&&buried*(e.d-o.d)>.6*l)continue
      const step=long[i]?8:1
      for(let j=0;j<xs.length-1;j+=step){
        const p=base+j*m+i,q=p+1,r=base+min(j+step,xs.length-1)*m+i,s=r+1
        // The outline is counterclockwise seen from the end of x when (x,a,d) is right-handed.
        if(flip>0)index.push(p,q,s,p,s,r);else index.push(p,s,q,p,r,s)
      }
    }
    // Flakes that still hold on one side. They grow where the maps end the paint, and their free
    // edge rises over the bare wood.
    if(hold&&!plain)for(let tries=0,left=curls;left&&tries<curls*90;tries++){
      const pick=k=>.5+.5*lattice(tries*7+k,number*31+5)
      const i=Math.floor(pick(0)*(points.length-1)),j=2+Math.floor(pick(1)*(xs.length-5)),v0=base+j*m+i,v1=v0+1,v2=v0+m
      const corner=(v,out)=>out.fromArray(position,v*3)
      const o=corner(v0,new T.Vector3()),across=corner(v1,new T.Vector3()).sub(o),grow=corner(v2,new T.Vector3()).sub(o)
      if(across.length()<.004||grow.length()<.004)continue
      const bare=coat[v0*4],s=pick(2),t=pick(3),scale=across.length(),way=pick(4)<.5?-1:1
      const u=uv[v0*2]+(uv[v2*2]-uv[v0*2])*t,v=uv[v0*2+1]+(uv[v1*2+1]-uv[v0*2+1])*s
      const stepV=(uv[v1*2+1]-uv[v0*2+1])/scale*way,stepU=(uv[v2*2]-uv[v0*2])/grow.length()
      if(strength(u,v)<bare+.02||strength(u,v+stepV*.004)>bare||strength(u+stepU*.008,v)<bare||strength(u-stepU*.008,v)<bare)continue
      o.addScaledVector(across,s).addScaledVector(grow,t)
      grow.normalize();across.normalize().multiplyScalar(way)
      const up=new T.Vector3().crossVectors(across,grow).multiplyScalar(flip*way)
      const long=.006+.011*pick(5),wide=.004+.006*pick(6),radius=.007+.012*pick(7),start=position.length/3
      for(const face of [1,-1])for(let q=0;q<=3;q++)for(let p=0;p<=4;p++){
        const x=(p/2-1)*long*(1-.35*(q/3)**2+.22*noise(p*1.7+tries,q)),y=q/3*wide*(1-.5*(p/2-1)**2+.2*noise(p+tries,9)),turn=y/radius
        const rise=radius*(1-cos(turn))+.0006*face*.5+.0004,flat=radius*sin(turn)-.0015
        const w=o.clone().addScaledVector(grow,x).addScaledVector(across,flat).addScaledVector(up,rise)
        position.push(w.x,w.y,w.z)
        uv.push(u+stepU*x,v+stepV*(y-.0015))
        fibre.push(mirror*X[0],mirror*X[1],mirror*X[2])
        coat.push(0,face>0?.95:.55,clamp(tone[0]+(face>0?.1:-.35)),tone[1])
        if(p<4&&q<3){
          const a=start+(face>0?0:20)+q*5+p,b=a+1,c=a+5,d=c+1
          if(way*flip*face>0)index.push(a,d,c,a,b,d);else index.push(a,c,d,a,d,b)
        }
      }
      left--
    }
    for(const [side,j] of [[0,0],[1,xs.length-1]])if(caps[side]){
      // A board that is notched around the wall ends where it is longest.
      const ends=side?stops:starts,far=side?last:first
      const ring=points.map((p,i)=>i).filter(i=>typeof (side?timber.to:timber.from)!=='function'||abs(ends[i]-far)<1e-6)
      if(ring.length<3)continue
      const rim=ring.map(i=>new T.Vector2(points[i].a,points[i].d)),start=position.length/3
      for(const i of ring){
        for(let c=0;c<3;c++)position.push(position[(base+j*m+i)*3+c])
        uv.push(points[i].a/1.024+shiftU,points[i].d/.512+shiftV)
        fibre.push(A[0],A[1],A[2])
        coat.push(.5+.3*edge,.75,tone[0],tone[1])
      }
      for(const [p,q,r] of T.ShapeUtils.triangulateShape(rim,[]))
        if(flip>0===!!side)index.push(start+p,start+q,start+r);else index.push(start+p,start+r,start+q)
    }
  }
  timbers.forEach((timber,number)=>make(timber,number,false))
  const seen=index.length
  timbers.forEach((timber,number)=>timber.shade!==false&&make(timber,number,true))
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('fibre',new T.Int8BufferAttribute(fibre.map(v=>Math.round(v*127)),3,true))
  geometry.setAttribute('coat',new T.Uint8BufferAttribute(coat.map(v=>Math.round(v*255)),4,true))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  geometry.userData.view=seen
  geometry.setDrawRange(0,seen)
  return geometry
}

// Reads grey pictures into the channels of one texture.
export async function channels(urls,wrap){
  const images=await Promise.all(urls.map(url=>new T.ImageLoader().loadAsync(url)))
  const {width,height}=images[0],data=new Uint8Array(width*height*4)
  images.forEach((image,channel)=>{
    const grey=pixels(image,width,height)
    for(let i=0;i<data.length;i+=4)data[i+channel]=grey[i]
  })
  const map=new T.DataTexture(data,width,height)
  map.wrapS=map.wrapT=wrap
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=8
  map.needsUpdate=true
  return map
}
// A set of timbers as one mesh. The shadow map cannot show wear, and chips must not shade
// themselves: in the shadow pass the mesh is its plain copy.
export function assembly(timbers,material,parent,hold){
  const mesh=solid(new T.BufferGeometry(),material,parent)
  mesh.onBeforeShadow=()=>mesh.geometry.setDrawRange(mesh.geometry.userData.view,Infinity)
  mesh.onAfterShadow=()=>mesh.geometry.setDrawRange(0,mesh.geometry.userData.view)
  // Timber is drawn first: it hides much of the garden, which then costs nothing.
  mesh.renderOrder=-1
  return detail=>{
    mesh.geometry.dispose()
    mesh.geometry=carpentry(timbers,[2.4,1.5,1][detail.mesh],hold)
  }
}
const ready=new WeakMap()
// The maps of the paint are shared by the window and the sill.
export function film(world){
  if(!ready.has(world))ready.set(world,channels([flakes,relief,stain,grain],T.RepeatWrapping))
  return ready.get(world)
}
// Old oil paint over wood for every geometry of carpentry().
export async function paintwork(world){
  return surface({},{
    uniforms:{film:{value:await film(world)}},
    head:'varying vec2 st;varying vec4 coat_;varying vec3 along;',
    vertexHead:'attribute vec3 fibre;attribute vec4 coat;',
    position:'st=uv;coat_=coat;along=normalMatrix*fibre;',
    fragmentHead:paintHead,
    color:paintColor,
    rough:'roughnessFactor=mix(.88,.5+.4*mark.b,cover);',
    relief:`{
      vec3 t=along-normal*dot(along,normal);
      t*=inversesqrt(max(1e-6,dot(t,t))); // the grain can point straight out of the surface
      vec3 b=cross(t,normal);
      normal=normalize(normal-swell.x*t-swell.y*b);
    }`,
    shade:'outgoingLight=(outgoingLight-reflectedLight.indirectDiffuse*(1.-sheltered))*(1.-.75*deep);'
  })
}
