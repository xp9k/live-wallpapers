import * as T from '../../../../build/libs/three/three.module.min.js'

// Meshes that build/models made: see pack() in build/models/pack.cjs. Gives {name: geometry}. Positions are in
// metres, normals are unit vectors, everything else is 0..1 in the attribute of its own name.
export function unpack(bytes){
  const data=bytes.byteOffset%4?bytes.slice():bytes,{buffer,byteOffset:start}=data
  const length=new Uint32Array(buffer,start,1)[0],head=JSON.parse(new TextDecoder().decode(data.subarray(4,4+length)))
  const from=start+4+length,result={}
  for(const {name,count,index,wide,low,step,extra,at} of head){
    const geometry=new T.BufferGeometry(),raw=new Uint16Array(buffer,from+at.position,count*3),position=new Float32Array(count*3)
    for(let i=0;i<position.length;i++)position[i]=low[i%3]+raw[i]*step[i%3]
    geometry.setAttribute('position',new T.BufferAttribute(position,3))
    geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,from+at.normal,count*4),4,true))
    for(const [key,size] of Object.entries(extra))geometry.setAttribute(key,new T.BufferAttribute(new Uint8Array(buffer,from+at[key],count*size),size,true))
    geometry.setIndex(new T.BufferAttribute(wide?new Uint32Array(buffer,from+at.index,index):new Uint16Array(buffer,from+at.index,index),1))
    result[name]=geometry
  }
  return result
}
