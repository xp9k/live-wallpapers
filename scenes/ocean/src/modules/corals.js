import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial} from './shared.js'
import {simple} from './detail.js'
import {view} from './layout.js'
import {height} from './terrain.js'
import {random} from './noise.js'
import {shapes,specimens} from './coral-shapes.js'
import {reliefs} from './coral-relief.js'
import vertex from '../shaders/coral.vert'
import fragment from '../shaders/coral.frag'
import castVertex from '../shaders/coral.cast.vert'

// Colours as light thrown back, red, green, blue: the living skin, and the tips, rims or valleys. The tone of a
// colony lies between two neighbours in the list.
const colours={
  staghorn:[[[.4,.225,.06],[.62,.55,.42]],[[.46,.29,.09],[.66,.6,.5]],[[.33,.17,.065],[.42,.4,.62]],[[.3,.21,.12],[.6,.58,.62]],[[.42,.35,.17],[.68,.66,.5]],[[.3,.2,.27],[.55,.45,.7]],[[.36,.27,.4],[.62,.52,.74]]],
  cluster:[[[.36,.24,.14],[.55,.44,.3]],[[.46,.22,.25],[.64,.4,.44]],[[.34,.27,.13],[.55,.5,.3]],[[.4,.2,.3],[.62,.42,.55]],[[.31,.2,.28],[.5,.38,.52]],[[.45,.33,.2],[.62,.52,.36]]],
  table:[[[.37,.26,.13],[.66,.6,.44]],[[.42,.31,.14],[.7,.64,.45]],[[.28,.24,.12],[.55,.56,.36]],[[.33,.22,.15],[.6,.5,.46]],[[.36,.26,.24],[.6,.52,.62]],[[.44,.26,.1],[.68,.52,.34]]],
  boulder:[[[.36,.28,.12],[.46,.4,.22]],[[.3,.27,.14],[.42,.4,.26]],[[.38,.25,.13],[.52,.42,.28]],[[.3,.22,.24],[.44,.36,.42]],[[.42,.35,.17],[.54,.5,.32]]],
  brain:[[[.33,.22,.1],[.24,.3,.14]],[[.4,.3,.13],[.3,.27,.16]],[[.27,.19,.12],[.2,.33,.19]],[[.36,.26,.17],[.42,.38,.3]]],
  leaf:[[[.24,.135,.06],[.46,.35,.22]],[[.27,.185,.065],[.5,.43,.25]],[[.2,.14,.075],[.41,.34,.25]],[[.18,.17,.07],[.38,.4,.22]],[[.27,.13,.075],[.48,.32,.25]]]
}
const kinds=Object.keys(colours),codes={staghorn:0,cluster:1,table:2,boulder:3,brain:4,leaf:5}
// From how many pixels on (of a branch, or of the radius of a whole one) a colony gets the finer meshes, and how many
// triangles all of them may have in a picture 900 pixels high, with those that cast the shadows.
const steps={staghorn:[9,4.4,1.15,.75],cluster:[9.5,5,1.5,.95],table:[9,2.7,.95,.55],boulder:[55,24,11],brain:[70,28,12],leaf:[42,22,11]}
const budget={low:4e5,medium:6e5,high:8.8e5,ultra:1.25e6}

export async function corals(world){
  const {shadow,settings,frame}=world,{levels,weigh,build}=shapes(),relief=await reliefs(world),object=new T.Group()
  const uniforms={skinMap:{value:relief.skin},wideMap:{value:relief.wide}}
  const colonies=[],m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),n=new T.Vector3(),at=new T.Vector3(),size=new T.Vector3()
  // Does the ground hide a point from the eye?
  const hidden=(x,y,z)=>{
    const [ex,ey]=view.eye
    for(let k=1;k<26;k++){const t=k/26;if(height(ex+(x-ex)*t,z*t)>ey+(y-ey)*t+.05)return true}
    return false
  }
  const tables=world.spotsOf('table')
  for(const spot of world.spotsOf(...kinds)){
    const {kind,x,y,z,r,h,tone,seed,s}=spot,normal=[...spot.normal],rand=random(seed)
    // Nothing grows through the plate of a table.
    if(kind!=='table'&&tables.some(t=>Math.hypot(t.x-x,t.z-z)<t.r*.95&&y+h>t.y+t.h*.45&&y<t.y+t.h))continue
    // A small table on a narrow spire of rock looks like a mushroom.
    if(kind==='table'&&!spot.hero){
      let round=0
      for(let k=0;k<8;k++)round+=height(x+Math.cos(k*.785)*r,z+Math.sin(k*.785)*r)/8
      if(y-round>.8*r)continue
    }
    // The specimen of the most similar size, now and then another one.
    let best=0,least=1e9
    specimens[kind].forEach(([,own],i)=>{const d=Math.abs(Math.log(r/own))*(own===1?0:1)+rand()*.4;if(d<least){least=d;best=i}})
    // Massive ones rest on the ground with all of their foot.
    let base=y
    if(kind==='boulder'||kind==='brain'){
      const a=r*.75,e=height(x+a,z),w=height(x-a,z),f=height(x,z+a),b=height(x,z-a),l=Math.hypot(w-e,2*a,b-f)
      normal[0]=(w-e)/l;normal[1]=2*a/l;normal[2]=(b-f)/l
      base=Math.min(y,(e+w+f+b)/4)
    }
    // On a slope a table sits lower and grows out of the rock on one side: no long stalks.
    if(kind==='table'){
      let low=y
      for(let k=0;k<8;k++)low=Math.min(low,height(x+Math.cos(k*.785)*.22*r,z+Math.sin(k*.785)*.22*r))
      base=Math.max(low-.1*r,Math.min(base-.26*r*Math.min(1.7,Math.hypot(normal[0],normal[2])/normal[1]),(low+y)/2))
    }
    const [name,wide,tall,fine]=specimens[kind][best],scale=r/wide,lift=Math.max(.74,Math.min(1.35,h/tall/scale*(kind==='table'?.75:1)))*scale
    // Tables stay level, domes follow the ground, branches do so a little.
    const lean={table:.1,staghorn:.35,cluster:.6,boulder:.85,brain:.85,leaf:.5}[kind]
    n.set(normal[0]*lean,1-lean+normal[1]*lean,normal[2]*lean).normalize()
    q.setFromUnitVectors(up,n).multiply(turn.setFromAxisAngle(up,spot.turn))
    const sunk=kind==='boulder'||kind==='brain'?.25*h:.03*h
    m.compose(at.set(x,base-sunk,z),q,size.set(scale,lift,scale))
    const list=colours[kind],place=tone*(list.length-1),i=Math.min(list.length-2,Math.floor(place)),bright=.86+.28*rand()
    const tint=[0,1].map(k=>list[i][k].map((v,c)=>(v+(list[i+1][k][c]-v)*(place-i))*bright*(.95+.1*rand())))
    const top=y+h*1.05,seen=Math.abs(x)<view.width*.5*s+r+.35&&![[0,top],[-r*.8,top-h*.25],[r*.8,top-h*.25],[0,y+h*.4]].every(([a,b])=>hidden(x+a,b,z))
    colonies.push({kind,name,tall,matrix:m.toArray(),tint,look:[rand(),scale],fine:fine*scale/s,seen,near:s<17.5&&Math.abs(x)<9.5,below:kind==='table'&&y+h*.85>view.eye[1]+.12})
  }
  colonies.sort((a,b)=>b.fine-a.fine)
  const looks={},casting=castMaterial({vertex:castVertex})
  const look=(kind,sheet,far)=>looks[kind+sheet+far]??=material({vertex,fragment,uniforms,defines:{KIND:codes[kind],SHEET:sheet?1:0,FAR:far?1:0},side:kind==='leaf'?T.DoubleSide:T.FrontSide})
  const meshes=new Map()
  // All colonies of one specimen in one level of detail.
  function mesh(id,geometry,own,cast){
    if(meshes.has(id))return meshes.get(id)
    const g=new T.BufferGeometry()
    g.setIndex(geometry.index)
    for(const [key,value] of Object.entries(geometry.attributes))g.setAttribute(key,value)
    const one=new T.InstancedMesh(g,own,1)
    one.frustumCulled=false
    object.add(one)
    if(cast){shadow.cast(one,casting);one.layers.set(1)}
    meshes.set(id,one)
    return one
  }
  const made={},weights={}
  let level=null,easy=false,scale=0
  // The level of detail for the size on the screen. The shadow is soft: a coarser mesh will do.
  const pick=({kind,fine},pixels)=>{const k=steps[kind].findIndex(v=>fine*pixels>v);return k<0?levels(kind)-1:k}
  const coarse=(kind,k)=>kind==='table'?(k<3?3:4):kind==='staghorn'?(k<3?2:4):kind==='cluster'?[2,2,3,4,4][k]:Math.min(3,k+1)
  const weight=(kind,name,k,how)=>weights[name+k+!!how.below+!!how.cast]??=weigh(kind,name,k,how)
  function total(pixels){
    let sum=0
    for(const one of colonies){
      const k=pick(one,pixels)
      if(one.seen)sum+=weight(one.kind,one.name,k,{below:one.below})
      if(one.near)sum+=weight(one.kind,one.name,coarse(one.kind,k),{cast:true})
    }
    return sum
  }
  function sort(pixels){
    scale=pixels
    const most=Math.min(2.8e6,budget[level.name]*(easy?.4:1)*(pixels/860)**.75)
    let fine=pixels
    // Too many: all of them step back a little.
    for(let i=0;i<24&&total(fine)>most;i++)fine*=.9
    const groups=new Map(),into=(id,colony,make)=>{if(!groups.has(id))groups.set(id,{list:[],make});groups.get(id).list.push(colony)}
    for(const colony of colonies){
      const {kind,name,tall,seen,near,below}=colony,k=pick(colony,fine),c=coarse(kind,k)
      const get=(level,how)=>made[name+level+!!how.below+!!how.cast]??=build(tall,kind,name,level,how)
      if(seen)into(name+'/'+k+'/'+(below?'below':''),colony,()=>[get(k,{below}),kind,false])
      if(near)into(name+'/'+c+'/cast',colony,()=>[get(c,{cast:true}),kind,true])
    }
    for(const one of meshes.values())one.visible=false
    for(const [id,{list,make}] of groups){
      const [parts,kind,cast]=make(),order=+id.split('/')[1]
      const place=new Float32Array(list.length*16),tint=new Float32Array(list.length*3),tip=new Float32Array(list.length*3),own=new Float32Array(list.length*2)
      list.forEach((colony,i)=>{place.set(colony.matrix,i*16);tint.set(colony.tint[0],i*3);tip.set(colony.tint[1],i*3);own.set(colony.look,i*2)})
      for(const [key,geometry] of Object.entries(parts)){
        if(!geometry)continue
        const one=mesh(id+key,geometry,cast?casting:look(kind,key==='sheet',order>2),cast)
        one.instanceMatrix=new T.InstancedBufferAttribute(place,16)
        one.count=list.length
        one.visible=true
        if(cast)continue
        // Big near corals first: they hide much of the ground and of each other.
        one.renderOrder=-10+order
        one.geometry.setAttribute('tint',new T.InstancedBufferAttribute(tint,3))
        one.geometry.setAttribute('tipTint',new T.InstancedBufferAttribute(tip,3))
        one.geometry.setAttribute('look',new T.InstancedBufferAttribute(own,2))
      }
    }
  }
  const pixels=h=>h/(view.height*frame.height)
  return {object,
    // resize always comes after it and does the work.
    refine(next){level=next;easy=simple(settings,'corals');scale=0},
    resize(w,h){const now=pixels(h);if(!scale||Math.abs(now/scale-1)>.12)sort(now)},
    dispose(){
      relief.dispose();casting.dispose()
      for(const one of Object.values(looks))one.dispose()
      for(const one of meshes.values()){one.geometry.dispose();one.dispose()}
    }}
}
