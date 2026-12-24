import * as T from '../../../../libs/three/three.module.min.js'
import {body,rock,solid} from '../assets/models/cave-rock.js'

// Walls, vault and floor in one closed skin. The part inside the picture is a grid of rays of the
// eye, so it lies exactly where the reference shows it; behind that the hollow goes on to its
// mouth behind the viewer. Light enters through the throat of the hole and through the mouth.
export async function cave(world){
  const [material,{head,part,points,cols,rows,far}]=await Promise.all([rock(world),body()]),object=new T.Group()
  const add=geometry=>{
    const mesh=new T.Mesh(geometry,material)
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
    if(front){object.remove(front);front.geometry.dispose()}
    front=add(seen(step))
  }}
}
