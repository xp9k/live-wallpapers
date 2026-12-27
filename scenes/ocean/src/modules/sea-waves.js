import * as T from '../../../../build/libs/three/three.module.min.js'
import {random,mix,smooth} from './noise.js'
import screen from '../shaders/screen.vert'
import fragment from '../shaders/sea.waves.frag'

// The waves of the surface: a sum of many small waves whose lengths and speeds are those of real water.
// Two square tiles that repeat: short waves, which focus the light on the reef, and the ripples on them.
export const tile=10,fine=2.3
// Slope of the surface at 100%, root of the mean square: waves and ripples.
export const steep=[.1,.042]
const wind=1.15,count=[64,44]

// size: metres of the tile, from .. to: waves on a side of it, shape: weight by the length in metres.
function choose(seed,n,size,from,to,shape){
  const rand=random(seed),taken=new Set(),list=[]
  for(let i=0;list.length<n;i++){
    const share=(i%n+rand())/n,k=from*(to/from)**share
    // Most of them run with the wind, some cross it or come back from the reef: that makes the light flicker.
    const angle=wind+(rand()<.62?(rand()+rand()-1)*1.15:(rand()-.5)*6.2832)
    const x=Math.round(k*Math.cos(angle)),y=Math.round(k*Math.sin(angle)),name=x+','+y
    if(!x&&!y||taken.has(name)||taken.has(-x+','+-y)&&rand()<.7)continue
    taken.add(name)
    const turns=Math.hypot(x,y),length=size/turns,k1=2*Math.PI/length
    list.push({x,y,turns,slope:shape(length)*(.55+.9*rand()),phase:rand()*2*Math.PI,speed:Math.sqrt(9.81*k1+7.4e-5*k1**3)})
  }
  const norm=Math.sqrt(list.reduce((sum,w)=>sum+w.slope**2/2,0))
  for(const w of list)w.slope/=norm
  return list
}
export function waves(renderer){
  const sets=[
    choose(11,count[0],tile,2,44,l=>mix(.1,1,smooth(.2,.5,l))*mix(1,.4,smooth(.9,3,l))),
    choose(23,count[1],fine,3,38,l=>mix(.12,1,smooth(.07,.26,l)))
  ]
  const values=sets.map(list=>list.map(({x,y})=>new T.Vector4(x,y,0,0)))
  const target=new T.WebGLRenderTarget(256,256,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:8})
  const sum=new T.ShaderMaterial({vertexShader:screen,fragmentShader:fragment,depthTest:false,depthWrite:false,
    defines:{LONG:count[0],SHORT:count[1]},uniforms:{broad:{value:values[0]},small:{value:values[1]}}})
  return {map:target.texture,target,sum,
    refine(size){target.setSize(size,size)},
    // t: seconds without a wrap: the phases are counted here, in full precision. strength: 1 is a light breeze.
    set(t,strength){
      sets.forEach((list,k)=>list.forEach(({turns,slope,phase,speed},i)=>{
        values[k][i].z=slope*steep[k]*strength/turns
        values[k][i].w=(phase-speed*t)%(2*Math.PI)
      }))
    },
    dispose(){target.dispose();sum.dispose()}
  }
}
