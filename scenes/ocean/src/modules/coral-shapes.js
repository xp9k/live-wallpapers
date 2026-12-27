import * as T from '../../../../build/libs/three/three.module.min.js'
import packed from '../assets/models/coral.bin'
import {unpack} from './models.js'
import {sink,tubes,lawn,weigh,weighLawn} from './coral-build.js'

// The grown specimens of build/models/corals.cjs in several levels of detail, the finest first. A mesh is only made
// when a colony on the screen needs it. Coarse levels of branches have skeletons of their own (from).
const blunt=true
const branches={
  staghorn:[{sides:8,knobs:.16},{sides:6,stride:2,least:.012,knobs:.1},{sides:3,stride:3,least:.028,thick:1.2},{from:'b',sides:3,thick:1.1},{from:'c',sides:3}],
  cluster:[{sides:8,knobs:.22,flat:1.22,blunt},{sides:6,stride:2,least:.008,flat:1.2,blunt},{sides:4,stride:4,least:.02,thick:1.18,blunt},{from:'b',sides:4,stride:2,blunt},{from:'c',sides:3,stride:2,blunt}]
}
// For the shadow, which is soft: half as many triangles.
const casters={staghorn:{sides:3,stride:4,least:.03,thick:1.2},cluster:{sides:3,stride:5,least:.016,thick:1.25,blunt}}
const plates=[{sheet:0,spokes:{sides:7},turf:{sides:5,rings:3}},{sheet:0,spokes:{sides:4,stride:2},turf:{sides:3,rings:2}},{sheet:1,spokes:{sides:3,stride:2},turf:{sides:3,rings:1}},{sheet:1,spokes:{sides:3,stride:3}},{sheet:2}]
// Radius and height of a specimen in metres, then the size that decides how fine it has to be: a branch or the whole.
export const specimens={
  staghorn:[['staghorn0',.37,.44,.014],['staghorn1',.39,.42,.015],['staghorn2',.6,.58,.02],['staghorn3',.18,.19,.011]],
  cluster:[['cluster0',.15,.155,.0175],['cluster1',.16,.15,.019],['cluster2',.09,.095,.0135]],
  table:[['table0',.72,.39,.0135],['table1',1.12,.57,.018],['table2',.36,.17,.011],['table3',.4,.26,.012]],
  boulder:[['boulder0',1,.93,1],['boulder1',1,.8,1],['boulder2',1,1.05,1]],
  brain:[['brain0',1,.88,1],['brain1',1,.98,1]],
  leaf:[['leaf0',.44,.32,.44],['leaf1',.25,.18,.25],['leaf2',.3,.25,.3]]
}
function geometry({position,normal,axis,grow,place,index}){
  const one=new T.BufferGeometry()
  one.setAttribute('position',new T.BufferAttribute(position,3))
  one.setAttribute('normal',new T.BufferAttribute(normal,4,true))
  one.setAttribute('axis',new T.BufferAttribute(axis,4,true))
  one.setAttribute('grow',new T.BufferAttribute(grow,4,true))
  one.setAttribute('place',new T.BufferAttribute(place,2))
  one.setIndex(new T.BufferAttribute(index,1))
  return one
}
export function shapes(){
  const all=unpack(packed),kept={}
  const list=(name,key)=>all[name].attributes[key].array
  const shares=(name,key,most=1)=>Float32Array.from(list(name,key),v=>v/255*most)
  const ways=(name,most)=>{const from=list(name,'normal');return Float32Array.from({length:from.length/4*3},(_,i)=>from[Math.floor(i/3)*4+i%3]/most)}
  // A skeleton as tubes() wants it, a turf as lawn() does.
  const bones=name=>kept[name]??={position:list(name,'position'),parent:all[name].index.array,radius:shares(name,'thick',.08),open:shares(name,'open'),side:ways(name,127)}
  const turf=name=>kept[name]??={position:list(name,'position'),side:ways(name,127),radius:shares(name,'thick',.04),tall:shares(name,'tall',.08),open:shares(name,'open'),rim:shares(name,'rim')}
  // What a level of a specimen consists of. below: a table that is only seen from below, cast: for the shadow.
  function plan(kind,name,level,{below=false,cast=false}={}){
    if(kind==='table'){
      const {sheet,spokes,turf:grass}=plates[level]
      return {sheet:name+'sheet'+sheet,spokes:spokes&&!cast&&[name+'spokes',spokes],lawn:grass&&!cast&&[name+'lawn',below?{...grass,keep:.35}:grass]}
    }
    if(!branches[kind])return {sheet:name+level}
    const {from='',...how}=cast&&level<3?casters[kind]:branches[kind][level]
    return {spokes:[name+from,how]}
  }
  return {
    levels:kind=>kind==='table'?5:branches[kind]?5:4,
    weigh(...one){
      const {sheet,spokes,lawn:grass}=plan(...one)
      return (sheet?all[sheet].index.count/3:0)+(spokes?weigh(bones(spokes[0]),spokes[1]):0)+(grass?weighLawn(turf(grass[0]).radius.length,grass[1]):0)
    },
    // {branch, sheet}: a mesh of branches and a surface, one of them or both.
    build(top,...one){
      const {sheet,spokes,lawn:grass}=plan(...one),out=sink()
      if(spokes)tubes(bones(spokes[0]),{...spokes[1],top,tips:one[0]==='table'?0:1},out)
      if(grass)lawn(turf(grass[0]),{...grass[1],top},out)
      return {sheet:sheet?all[sheet]:null,branch:out.count?geometry(out.done()):null}
    }
  }
}
