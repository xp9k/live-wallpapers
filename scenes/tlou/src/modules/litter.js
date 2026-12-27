import * as T from '../../../../build/libs/three/three.module.min.js'
import {sash,sill} from './layout.js'
import {surface} from './surface.js'
import {blade,form} from '../assets/models/leaf.js'

// What has fallen on the sill: [blade, joint u,v in pixels of the original picture, heading on the board
// (0: along the wall to the right, .25: into the room), length, lean of the face, own features].
// A gust can rock a light leaf ("loose").
const fallen=[
  [6,2356,1822,.54,.1,-.45,{dry:.5,roll:.5,curl:-.35,droop:-.3}],
  [1,2290,1808,.46,.1,-.3,{dry:.62,roll:.6,curl:-.2,droop:-.2}],
  [6,2302,1789,.5,.05,.3,{dry:.9,roll:1.1,curl:-.4,loose:1}],
  [6,2414,1780,.97,.09,.4,{dry:.42,yellow:.4,roll:1.35,curl:-.5,wave:.1,loose:1}],
  [6,2520,1797,.46,.055,.1,{dry:.85,roll:.9,curl:.5,wave:.08}],
  [6,2652,1735,.47,.085,-.4,{dry:.7,roll:1.45,curl:-.6,wave:.07}],
  [1,2772,1734,.47,.095,-.3,{dry:.46,yellow:.6,roll:-.9,curl:.7,wave:.07}],
  [3,2622,1783,.55,.04,.2,{dry:.4,roll:1.6,curl:-.5}],
  [6,2162,1818,.48,.055,.1,{dry:1,roll:.8,curl:.4,wave:.07}],
  [3,2560,1764,.4,.06,.3,{dry:1,roll:1.2,curl:-.3}],
  [6,2034,1856,.55,.06,-.2,{dry:.7,roll:1,curl:-.4}],
  [4,2113,1838,.03,.045,.15,{vari:.55,roll:-.9,curl:.9,droop:.4}],
  [1,3112,1713,.58,.052,-.1,{vari:.4,roll:-.6,curl:.5,yellow:.1}]
]
// Twigs, petioles and bark on the board and threads over its edge, written like the stems of a strand.
export const twigs={
  board:[
    [.8,.35,[2415,1822,2,0],[2452,1811,3,0],[2482,1798,4,0],[2514,1789,5,0]],
    [1.1,1,[2414,1797,2,0],[2450,1784,4,0],[2482,1767,9,0]],
    [1.2,.9,[2786,1717,2,0],[2828,1705,3,0],[2862,1698,2,0]],
    [.8,1,[2911,1721,1,0],[2946,1724,2,0],[2986,1734,1,0]],
    [.8,.8,[2984,1700,2,0],[3010,1708,3,0],[3039,1720,1,0]],
    [.7,1,[3112,1713,4,0],[3127,1720,2,0],[3142,1731,1,0]],
    [1.3,1,[2141,1864,1,0],[2166,1853,2,0],[2204,1850,2,0],[2252,1846,1,0]],
    [.8,1,[2201,1850,2,0],[2215,1858,1,0]],
    [1.5,1,[2060,1822,2,0],[2100,1808,3,0],[2150,1797,5,0],[2210,1784,4,0],[2262,1775,3,0]],
    [1,.8,[2660,1698,3,0],[2740,1692,2,0],[2800,1692,3,0],[2866,1698,2,0]],
    [1.1,.15,[2070,1874,1,0],[2090,1854,5,0],[2113,1838,7,0]]
  ],
  edge:[
    [.8,.5,[2700,1840,.066,0],[2707,1880,.068,.2],[2712,1920,.068,.6],[2718,1958,.069,1]],
    [.7,.9,[2730,1842,.066,0],[2738,1890,.068,.2],[2742,1932,.068,.6],[2746,1957,.069,.8],[2766,1984,.07,1]],
    [1,.05,[2768,1828,.068,0],[2772,1842,.071,.2],[2783,1850,.074,.3],[2794,1842,.073,.4],[2808,1846,.071,.5]],
    [.8,.7,[2276,1690,-.10,0],[2272,1722,-.095,.1],[2264,1758,-.09,.1],[2248,1778,-.09,0]]
  ]
}
const under=new T.Vector3(),slant=Math.tan(sash.angle)
export function litter({random},{hang,board}){
  const some=(a,b)=>a+(b-a)*random()
  const rows=[...fallen]
  // Smaller scraps of leaves between the big ones.
  for(let i=0;i<9;i++){
    const u=some(2090,2640)
    rows.push([6,u,1814-(u-2080)*.13+some(0,24),random(),some(.018,.034),some(-.4,.4),{dry:some(.6,1),roll:some(.3,1.3),curl:some(-.8,.8),wave:.08}])
  }
  const leaves=rows.map(([kind,u,v,heading,length,lean,look])=>{
    const joint=board(u,v),angle=heading*6.283
    const tip=new T.Vector3(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(length).add(joint)
    const leaf=hang(kind,joint,tip,lean,look,under.set(0,9,0).add(joint))
    // It lies on its lowest point, clear of the rail.
    const p=blade(kind,10,2).attributes.position
    let low=9,back=9
    for(let i=0;i<p.count;i++){
      form(leaf,p.getX(i),p.getY(i),under).multiplyScalar(leaf.size).applyQuaternion(leaf.turn)
      low=Math.min(low,under.y);back=Math.min(back,under.z+under.x*slant)
    }
    leaf.joint.y=.0012-low
    leaf.joint.z=Math.max(leaf.joint.z,sash.hinge[2]-(leaf.joint.x-sash.hinge[0])*slant-back+.006)
    return leaf
  })
  return {leaves,object:crumbs(random)}
}
// Soil, crumbled leaves and flakes of paint. Most of it has gathered along the bottom rail.
function crumbs(random){
  const count=420,g=new T.OctahedronGeometry(1,0),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.78+.3*Math.sin(x*7+y*13+z*5)
    p.setXYZ(i,x*k,y*k,z*k)
  }
  g.computeVertexNormals()
  const material=surface({roughness:.95})
  const mesh=new T.InstancedMesh(g,material,count),pose=new T.Object3D(),tint=new T.Color()
  // Grains are finer than the shadow map.
  mesh.receiveShadow=true
  for(let i=0;i<count;i++){
    const x=sash.hinge[0]+.02+random()**.8*1.3,rail=sash.hinge[2]-(x-sash.hinge[0])*slant+.006
    const z=rail+(random()<.75?.075*random()**2:random()*(sill.front-.01-rail)),kind=random(),size=.0007+.0022*random()**3
    if(kind<.55)tint.setRGB(.05,.034,.02).multiplyScalar(.6+random())
    else if(kind<.8)tint.setRGB(.2,.13,.06).multiplyScalar(.5+random())
    else tint.setRGB(.5,.5,.42).multiplyScalar(.7+.4*random())
    // Flakes are flat, soil is round.
    const flat=kind<.55?.8:.16,wide=kind<.55?1:1.9
    pose.position.set(x,size*flat*.8,z)
    pose.rotation.set(random()*.3,random()*6.28,random()*.3)
    pose.scale.set(size*wide,size*flat,size*wide*(.5+.5*random()))
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.setColorAt(i,tint)
  }
  return mesh
}
