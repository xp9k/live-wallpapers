import * as T from '../../../../../build/libs/three/three.module.min.js'
import {surface} from '../../modules/surface.js'
import colour from '../textures/books.webp'

// Bound books. Frame of a book: x across its thickness, y up its height, the spine at z=0
// looking to +z, the block of pages behind it down to z=-deep.
export async function binding(world){
  const map=await world.texture(colour)
  return surface({map,roughness:.74,specularIntensity:.7})
}
const COLS=8,ROWS=4,PAGES=31
const bands=[.12,.30,.50,.70,.88],leather=new Set([1,3,8,17,19,21,22,26])

export function shelf(fine=2){
  const position=[],uv=[],index=[],normal=[]
  // A sheet of points[row][i] with its own smooth normals, so that its edges stay sharp.
  function sheet(points,uvs,cell,matrix,flip){
    const first=position.length/3,n=points[0].length
    const at=points.map(row=>row.map(p=>new T.Vector3(...p).applyMatrix4(matrix)))
    points.forEach((row,j)=>row.forEach((p,i)=>{
      const a=at[j][Math.min(n-1,i+1)].clone().sub(at[j][Math.max(0,i-1)])
      const b=at[Math.min(at.length-1,j+1)][i].clone().sub(at[Math.max(0,j-1)][i])
      const m=a.cross(b).normalize();if(flip)m.negate()
      position.push(at[j][i].x,at[j][i].y,at[j][i].z);normal.push(m.x,m.y,m.z)
      const [u,v]=uvs[j][i],pad=.018
      uv.push((cell%COLS+pad+u*(1-2*pad))/COLS,1-(Math.floor(cell/COLS)+1-pad*.5-v*(1-pad))/ROWS)
      if(j&&i){const c=first+j*n+i,d=c-n;index.push(...flip?[d-1,c-1,d,d,c-1,c]:[d-1,d,c-1,d,c,c-1])}
    }))
  }
  function book({thick:t,high:h,deep:d,cell,open=0},matrix){
    const c=Math.min(.0028,t*.12),round=t*.2,steps=fine?7:4
    const rows=[0,.012,.05]
    if(leather.has(cell))for(const b of bands)rows.push(b-.022,b-.009,b+.009,b+.022)
    else rows.push(.25,.5,.75)
    rows.push(.95,.988,1)
    rows.sort((a,b)=>a-b)
    // Outside: cover, joint, spine, joint, cover.
    const outline=v=>{
      const raised=leather.has(cell)?bands.reduce((s,b)=>s+(Math.abs(v-b)<.012?.0016:0),0):0
      const tuck=v<.006||v>.994?.0012:0
      const pts=[[0,-d,0],[0,-d*.5,.18],[0,-.009,.33],[.0009,-.005,.36]]
      for(let i=1;i<steps;i++){
        const a=Math.PI*i/steps
        pts.push([t/2-Math.cos(a)*t/2,-.004+Math.sin(a)*(round+raised)-tuck,.36+.28*i/steps])
      }
      pts.push([t-.0009,-.005,.64],[t,-.009,.67],[t,-d*.5,.82],[t,-d,1])
      return pts
    }
    const out=rows.map(outline)
    sheet(out.map((r,j)=>r.map(([x,z])=>[x,rows[j]*h,z])),out.map((r,j)=>r.map(p=>[p[2],rows[j]])),cell,matrix,false)
    // Edges of the boards: head, foot and fore edge.
    for(const [y,flip] of [[0,false],[h,true]])for(const [x0,x1,u] of [[0,c,.02],[t-c,t,.98]])
      sheet([[[x0,y,-d],[x1,y,-d]],[[x0,y,-.003],[x1,y,-.003]]],[[[u,.01],[u,.01]],[[u+.1*(u<.5?1:-1),.01],[u+.1*(u<.5?1:-1),.01]]],cell,matrix,!flip)
    for(const [x0,x1,u] of [[0,c,.01],[t-c,t,.99]]){
      sheet([[[x0,0,-d],[x1,0,-d]],[[x0,h,-d],[x1,h,-d]]],[[[u,0],[u,0]],[[u,1],[u,1]]],cell,matrix,true)
      const x=x0?x0:x1
      sheet([[[x,0,-d],[x,0,-.004]],[[x,h,-d],[x,h,-.004]]],[[[.05,0],[.3,0]],[[.05,1],[.3,1]]],cell,matrix,!x0)
    }
    sheet([[[c,.0005,-.0035],[t-c,.0005,-.0035]],[[c,h-.0005,-.0035],[t-c,h-.0005,-.0035]]],[[[.4,0],[.6,0]],[[.4,1],[.6,1]]],cell,matrix,true)
    // Pages: a block with a hollow fore edge.
    const e=.0035,n=6,x=i=>c+(t-2*c)*i/n,back=i=>-d+e+(.0035+open)*Math.sin(Math.PI*i/n)
    const list=[...Array(n+1).keys()]
    sheet([0,1].map(k=>list.map(i=>[x(i),k?h-e:e,back(i)])),[0,1].map(k=>list.map(i=>[i/n,.05+.9*k])),PAGES,matrix,true)
    for(const [y,flip] of [[h-e,false],[e,true]])
      sheet([list.map(i=>[x(i),y,-.004]),list.map(i=>[x(i),y,back(i)])],[list.map(i=>[i/n,.2]),list.map(i=>[i/n,.75])],PAGES,matrix,flip)
  }
  const turn=new T.Matrix4(),move=new T.Matrix4()
  return {book,
    // Stands with its spine to the front, leaning by the angle (to the right when positive).
    stand(o,x,y,z,lean=0,yaw=0){
      // It rests on the lower corner of the side it leans to.
      const w=lean>0?o.thick:0
      move.makeTranslation(x+w,y,z).multiply(turn.makeRotationY(yaw)).multiply(turn.makeRotationZ(-lean)).multiply(turn.makeTranslation(-w,0,0))
      book(o,move)
    },
    // Lies on its side with the spine to the front, or its pages when back is true; x: left end.
    lie(o,x,y,z,yaw=0,back=false){
      move.makeTranslation(x+o.high/2,y,z-o.deep/2).multiply(turn.makeRotationY(yaw+(back?Math.PI:0)))
        .multiply(turn.set(0,-1,0,o.high/2, 1,0,0,0, 0,0,1,o.deep/2, 0,0,0,1))
      book(o,move)
    },
    mesh(material){
      const g=new T.BufferGeometry()
      for(const [name,data,size] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
      g.setIndex(index)
      const m=new T.Mesh(g,material)
      m.castShadow=m.receiveShadow=true
      return m
    }}
}
