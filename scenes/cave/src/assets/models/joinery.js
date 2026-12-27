import * as T from '../../../../../build/libs/three/three.module.min.js'
import {surface} from '../../modules/surface.js'
import colour from '../textures/wood-colour.webp'
import normal from '../textures/wood-normal.webp'
import grain from '../textures/wood-grain.webp'
import ends from '../textures/wood-end.webp'
import age from '../textures/wood-age.webp'

// Size of the wood tile (it is twice as long) and of the end grain tile in metres.
const TILE=1.1,END=.3

// Hands leave a dark ring round these points: x, y, z in the cave, radius.
export const touched={value:[new T.Vector4(0,-9,0,.01),new T.Vector4(0,-9,0,.01)]}
// All furniture shares one wood. attribute wood: x worn edge, y dirt of a joint or a foot,
// z above .5 end grain, below how much the face was scrubbed.
const known=new WeakMap()
export function timber(world){
  if(!known.has(world))known.set(world,(async()=>{
    const [map,normalMap,roughnessMap,cut,old]=await Promise.all([world.texture(colour,{repeat:true}),
      world.texture(normal,{color:false,repeat:true}),world.texture(grain,{color:false,repeat:true}),world.texture(ends,{repeat:true}),
      world.texture(age,{color:false,repeat:true})])
    return surface({map,normalMap,roughnessMap,roughness:1,normalScale:new T.Vector2(.75,.75),vertexColors:true,specularIntensity:.8,shape:{
      uniforms:{ends:{value:cut},ages:{value:old},touched},
      pars:'attribute vec3 wood;varying vec3 vWood,vPlace;',position:'vWood=wood;vPlace=(modelMatrix*vec4(position,1.)).xyz;',
      fpars:'uniform sampler2D ends,ages;uniform vec4 touched[2];varying vec3 vWood,vPlace;float wornWood,soiled;',
      colour:`
float relief=texture2D(roughnessMap,vRoughnessMapUv).b;
float cutEnd=step(.5,vWood.z),low=1.-relief;
// Every board has its own place on the map of stains.
vec3 old=texture2D(ages,vMapUv*vec2(1.29,1.29)).rgb,near=texture2D(ages,vMapUv*vec2(3.1,2.3)+.37).rgb;
diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(ends,vMapUv).rgb,cutEnd);
diffuseColor.rgb*=vec3(1.16,1.40,1.52)*mix(.56,1.32,old.r)*mix(.82,1.16,near.r);
// Scrubbed and dried out: grey, first where people sit and eat.
float scrubbed=min(1.,(old.b*.75+near.b*.35)*(.22+3.*vWood.z*(1.-cutEnd)));
diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.5,.2))*vec3(1.62,1.44,1.24)+.006,scrubbed*.8);
// Soot, wax and spills, deepest in the hollows of the grain.
float black=min(1.,old.g*.85+near.g*.35)*(.45+.9*low);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0095,.0066,.0052),min(.85,black*.88)*(1.-.3*cutEnd));
// Dirt in joints, at the feet and round the knobs.
soiled=vWood.y*(.35+.9*near.r+.6*low);
for(int i=0;i<2;i++){float d=distance(vPlace,touched[i].xyz)/touched[i].w;soiled=max(soiled,(1.-smoothstep(.55,2.1+near.r,d))*(.6+.5*near.r));}
soiled=clamp(soiled,0.,1.);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.16+vec3(.0022,.0017,.0012),soiled*.85);
// Edges are rubbed down to paler wood here and there, in a narrow broken line.
float patchy=texture2D(ages,vMapUv*vec2(6.3,2.9)+.71).r;
wornWood=smoothstep(.50,.72,vWood.x*(.28+1.15*patchy)+.35*(relief-.5))*(1.-.7*soiled);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+vec3(.052,.034,.022),wornWood*.8);`,
      rough:'roughnessFactor=clamp(roughnessFactor-.10*wornWood+.2*soiled+.2*step(.5,vWood.z)-.08*vWood.z,.3,1.);'}})
  })())
  return known.get(world)
}

export const lerp=(a,b,t)=>a+(b-a)*t
export const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Smooth random curve along a line, -1..1.
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return (s-Math.floor(s))*2-1}
export function curve(x,seed){
  const i=Math.floor(x),t=x-i
  return lerp(hash(i+seed*57),hash(i+1+seed*57),t*t*(3-2*t))
}

// A workshop for one piece of furniture: solids are added one by one and joined into one mesh.
// fine: 0 coarse, 1 middle, 2 full detail.
export function workshop(seed,fine=2){
  const position=[],normals=[],uv=[],tint=[],wood=[],index=[]
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  let place=null
  // Adds points and triangles; normals are taken from the shape, twins share theirs along a seam.
  function add(points,uvs,marks,faces,tone,twins=[]){
    const first=position.length/3,n=points.length,sum=points.map(()=>new T.Vector3())
    const at=points.map(p=>{const v=new T.Vector3(...p);return place?v.applyMatrix4(place):v})
    const a=new T.Vector3(),b=new T.Vector3()
    for(let i=0;i<faces.length;i+=3){
      const [p,q,r]=[faces[i],faces[i+1],faces[i+2]]
      a.subVectors(at[q],at[p]);b.subVectors(at[r],at[p]);a.cross(b)
      sum[p].add(a);sum[q].add(a);sum[r].add(a)
    }
    for(const [p,q] of twins){sum[p].add(sum[q]);sum[q].copy(sum[p])}
    for(let i=0;i<n;i++){
      const s=sum[i].normalize()
      position.push(at[i].x,at[i].y,at[i].z);normals.push(s.x,s.y,s.z)
      uv.push(...uvs[i]);wood.push(...marks[i]);tint.push(...tone)
    }
    for(const f of faces)index.push(f+first)
  }
  // tone: brightness, grey: how much sun and scrubbing have bleached the wood.
  const tones=o=>{
    const k=(o.tone??1)*(.74+.52*random()),warm=(random()-.5)*.12
    const g=o.grey??0
    return [k*(1+warm)*(1-.02*g),k*(1+.02*g),k*(1-warm)*(1+.06*g)]
  }
  // A board between x, y and z limits, grain along the given axis. r: radius of its edges,
  // worn: how badly they are chipped, step: spacing of the sections, dirt: [start,end] grime
  // of the joints or feet and how far it reaches, seam: grime along the long edges, warp(x,y,z): bends the finished board, turn: matrix after warp.
  function board({x,y,z,along='x',r=.004,worn=1,step,dirt=[0,0],reach=[.055,.055],seam=0,warp,turn,cut=true,...o}){
    const limits={x,y,z},[l,p,q]={x:['x','y','z'],y:['y','z','x'],z:['z','x','y']}[along]
    const [l0,l1]=limits[l],[p0,p1]=limits[p],[q0,q1]=limits[q],long=l1-l0
    r=Math.min(r,(p1-p0)*.42,(q1-q0)*.42,long*.3)
    // Slim parts are cut from slowly grown wood with narrow rings.
    const slim=Math.min(Math.max(p1-p0,q1-q0)/.12,1),S=TILE/lerp(1.75,1,slim)
    const id=random()*900,shift=[random()*7,random()*7],flip=random()<.5?-1:1
    // The outline of a section: rounded corners with a flat band beside each.
    const ring=[],band=.007,arc=fine?[0,.5,1]:[0,1]
    const sides=[[p1-r,q0+r,-Math.PI/2],[p1-r,q1-r,0],[p0+r,q1-r,Math.PI/2],[p0+r,q0+r,Math.PI]]
    sides.forEach(([cp,cq,from],i)=>{
      for(const t of arc){
        const a=from+t*Math.PI/2
        ring.push({p:cp+Math.cos(a)*r,q:cq+Math.sin(a)*r,edge:t===.5?1:.72,corner:i,ip:-Math.cos(from+Math.PI/4),iq:-Math.sin(from+Math.PI/4)})
      }
      const next=sides[(i+1)%4],dp=next[0]-cp,dq=next[1]-cq,far=Math.hypot(dp,dq)
      if(far<band*2.2||!fine)return
      const op=Math.cos(from+Math.PI/2)*r,oq=Math.sin(from+Math.PI/2)*r
      for(const s of far>.05?[band,far/2,far-band]:[band,far-band])ring.push({p:cp+op+dp*s/far,q:cq+oq+dq*s/far,edge:0,corner:-1})
    })
    ring.push({...ring[0]})
    const n=ring.length
    let run=0
    const v=ring.map((c,i)=>{if(i)run+=Math.hypot(c.p-ring[i-1].p,c.q-ring[i-1].q);return run})
    // Stations along the board, with rounded ends.
    const count=Math.max(1,Math.round(long/((step??.035)*[2.4,1.4,1][fine])))
    const stations=[[l0,r],[l0+r*.3,r*.3],[l0+r,0]]
    for(let i=1;i<count;i++)stations.push([lerp(l0+r,l1-r,i/count),0])
    stations.push([l1-r,0],[l1-r*.3,r*.3],[l1,r])
    const points=[],uvs=[],marks=[],faces=[],twins=[]
    const mp=(p0+p1)/2,mq=(q0+q1)/2
    const spot=(a,b,c)=>{
      let P=l==='x'?[a,b,c]:l==='y'?[c,a,b]:[b,c,a]
      if(warp)P=warp(...P)
      if(turn){const w=new T.Vector3(...P).applyMatrix4(turn);P=[w.x,w.y,w.z]}
      return P
    }
    stations.forEach(([s,inset],row)=>{
      const near=Math.min(s-l0,l1-s),start=s-l0<l1-s
      const joint=dirt[start?0:1]*(1-ease(.004,reach[start?0:1],near))
      ring.forEach((c,i)=>{
        let {p:cp,q:cq}=c
        // Pull the ends in evenly, then chip and rub the corners.
        if(inset){cp-=Math.sign(cp-mp)*Math.min(inset,Math.abs(cp-mp));cq-=Math.sign(cq-mq)*Math.min(inset,Math.abs(cq-mq))}
        if(c.corner>=0){
          const seedling=id+c.corner*31
          const chip=ease(.62,.85,curve(s*41,seedling+7))*(.5+.5*curve(s*13,seedling))
          const d=worn*r*(.05*curve(s*5,seedling)+.62*Math.max(0,chip))*(c.edge===1?1:.4)
          cp+=c.ip*d;cq+=c.iq*d
        }
        // Hand planed faces are never quite flat.
        const w=.00022*worn
        points.push(spot(s,cp+w*curve(s*6+c.q*9,id+3),cq+w*curve(s*5+c.p*9,id+5)))
        uvs.push([(s*flip)/S/2+shift[0],v[i]/S+shift[1]])
        const tip=inset>0?.75:0
        marks.push([Math.min(1,Math.max(c.edge,tip)*Math.min(1,worn))*(1-.8*seam),c.corner<0?joint:Math.max(joint,seam),.42*(o.grey??0)])
        if(row&&i){
          const b=row*n+i,a=b-n
          faces.push(a-1,a,b-1,a,b,b-1)
        }
      })
      twins.push([row*n,row*n+n-1])
    })
    const tone=tones(o)
    add(points,uvs,marks,faces,tone,twins)
    if(!cut)return
    for(const end of [0,1]){
      const row=(end?stations.length-1:0)*n,cap=[],cuv=[],cm=[],cf=[]
      const middle=[0,0,0]
      for(let i=0;i<n-1;i++){
        const P=points[row+i]
        cap.push(P);for(let k=0;k<3;k++)middle[k]+=P[k]/(n-1)
        cuv.push([(ring[i].p-mp)/END+shift[1],(ring[i].q-mq)/END+shift[0]]);cm.push([.3,dirt[end],1])
        const j=(i+1)%(n-1)
        cf.push(...end?[n-1,i,j]:[n-1,j,i])
      }
      cap.push(middle);cuv.push([shift[1],shift[0]]);cm.push([0,dirt[end],1])
      add(cap,cuv,cm,cf,tone)
    }
  }
  // A turned solid such as a knob: profile [[distance along the axis, radius],...].
  function turned({at,axis=[0,0,1],profile,sides=fine?20:10,...o}){
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...axis).normalize())
    const points=[],uvs=[],marks=[],faces=[],twins=[],n=sides+1,s0=random()*5
    profile.forEach(([d,r],row)=>{
      for(let i=0;i<n;i++){
        const a=i/sides*2*Math.PI,v=new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,d).applyQuaternion(q)
        points.push([v.x+at[0],v.y+at[1],v.z+at[2]]);uvs.push([d/TILE+s0,a*.02/TILE+s0]);marks.push([o.rub??.2,o.dirty??0,0])
        if(row&&i){const b=row*n+i,c=b-n;faces.push(c-1,c,b-1,c,b,b-1)}
      }
      twins.push([row*n,row*n+n-1])
    })
    add(points,uvs,marks,faces,tones(o),twins)
  }
  function mesh(material){
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',position,3],['normal',normals,3],['uv',uv,2],['color',tint,3],['wood',wood,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    g.setIndex(index)
    const m=new T.Mesh(g,material)
    m.castShadow=m.receiveShadow=true
    return m
  }
  return {board,turned,mesh,random,add,
    // Everything added by work() is moved by the matrix.
    within(matrix,work){const old=place;place=old?old.clone().multiply(matrix):matrix;work();place=old}}
}

// A piece of furniture that is built again when the detail level changes.
export function furniture(at,yaw,material,build){
  const object=new T.Group()
  object.position.set(at[0],0,at[1])
  object.rotation.y=yaw
  let shown=-1
  return {object,refine({mesh}){
    if(mesh===shown)return
    shown=mesh
    for(const old of object.children.slice()){old.geometry.dispose();object.remove(old)}
    object.add(...build(mesh))
  }}
}
