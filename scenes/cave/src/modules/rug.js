import * as T from '../../../../build/libs/three/three.module.min.js'
import {rug as corners} from './layout.js'
import {surface} from './surface.js'
import {cord,join} from '../assets/models/cloth.js'
import colour from '../assets/textures/jute.webp'
import relief from '../assets/textures/jute-normal.webp'
import crumple from '../assets/textures/cloth-crumple.webp'

// Jute rug: ribs of 19 mm run across it, a rib is a chain of lumps of 16 mm. The warps end in a
// fringe at both short sides. Corners: near left, near right, far right, far left.
const rib=.019,tile=[.304,.296],thick=.010
export async function rug(world){
  const [map,normalMap,creases]=await Promise.all([world.texture(colour,{repeat:true}),
    world.texture(relief,{color:false,repeat:true}),world.texture(crumple,{color:false,repeat:true})])
  const material=surface({map,normalMap,normalScale:new T.Vector2(1.4,1.4),roughness:.95,specularIntensity:.3,shape:{
    uniforms:{creases:{value:creases}},fpars:'uniform sampler2D creases;',
    // Trodden earth and dust in patches, worn lighter where feet go.
    colour:`float soil=texture2D(creases,vMapUv*.26+.17).b*.6+texture2D(creases,vMapUv*.82).b*.4;
diffuseColor.rgb*=mix(vec3(1.14,1.10,1.08),vec3(.62,.58,.54),smoothstep(.25,.85,soil));`}})
  const [nl,nr,fr,fl]=corners,mix=(a,b,t)=>a+(b-a)*t
  const wide=(Math.hypot(nr[0]-nl[0],nr[1]-nl[1])+Math.hypot(fr[0]-fl[0],fr[1]-fl[1]))/2
  const deep=(Math.hypot(fl[0]-nl[0],fl[1]-nl[1])+Math.hypot(fr[0]-nr[0],fr[1]-nr[1]))/2
  const waves=(a,...w)=>w.reduce((s,[size,turns,at])=>s+size*Math.sin(a*turns*2*Math.PI+at),0)
  // Floor point for s along the rug and t from the near to the far side; the outline is not quite straight.
  function ground(s,t){
    const u=s/wide,v=t/deep
    const x=mix(mix(nl[0],nr[0],u),mix(fl[0],fr[0],u),v),z=mix(mix(nl[1],nr[1],u),mix(fl[1],fr[1],u),v)
    const side=mix(waves(u,[.006,1.1,.4],[.003,2.7,2]),waves(u,[.005,.9,3],[.003,3.1,1]),v),end=mix(waves(v,[.006,.8,1],[.003,2.3,0]),waves(v,[.005,1.2,2],[.003,2.9,4]),u)
    return [x+end,z+side]
  }
  // It lies on uneven ground and has a few low swells.
  const swell=(s,t)=>.0015+.0018*(1+waves(s/wide+.35*t/deep,[.6,2.3,1],[.4,4.1,2.2]))*(.5+.5*Math.sin(t/deep*5+s*2.1))
  const object=new T.Group()
  let shown=-1
  function body(fine){
    const per=[1,3,6][fine],cols=Math.round(wide/rib)*per+1,lines=[[0,-.004],[-.0022,.003],[-.0015,.0065],[.0015,.0098],[.005,thick]]
    const inner=[12,24,44][fine],rows=[...lines]
    for(let i=1;i<inner;i++)rows.push([mix(.005,deep-.005,i/inner),thick])
    rows.push(...lines.slice().reverse().map(([o,y])=>[deep-o,y]))
    const position=[],uv=[],index=[]
    for(const [t,y] of rows)for(let k=0;k<cols;k++){
      const s=k/(cols-1)*wide,f=s/rib,bump=Math.abs(Math.cos((f-.5)*Math.PI)),edge=Math.min(1,Math.min(s,wide-s)/.006)
      const rim=t<.004?-1:t>deep-.004?1:0,uneven=Math.sin(Math.floor(f)*12.9898)*.0016
      const [x,z]=ground(s,t+rim*(.0028*bump+uneven))
      position.push(x,y>0?swell(s,t)+y*(.35+.65*Math.sqrt(edge))-.0045*(1-bump)*(y>.008):y,z)
      uv.push(s/tile[0],(t+(y<.009?(rim<0?-1:1)*(thick-y):0))/tile[1])
    }
    for(let r=0;r+1<rows.length;r++)for(let k=0;k+1<cols;k++){
      const a=r*cols+k,b=a+1,c=a+cols,d=c+1
      index.push(a,b,d,a,d,c)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  function fringe(fine){
    let seed=977
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const parts=[],steps=[5,8,11][fine],sides=[3,4,5][fine]
    for(const end of [0,1]){
      let drift=0
      for(let t=.006;t<deep-.004;t+=.024+.008*random()){
        // A knot of warps, then loose strands that were trodden in one direction.
        drift=drift*.6+(random()-.5)*.9
        const [x0,z0]=ground(end*wide,t),[x1,z1]=ground(end*wide-(end?.05:-.05),t)
        const away=Math.atan2(z0-z1,x0-x1),length=.070+.035*random(),n=4+Math.floor(random()*3)
        for(let i=0;i<n;i++){
          let a=away+drift*.45+(i/(n-1)-.5)*.30+(random()-.5)*.16
          const turn=(random()-.5)*1.1+drift*.8,long=length*(.7+.45*random()),r=.0030+.0010*random(),points=[],uvs=[]
          let x=x0-Math.cos(away)*.006,z=z0-Math.sin(away)*.006+(random()-.5)*.004
          const lift=.004*random(),v=random()*9,start=swell(end*wide,t)+.006
          for(let k=0;k<=steps;k++){
            const p=k/steps
            points.push([x,Math.max(r*.8,mix(start,.0015,Math.min(1,p*2.4)))+.0015+lift*Math.sin(p*Math.PI*1.6)*p+i%2*.0012,z])
            uvs.push([v+.06,v+p*long/tile[1]*.35])
            a+=turn/steps+(random()-.5)*.12
            x+=Math.cos(a)*long/steps;z+=Math.sin(a)*long/steps
          }
          // Two plies twist round each other near the viewer, one cord does it further down.
          const taper=q=>r*(1-.55*q*q)
          if(fine<2)parts.push(cord(points,taper,uvs,{sides}))
          else for(const ply of [0,Math.PI])parts.push(cord(points.map(([px,py,pz],k)=>{
            const w=ply+k*1.25,q=k/steps
            return [px+Math.cos(w)*r*.62*(1+q*.8),py+Math.sin(w)*r*.5+.0005,pz+Math.sin(w+1)*r*.62*(1+q*.8)]
          }),q=>taper(q)*.74,uvs,{sides:4}))
        }
      }
    }
    return parts
  }
  return {object,refine({mesh}){
    if(mesh===shown)return
    shown=mesh
    for(const old of object.children.slice()){old.geometry.dispose();object.remove(old)}
    const m=new T.Mesh(join([body(mesh),...fringe(mesh)]),material)
    m.castShadow=m.receiveShadow=true
    object.add(m)
  }}
}
