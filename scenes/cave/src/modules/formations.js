import * as T from '../../../../libs/three/three.module.min.js'
import {body,rock,solid} from '../assets/models/cave-rock.js'
import {bed,bookcase,chairs,nightstand,rug,table} from './layout.js'

// Ground that belongs to the rug and the furniture: no loose stones there.
const areas=[rug,nightstand.corners,bookcase.corners]
const feet=[...bed.foot,...bed.head,...table.legs,...chairs.flatMap(c=>[...c.back,...c.front])]
function kept(x,z,room){
  if(feet.some(([a,b])=>Math.hypot(x-a,z-b)<room+.05))return true
  return areas.some(area=>{
    let inside=false,near=1e9
    area.forEach(([ax,az],i)=>{
      const [bx,bz]=area[(i+1)%area.length],dx=bx-ax,dz=bz-az
      if((az>z)!==(bz>z)&&x<ax+dx*(z-az)/dz)inside=!inside
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
      near=Math.min(near,Math.hypot(x-ax-dx*t,z-az-dz*t))
    })
    return inside||near<room
  })
}

// Everything that stands or hangs free: the great stalactites and stalagmites and the boulders,
// closed solids made by build/cave/shell.py, and single icicles and pebbles made here.
// Icicles by pixels of the reference: x, root, tip, width at the root.
const icicles=[[660,372,424,13],[697,362,438,13],[760,330,388,9],[852,222,300,20],[862,215,317,22],[879,262,346,15],[893,250,300,10],[977,104,158,13],[1020,146,201,12],[1078,118,180,8],
  [1183,290,345,9],[1193,292,340,9],[1202,290,348,11],[1213,292,338,9],[1222,290,330,8],
  [1238,250,285,8],[1252,252,315,9],[1270,254,322,13],[1278,255,334,14],[1287,255,330,12],[1300,256,326,13],[1310,255,322,10],[1322,252,292,8],[1333,250,315,10],[1345,252,300,8],[1357,250,290,8],
  [1720,284,323,9],[1739,284,352,13],[1750,286,312,7],[2055,345,427,12],[2070,350,456,14],[2086,350,410,9],[2100,355,440,12],[2123,372,491,25],[2138,375,436,10],[2154,378,446,11],[2170,382,430,9],[2188,380,461,24],[2202,390,440,10],[2217,408,482,17],
  [1130,178,204,6],[1146,178,212,7],[1162,176,208,6],[1178,178,214,7],[1196,180,210,6],[1210,180,206,6],[1232,178,212,6]]

export async function formations(world){
  const [material,{head,part,points,behind,far}]=await Promise.all([rock(world),body()]),object=new T.Group()
  let seed=4711
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const add=mesh=>{mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;object.add(mesh);return mesh}
  for(const name of head.solids)add(new T.Mesh(solid(points(name+'P'),part(name+'I'),part(name+'S')),material))

  function hanging(rings,sides){
    const position=[],index=[],seen=[]
    const cone=(top,length,radius)=>{
      const base=position.length/3,a0=random()*7,lean=(random()-.5)*.10,lean2=(random()-.5)*.10,knots=[random()*9,random()*9,3+random()*4]
      const oval=.75+random()*.2
      for(let r=0;r<=rings;r++){
        const t=r/rings,y=length*(t*1.18-.18),p=Math.max(0,t*1.18-.18)
        // Wide at the root, thin and even below, with swellings where the water once stopped.
        let w=radius*(.30+.70*Math.pow(1-p,1.7)+(p<=0?.45*(1-t/.153):0))*(1+.10*Math.sin(p*knots[2]*6+knots[0])+.06*Math.sin(p*31+knots[1]))
        w*=Math.sqrt(Math.max(0,1-Math.pow(p,7)))
        for(let s=0;s<sides;s++){
          const a=a0+s/sides*2*Math.PI,f=1+.10*Math.sin(3*a+knots[0]+p*3)+.07*Math.sin(5*a+knots[1]-p*4)
          position.push(top.x+lean*length*p*p+Math.cos(a)*w*f,top.y-y,top.z+lean2*length*p*p+Math.sin(a)*w*f*oval)
          seen.push(255)
        }
      }
      for(let r=0;r<rings;r++)for(let s=0;s<sides;s++){
        const a=base+r*sides+s,b=base+r*sides+(s+1)%sides,c=a+sides,d=b+sides
        index.push(a,b,c,b,d,c)
      }
    }
    for(const [u,root,tip,width] of icicles){
      const top=behind(u,root+2),k=-top.z/1848
      cone(top,(tip-root)*k,width/2*k)
    }
    return solid(new Float32Array(position),new Uint32Array(index),new Uint8Array(seen))
  }
  // Loose stones, a few broken shapes in many sizes.
  function pebble(detail){
    const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,v=new T.Vector3()
    const cuts=Array.from({length:9},()=>[new T.Vector3(random()-.5,random()-.5,random()-.5).normalize(),.55+.4*random()])
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i)
      for(const [n,d] of cuts){const over=v.dot(n)-d;if(over>0)v.addScaledVector(n,-over*.9)}
      v.multiplyScalar(1+.05*Math.sin(v.x*9+v.y*7)*Math.sin(v.z*8+1))
      p.setXYZ(i,v.x,v.y*.72,v.z)
    }
    g.deleteAttribute('uv');g.deleteAttribute('normal')
    const map=new Map(),index=[],points=[]
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join()
      if(!map.has(key)){map.set(key,points.length/3);points.push(p.getX(i),p.getY(i),p.getZ(i))}
      index.push(map.get(key))
    }
    return solid(new Float32Array(points),new Uint32Array(index),new Uint8Array(points.length/3).fill(122))
  }
  const shapes=[0,1,2].map(()=>pebble(1)),spots=[[],[],[]]
  const m=new T.Matrix4(),turn=new T.Quaternion(),euler=new T.Euler(),size=new T.Vector3(),at=new T.Vector3()
  const shown=part('gridS'),cols=head.cols
  for(let tries=0,n=0;tries<9000&&n<620;tries++){
    // More of them near the walls and the boulders than on the path.
    const u=random()*2720,v=1035+random()*random()*490,side=Math.abs(u-1450)/1270
    if(random()>.12+.88*side*side&&!(v<1140&&u>1340&&u<1680))continue
    behind(u,v,at)
    if(at.y>.45||shown[Math.round((v+9)/head.step)*cols+Math.round((u+9)/head.step)]<200&&random()<.7)continue
    // Only where the ground is not a wall.
    if(Math.abs(far(Math.round((u+9)/head.step),Math.round((v+3)/head.step))-far(Math.round((u+9)/head.step),Math.round((v+15)/head.step)))>.45)continue
    const r=.007+.030*Math.pow(random(),4)
    if(kept(at.x,at.z,.05+r*1.3))continue
    size.set(r*(.8+.5*random()),r*(.6+.5*random()),r*(.8+.5*random()))
    at.y+=size.y*.12
    turn.setFromEuler(euler.set((random()-.5)*.6,random()*7,(random()-.5)*.6))
    spots[n++%3].push(m.compose(at,turn,size).clone())
  }
  shapes.forEach((g,i)=>{
    const mesh=add(new T.InstancedMesh(g,material,spots[i].length))
    spots[i].forEach((one,k)=>mesh.setMatrixAt(k,one))
  })
  let cones,level=-1
  return {object,refine({mesh}){
    const next=mesh?1:0
    if(next===level)return
    level=next
    if(cones){object.remove(cones);cones.geometry.dispose()}
    const before=seed;seed=99
    cones=add(new T.Mesh(next?hanging(22,10):hanging(12,7),material))
    seed=before
  }}
}
