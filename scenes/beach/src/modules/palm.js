import * as T from '../../../../build/libs/three/three.module.min.js'
import {material} from './shared.js'
import {palm as place,bed} from './layout.js'
import {palmShadow,within,casting} from './palm-shadow.js'
import {fronds,leaflets,nodes,tall} from './palm-shape.js'
import {swaying} from './palm-sway.js'
import {wood} from './palm-wood.js'
import rib from '../shaders/palm.rib.glsl'
import leafVertex from '../shaders/palm.leaf.vert'
import leafFragment from '../shaders/palm.leaf.frag'
import stalkVertex from '../shaders/palm.stalk.vert'
import stalkFragment from '../shaders/palm.stalk.frag'
import woodVertex from '../shaders/palm.wood.vert'
import woodFragment from '../shaders/palm.wood.frag'
import castFragment from '../shaders/palm.cast.frag'
import barkPicture from '../assets/palm/bark.webp'
import fibrePicture from '../assets/palm/fibre.webp'

// map: size of the shadow map, pairs: leaflets on each side of a frond, wider: makes up for fewer
// of them, parts: pieces along a leaflet, stalk: pieces along and around a stalk
const levels={
  eco:{map:1024,pairs:64,wider:1.35,parts:4,stalk:[26,5]},
  high:{map:1536,pairs:92,wider:1,parts:5,stalk:[36,6]},
  ultra:{map:2048,pairs:92,wider:1,parts:6,stalk:[44,7]}
}

// A strip of two columns: across -1..1 or around 0..1, along 0..1.
function strip(columns,rows,from,to){
  const at=[],index=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    at.push(from+(to-from)*i/columns,j/rows,0)
    if(i&&j){const a=j*(columns+1)+i,b=a-columns-1;index.push(b-1,b,a-1,b,a,a-1)}
  }
  const one=new T.InstancedBufferGeometry()
  one.setAttribute('position',new T.BufferAttribute(new Float32Array(at),3))
  one.setIndex(index)
  return one
}

export async function palm({renderer,texture,trunkX}){
  const [bark,fibre]=await Promise.all([texture(barkPicture),texture(fibrePicture,{color:false})])
  bark.wrapT=T.ClampToEdgeWrapping
  const foot=palmShadow.uniforms.palmFoot.value,sway=swaying(foot),shadow=casting(renderer)
  const knots=new T.DataTexture(new Float32Array(nodes*fronds.length*3*4),nodes,fronds.length*3,T.RGBAFormat,T.FloatType)
  const screen=new T.Vector2(),uniforms={palmKnots:{value:knots},palmScreen:{value:screen},palmBark:{value:bark},palmFibre:{value:fibre},
    palmLean:{value:new T.Vector2()},palmTall:{value:tall}}
  const object=new T.Group(),casts=new T.Scene(),pieces=[]
  function piece(vertex,fragment,rest){
    const look=material({vertex:rib+vertex,fragment:within+(rib+fragment),uniforms,side:T.DoubleSide,...rest,defines:{...rest?.defines}})
    const cast=material({vertex:rib+vertex,fragment:castFragment,uniforms,side:T.DoubleSide,defines:{...rest?.defines,PALM_CAST:'',PALM_DEEP:'7.5'}})
    const seen=new T.Mesh(new T.BufferGeometry(),look),thrown=new T.Mesh(seen.geometry,cast)
    seen.frustumCulled=thrown.frustumCulled=false
    object.add(seen);casts.add(thrown)
    const one={shape(geometry,defines){
      seen.geometry.dispose()
      seen.geometry=thrown.geometry=geometry
      for(const m of defines?[look,cast]:[]){Object.assign(m.defines,defines);m.needsUpdate=true}
    },dispose(){seen.geometry.dispose();look.dispose();cast.dispose()}}
    pieces.push(one)
    return one
  }
  const trunk=piece(woodVertex,woodFragment),stalks=piece(stalkVertex,stalkFragment)
  const leaves=piece(leafVertex,leafFragment,{alphaToCoverage:true,defines:{PALM_PARTS:6,PALM_WIDER:'1.'}})
  trunk.shape(wood())
  let level
  // The foot follows the trunk of narrow pictures and stands on the ground there.
  function stand(){foot.set(trunkX(),bed(trunkX(),place.z,trunkX()),place.z)}
  return {object,
    refine({name}){
      level=levels[name]
      shadow.resize(level.map)
      const {seat,hold,self,count}=leaflets(level.pairs),blade=strip(1,level.parts,-1,1)
      for(const [key,list] of Object.entries({leafSeat:seat,leafHold:hold,leafSelf:self}))blade.setAttribute(key,new T.InstancedBufferAttribute(list,4))
      blade.instanceCount=count
      leaves.shape(blade,{PALM_PARTS:level.parts,PALM_WIDER:level.wider.toFixed(2)})
      const stalk=strip(level.stalk[1],level.stalk[0],0,1)
      stalk.setAttribute('stalkOf',new T.InstancedBufferAttribute(Float32Array.from(fronds,(_,i)=>i),1))
      stalk.instanceCount=fronds.length
      stalks.shape(stalk)
    },
    resize(width,height){screen.set(width/2,height/2);stand()},
    seek(t){stand();sway.seek(t)},
    step(t){sway.follow(t)},
    draw(){
      sway.write(knots.image.data)
      knots.needsUpdate=true
      uniforms.palmLean.value.set(...sway.lean)
      shadow.draw(casts)
    },
    dispose(){
      for(const one of pieces)one.dispose()
      for(const map of [bark,fibre,knots])map.dispose()
      shadow.dispose()
    }}
}
