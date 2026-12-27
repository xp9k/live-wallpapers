import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial} from './shared.js'
import {unpack} from './models.js'
import {height,rock,normal} from './terrain.js'
import {view} from './layout.js'
import {random,mix,smooth} from './noise.js'
import packed from '../assets/models/ground-life.bin'
import vertex from '../shaders/ground.life.vert'
import fragment from '../shaders/ground.life.frag'
import castVertex from '../shaders/ground.cast.vert'

// Broken coral, shells and slow animals on the bottom. Nothing here moves: all of it is one mesh, laid out once.
// Can the eye see a place just above the ground?
function seen(x,y,z){
  const [ex,ey]=view.eye
  for(let t=.03;t<.95;t+=.02)if(height(x+(ex-x)*t,z*(1-t))>y+(ey-y)*t)return false
  return true
}
export function life({shadow,spots},stoneMap){
  const models=unpack(packed),rand=random(2024),list=[]
  const free=(x,z,r)=>spots.every(o=>Math.hypot(o.x-x,o.z-z)>r+o.r*(o.kind==='table'||o.kind==='leaf'?.45:.85))
  const apart=(x,z,r)=>list.every(o=>o.small||Math.hypot(o.x-x,o.z-z)>r+o.size)
  // Is no coral in the way? All of the body counts.
  const clear=(x,y,z,r)=>[[0,.5],[-.5,.5],[.5,.5]].every(([a,b])=>{
    const u=x+a*r,v=y+b*r
    return seen(u,v,z)&&spots.every(o=>{const t=o.z/z;return t>.98||Math.abs(u*t-o.x)>o.r*.75||Math.abs(view.eye[1]+(v-view.eye[1])*t-o.y-o.h*.5)>o.h*.5})
  })
  // The best of many places for one of the animals. taste: 0 for never.
  function settle(name,size,room,[u0,u1],[s0,s1],taste){
    let best,most=0
    for(let i=0;i<1500;i++){
      const s=mix(s0,s1,rand()),x=(mix(u0,u1,rand())-.5)*view.width*s,z=-s
      if(!free(x,z,room)||!apart(x,z,room))continue
      const n=normal(x,z,size*.6),y=height(x,z),like=taste(n,rock(x,z),x,y,z)*(.6+.4*rand())
      if(like>most&&view.eye[1]-y<.35*s&&clear(x,y,z,size)){most=like;best={name,size,x,y,z,n,turn:rand()*6.2832,tone:rand(),seed:rand()}}
    }
    // (Nothing is cut off by the lower edge of the picture.)
    if(best)list.push(best)
    return best
  }
  // Deeper than the ground around: a corner between the rocks.
  const nook=(x,y,z,r)=>{let sum=0;for(let k=0;k<8;k++)sum+=height(x+r*Math.cos(k*.785),z+r*Math.sin(k*.785));return sum/8-y}
  const shelf=(n,on)=>on>.8?smooth(.45,.9,n[1]):0
  // Soft animals need even ground under all of their body.
  const even=(n,x,y,z,r)=>{let off=0;for(let k=0;k<10;k++){const a=k*.6283,u=r*Math.cos(a),v=r*Math.sin(a);off=Math.max(off,Math.abs(height(x+u,z+v)-y+(n[0]*u+n[2]*v)/n[1]))}return smooth(.45,.1,off/r)}
  for(const [u,s] of [[[.56,1],[2.6,6.5]],[[.05,.36],[2.6,5.2]]]){const o=settle('clam',.3+.08*rand(),.17,u,s,(n,on)=>shelf(n,on));if(o)o.sink=.12}
  settle('blue',.13,.12,[.56,.97],[2.6,5.5],(n,on,x,y,z)=>on>.7&&n[1]>.4?even(n,x,y,z,.12):0)
  settle('blue',.11,.1,[.04,.42],[2.8,5.5],(n,on,x,y,z)=>on>.7&&n[1]>.4?even(n,x,y,z,.1):0)
  settle('orange',.1,.1,[.42,.62],[3,4.4],(n,on)=>on<.05?1:0)
  settle('cucumber',.3,.2,[.3,.5],[3.5,5],(n,on,x,y,z)=>on<.05&&rock(x-.4,z)+rock(x+.4,z)>.2?1:on<.05?.4:0)
  for(let i=0;i<9;i++)settle('urchin',.032+.012*rand(),.09,i%2?[.56,.95]:[.03,.42],[2.4,6.5],(n,on,x,y,z)=>on>.3?smooth(-.01,.1,nook(x,y,z,.14)):0)
  // Rubble gathers at the foot of the rock and in the hollows on it.
  const kinds=['stick','stick','fork','lump','stone','shard','stick','lump'],shells=['cone','cockle']
  for(let i=0,laid=0;i<16000&&laid<900;i++){
    const s=mix(1.9,13,rand()**1.7),x=(rand()-.5)*view.width*s*1.06,z=-s,on=rock(x,z),pick=rand(),big=rand()
    let near=0
    for(let k=0;k<6;k++)near=Math.max(near,rock(x+.17*Math.cos(k*1.047+i),z+.17*Math.sin(k*1.047+i))*1,rock(x+.4*Math.cos(k*1.047+i),z+.4*Math.sin(k*1.047+i))*.3)
    const y=height(x,z),n=normal(x,z,.05)
    const chance=on<.2?.012+.75*near:n[1]>.7?.12+1.1*smooth(0,.09,nook(x,y,z,.16)):0
    if(pick>chance||!free(x,z,-.02))continue
    const shell=rand()<(near>.5?.05:.3),name=shell?shells[Math.floor(rand()*2)]:kinds[Math.floor(rand()*kinds.length)]
    const size=shell?mix(.012,.03,big):(name==='stick'||name==='fork'?mix(.05,.17,big**2):mix(.014,.075,big**3))*(near<.4&&on<.2?.6:1)
    if(size/s<.0045||!seen(x,y+size*.4,z))continue
    list.push({name,size,x,y,z,n,turn:rand()*6.2832,tone:rand(),seed:rand(),small:true,lean:(rand()-.5)*.7,sink:shell?.1:name==='stick'||name==='fork'?.02:.3})
    laid++
  }
  // Near ones first: only they throw shadows that can be seen.
  list.sort((a,b)=>b.z-a.z)
  let points=0,corners=0,cast=0
  for(const {name,z} of list){points+=models[name].attributes.position.count;corners+=models[name].index.count;if(z>-8)cast=corners}
  const position=new Float32Array(points*3),facing=new Int8Array(points*4),skin=new Uint8Array(points*4),own=new Uint8Array(points*4),index=new Uint32Array(corners)
  const p=new T.Vector3(),q=new T.Vector3(),way=new T.Matrix4(),axis=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  let at=0,corner=0
  for(const o of list){
    const {position:a,normal:b,skin:c}=models[o.name].attributes,i=models[o.name].index.array,soft=['blue','orange','cucumber'].includes(o.name)
    // Up is the normal of the ground. The clams open towards the light in the channel, where the eye is.
    axis[1].set(...o.n)
    if(o.name==='clam')axis[1].lerp(p.set(-o.x,view.eye[1]-o.y,-o.z).normalize(),.45)
    axis[1].normalize()
    axis[0].set(Math.cos(o.turn),0,Math.sin(o.turn)).addScaledVector(axis[1],-axis[1].x*Math.cos(o.turn)-axis[1].z*Math.sin(o.turn)).normalize()
    if(o.lean)axis[1].applyAxisAngle(axis[0],o.lean*2)
    axis[2].crossVectors(axis[0],axis[1])
    way.makeBasis(...axis)
    for(let k=0;k<a.count;k++){
      p.fromBufferAttribute(a,k)
      if(soft){
        // Soft bodies follow the ground under each of their points.
        const cs=Math.cos(o.turn),sn=Math.sin(o.turn),x=o.x+(p.x*cs-p.z*sn)*o.size,z=o.z+(p.x*sn+p.z*cs)*o.size
        q.set(x,mix(height(x,z),o.y,.15)+p.y*o.size-.003,z).toArray(position,(at+k)*3)
        q.fromBufferAttribute(b,k);q.set(q.x*cs-q.z*sn,q.y,q.x*sn+q.z*cs)
      }else{
        p.y-=o.sink||0
        p.applyMatrix4(way).multiplyScalar(o.size)
        position[(at+k)*3]=p.x+o.x;position[(at+k)*3+1]=p.y+o.y;position[(at+k)*3+2]=p.z+o.z
        q.fromBufferAttribute(b,k).applyMatrix4(way)
      }
      q.normalize()
      facing[(at+k)*4]=q.x*127;facing[(at+k)*4+1]=q.y*127;facing[(at+k)*4+2]=q.z*127
      // Height above the ground, for the dark foot and the sand on it.
      own[(at+k)*4]=o.tone*255;own[(at+k)*4+1]=o.seed*255
      own[(at+k)*4+2]=255*Math.max(0,Math.min(1,(position[(at+k)*3+1]-o.y)/Math.max(.02,o.size*.4)))
    }
    skin.set(c.array,at*4)
    for(let k=0;k<i.length;k++)index[corner+k]=i[k]+at
    at+=a.count;corner+=i.length
  }
  for(const one of Object.values(models))one.dispose()
  const geometry=new T.BufferGeometry(),near=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('normal',new T.BufferAttribute(facing,4,true))
  geometry.setAttribute('skin',new T.BufferAttribute(skin,4,true))
  geometry.setAttribute('own',new T.BufferAttribute(own,4,true))
  geometry.setIndex(new T.BufferAttribute(index,1))
  near.setAttribute('position',geometry.attributes.position)
  near.setIndex(geometry.index)
  near.setDrawRange(0,cast)
  const body=new T.Mesh(geometry,material({vertex,fragment,uniforms:{stoneMap},side:T.DoubleSide})),caster=new T.Mesh(near),object=new T.Group()
  body.frustumCulled=caster.frustumCulled=false
  caster.layers.set(1)
  shadow.cast(caster,castMaterial({vertex:castVertex}))
  object.add(body,caster)
  // easy: only what lies near.
  return {object,refine(easy){geometry.setDrawRange(0,easy?cast:corners)},dispose(){geometry.dispose();near.dispose();body.material.dispose()}}
}
