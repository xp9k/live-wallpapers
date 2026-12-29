import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import {heading} from './wind.js'
import vertex from '../shaders/sky.screen.vert'
import noise from '../shaders/sky.noise.frag'

// The cumulus over the sea. A map of the sky, repeated every tile metres, tells where a cloud
// stands and how it is built: r the height of its smooth body above the base, g how steep that
// body is (cosine of its slope), b its size, a the distance to the outline of the nearest cloud,
// negative within. The shaders lay billows from two volumes of noise on it.
export const tile=40960
const side=1024,cell=tile/side
// streets: how many rows of clouds, from none to a nearly covered sky. More of them leave the first
// ones where they are.
export function population(streets){
  if(!streets){
    const empty=new T.DataTexture(new Uint8Array(4),1,1)
    empty.needsUpdate=true
    return empty
  }
  let seed=77411
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const bell=()=>(random()+random()+random()-1.5)*.8165
  const height=new Float32Array(side*side).fill(-240),size=new Float32Array(side*side).fill(1200),weight=new Float32Array(side*side).fill(10)
  // A dome with steep walls and a round top.
  function dome(x,z,r,h){
    const reach=Math.ceil(r*1.8/cell),u=x/cell,v=z/cell
    for(let j=Math.floor(v)-reach;j<=v+reach;j++)for(let i=Math.floor(u)-reach;i<=u+reach;i++){
      const d=((i-u)**2+(j-v)**2)*cell*cell/(r*r),own=Math.max(-240,h*(1-d**1.35))
      const n=(i&side-1)+(j&side-1)*side,old=height[n],k=.22*r,near=Math.max(0,k-Math.abs(own-old))
      height[n]=Math.max(own,old)+(old>-240?near*near/(4*k):0)
      const share=(1-Math.min(1,d/3.24))**2*r*r
      size[n]+=share*r
      weight[n]+=share
    }
  }
  // A cloud is wider than tall: domes along one axis, the highest near the middle, and shreds
  // around it that have not grown yet or are already dissolving.
  function cloud(x,z,r){
    const lean=random()*Math.PI,parts=3+Math.floor(r/70),tall=.3+.42*random()+r/3000
    const put=(a,b,own,high)=>dome(x+a*Math.cos(lean)-b*Math.sin(lean),z+a*Math.sin(lean)+b*Math.cos(lean),own,high)
    for(let i=0;i<parts;i++){
      const a=bell()*r*2,b=bell()*r*.9,away=Math.hypot(a/2,b/.9)/r,own=r*(.6-.28*away+.22*random())
      put(a,b,own,own*tall*Math.max(.18,1.65-.95*away+.45*random()))
    }
    for(let i=0;i<parts*.5;i++){
      const a=bell()*r*3.6,b=bell()*r*2.2,own=60+random()*Math.min(110,r*.4)
      put(a,b,own,own*(.35+.3*random()))
    }
  }
  // Clouds stand in groups, the groups in streets along the wind, with clear sky between them.
  // Small clouds are many, large ones few.
  for(let street=0;street<streets;street++){
    const sx=random()*tile,sz=random()*tile,groups=3+Math.floor(random()*4)
    for(let group=0;group<groups;group++){
      const on=(group-groups/2)*(2600+1500*random()),off=bell()*900,spread=500+1500*random(),rich=3+Math.floor(random()**1.5*16)
      const cx=sx+heading[0]*on-heading[1]*off,cz=sz+heading[1]*on+heading[0]*off
      for(let one=0;one<rich;one++){
        const a=bell()*spread*2,b=bell()*spread,r=Math.min(640,90*(1-random()*.985)**-.62)
        cloud(cx+heading[0]*a-heading[1]*b,cz+heading[1]*a+heading[0]*b,r)
      }
    }
  }
  // Soft steps between the domes, and one size for the whole neighbourhood of a cloud.
  const soften=(map,r)=>{
    for(const [a,b] of [[1,side],[side,1]])for(let j=0;j<side;j++){
      const line=Float32Array.from({length:side},(_,i)=>map[i*a+j*b])
      for(let i=0;i<side;i++){
        let sum=0
        for(let k=-r;k<=r;k++)sum+=line[i+k&side-1]
        map[i*a+j*b]=sum/(2*r+1)
      }
    }
  }
  for(let n=0;n<size.length;n++)size[n]/=weight[n]
  for(const [map,r] of [[height,1],[size,3],[size,3]])soften(map,r)
  // Distance to the outline from outside and from within: two sweeps, and once more for the seam.
  const [far,deep]=[1,-1].map(sign=>{
    const map=Float32Array.from(height,h=>sign*h>0?0:1e6),at=(i,j)=>map[(i&side-1)+(j&side-1)*side]
    for(let turn=0;turn<2;turn++){
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        const n=i+j*side
        if(map[n])map[n]=Math.min(map[n],at(i-1,j)+1,at(i,j-1)+1,at(i-1,j-1)+1.41,at(i+1,j-1)+1.41)
      }
      for(let j=side-1;j>=0;j--)for(let i=side-1;i>=0;i--){
        const n=i+j*side
        if(map[n])map[n]=Math.min(map[n],at(i+1,j)+1,at(i,j+1)+1,at(i+1,j+1)+1.41,at(i-1,j+1)+1.41)
      }
    }
    return map
  })
  const data=new Uint16Array(side*side*4),{toHalfFloat}=T.DataUtils
  const h=(i,j)=>height[(i&side-1)+(j&side-1)*side]
  for(let j=0,n=0;j<side;j++)for(let i=0;i<side;i++,n++){
    const slope=Math.hypot(h(i+1,j)-h(i-1,j),h(i,j+1)-h(i,j-1))/(2*cell)
    data.set([height[n],1/Math.sqrt(1+slope*slope),size[n],Math.min(6e4,(far[n]-deep[n])*cell*.92)].map(toHalfFloat),n*4)
  }
  const map=new T.DataTexture(data,side,side,T.RGBAFormat,T.HalfFloatType)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
// Volumes of billows: the coarse one for bodies and towers, the fine one for their crust.
export function volumes(renderer,small){
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:'precision highp int;'+noise,
    uniforms:{skySlice:{value:0},skyCells:{value:new T.Vector4()}},depthTest:false,depthWrite:false})
  const make=(size,...cells)=>{
    const target=new T.WebGL3DRenderTarget(size,size,size,{depthBuffer:false})
    Object.assign(target.texture,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,wrapR:T.RepeatWrapping,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter})
    material.uniforms.skyCells.value.set(...cells)
    const layer={render:(a,b)=>renderer.render(a,b),setRenderTarget:to=>renderer.setRenderTarget(to,layer.at)}
    for(layer.at=0;layer.at<size;layer.at++){
      material.uniforms.skySlice.value=(layer.at+.5)/size
      material.uniformsNeedUpdate=true
      pass(layer,material,target)
    }
    return target
  }
  const both=[make(small?64:128,small?3:4,small?7:9,small?13:20,3),make(small?32:64,small?3:6,small?6:13,2,4)]
  material.dispose()
  return both
}
