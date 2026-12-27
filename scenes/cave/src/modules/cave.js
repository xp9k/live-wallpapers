import * as T from '../../../../build/libs/three/three.module.min.js'
import {body,rock,solid} from '../assets/models/cave-rock.js'
import {view} from './layout.js'

// Sorts the triangles from the bottom of the picture to its top. Band i begins at starts[i] and
// covers the heights lows[i]..highs[i], in metres at 1 m from the eye. What is behind the eye or
// beside the picture lies in the first and the last band with everything else beyond its edges.
const bands=64
function banded(geometry){
  const {array:position}=geometry.attributes.position,index=geometry.index.array,count=index.length/3,n=bands+2
  const bottom=(view.horizon-view.height)/view.focal,step=view.height/view.focal/bands
  const height=i=>(position[i*3+1]-view.eye[1])/Math.max(view.eye[2]-position[i*3+2],.2)
  const starts=new Uint32Array(n+1),lows=new Array(n).fill(Infinity),highs=new Array(n).fill(-Infinity),own=new Uint8Array(count)
  for(let t=0;t<count;t++){
    const a=height(index[t*3]),b=height(index[t*3+1]),c=height(index[t*3+2])
    const k=own[t]=Math.max(0,Math.min(n-1,1+Math.floor(((a+b+c)/3-bottom)/step)))
    lows[k]=Math.min(lows[k],a,b,c);highs[k]=Math.max(highs[k],a,b,c)
    starts[k+1]+=3
  }
  for(let k=0;k<n;k++)starts[k+1]+=starts[k]
  const at=starts.slice(),sorted=new Uint32Array(index.length)
  for(let t=0;t<count;t++){
    const o=at[own[t]]
    sorted[o]=index[t*3];sorted[o+1]=index[t*3+1];sorted[o+2]=index[t*3+2]
    at[own[t]]+=3
  }
  geometry.index.array.set(sorted)
  geometry.userData.bands={starts,lows,highs}
  return geometry
}

// Walls, vault and floor in one closed skin. The part inside the picture is a grid of rays of the
// eye, so it lies exactly where the reference shows it; behind that the hollow goes on to its
// mouth behind the viewer. Light enters through the throat of the hole and through the mouth.
export async function cave(world){
  const [material,{head,part,points,cols,rows,far}]=await Promise.all([rock(world),body()]),object=new T.Group()
  // light.js draws one strip of the picture at a time and only the bands in it.
  object.userData.banded=[]
  const add=geometry=>{
    const mesh=new T.Mesh(banded(geometry),material)
    object.userData.banded.push(mesh)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    object.add(mesh)
    return mesh
  }
  const lipP=points('lipP'),lipI=part('lipI'),gridS=part('gridS')
  function seen(step){
    const C=Math.floor((cols-1)/step)+1,R=Math.floor((rows-1)/step)+1,count=C*R,more=step===1?lipP.length/3:0
    const position=new Float32Array((count+more)*3),shown=new Uint8Array(count+more)
    for(let r=0,i=0;r<R;r++)for(let c=0;c<C;c++,i++){
      const d=far(c*step,r*step)
      position[i*3]=((c*step*head.step-9)-1360)/1848*d
      position[i*3+1]=1.57-((r*step*head.step-9)-728)/1848*d
      position[i*3+2]=-d
      shown[i]=gridS[r*step*cols+c*step]
    }
    if(more)position.set(lipP,count*3)
    const index=new Uint32Array((C-1)*(R-1)*6+(more?lipI.length:0))
    let n=0
    const gap=(a,b)=>Math.hypot(position[a*3]-position[b*3],position[a*3+1]-position[b*3+1],position[a*3+2]-position[b*3+2])>.10
    for(let r=0;r+1<R;r++)for(let c=0;c+1<C;c++){
      const a=r*C+c,b=a+1,e=a+C,f=e+1
      // Stretched cells are replaced by the lips.
      if(more&&(gap(a,b)||gap(e,f)||gap(a,e)||gap(b,f)||gap(b,e)))continue
      index[n++]=a;index[n++]=e;index[n++]=b
      index[n++]=b;index[n++]=e;index[n++]=f
    }
    if(more){index.set(lipI,n);n+=lipI.length}
    return solid(position,index.slice(0,n),shown)
  }
  const plain=name=>{const p=points(name+'P');return solid(p,part(name+'I'),new Uint8Array(p.length/3))}
  add(plain('rest'))
  add(plain('throat'))
  let front,step=0
  world.cave=object
  return {object,refine({rock:next}){
    if(next===step)return
    step=next
    if(front){
      object.remove(front)
      front.geometry.dispose()
      object.userData.banded.splice(object.userData.banded.indexOf(front),1)
    }
    front=add(seen(step))
  }}
}
