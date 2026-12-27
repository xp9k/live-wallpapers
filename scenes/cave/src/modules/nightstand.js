import * as T from '../../../../build/libs/three/three.module.min.js'
import {timber,workshop,furniture,touched} from '../assets/models/joinery.js'

// Frame: x along the front to the bed, y up, z out of the front; origin at the near front foot.
const at=[-2.586,-4.428],yaw=1.251,W=.425,D=.474,H=.729

export async function nightstand(world){
  const material=await timber(world)
  return furniture(at,yaw,material,fine=>{
    const {board,turned,mesh}=workshop(97,fine)
    const S=.046,B=.098
    // Four legs run through as corner stiles and taper on the inside below the bottom rail.
    for(const [x,z,ix,iz] of [[0,-S,1,-1],[W-S,-S,-1,-1],[0,-D,1,1],[W-S,-D,-1,1]]){
      const cx=ix>0?x:x+S,cz=iz>0?z:z+S
      board({x:[x,x+S],y:[0,H-.022],z:[z,z+S],along:'y',r:.0045,worn:1.4,step:.02,tone:.98,dirt:[.9,.4],reach:[.16,.06],
        warp:(a,y,c)=>{const k=1-.34*Math.min(1,Math.max(0,(B+.01-y)/B));return [cx+(a-cx)*k,y,cz+(c-cz)*k]}})
    }
    // Top of three boards with a rounded overhang.
    const o=.024,z0=-D-.012,z1=o,part=(z1-z0)/3
    for(let i=0;i<3;i++)board({x:[-o,W+o],y:[H-.024,H],z:[z0+i*part+.0004,z0+(i+1)*part-.0004],r:i===1?.0012:.005,worn:i===1?.7:1.3,step:.018,tone:1.06,grey:.7})
    // Front rails.
    const x0=S-.003,x1=W-S+.003
    board({x:[x0,x1],y:[.690,.707],z:[-.030,-.004],r:.002,dirt:[.6,.6]})
    board({x:[x0,x1],y:[.526,.552],z:[-.030,-.003],r:.003,dirt:[.6,.6]})
    board({x:[x0,x1],y:[.097,.139],z:[-.030,-.003],r:.004,worn:1.2,dirt:[.6,.6]})
    // Drawer with its own gap all round, a little proud of the front.
    board({x:[S+.0035,W-S-.0035],y:[.5555,.6865],z:[-.026,.006],r:.0055,worn:1.2,step:.018,tone:1.08})
    // Door: stiles, rails, a sunk panel of three boards.
    const d0=S+.003,d1=W-S-.003,b=.1425,t=.5225,f=.056
    board({x:[d0,d0+f],y:[b,t],z:[-.026,.003],along:'y',r:.0035,step:.02,tone:1.04})
    board({x:[d1-f+.012,d1],y:[b,t],z:[-.026,.003],along:'y',r:.0035,step:.02})
    board({x:[d0+f+.0006,d1-f+.0114],y:[t-.064,t],z:[-.026,.002],r:.0035,dirt:[.35,.35],tone:1.06})
    board({x:[d0+f+.0006,d1-f+.0114],y:[b,b+.062],z:[-.026,.002],r:.0035,dirt:[.35,.35],tone:1.04})
    const p0=d0+f-.006,p1=d1-f+.018,w=(p1-p0)/3
    for(let i=0;i<3;i++)board({x:[p0+i*w+.0003,p0+(i+1)*w-.0003],y:[b+.055,t-.057],z:[-.026,-.012],along:'y',r:.0015,worn:.5,tone:1.02,dirt:[.7,.8],seam:.6})
    // Sides and back: rails and sunk planks between the legs.
    for(const [a,c,e] of [[.004,.026,1],[W-.026,W-.004,-1]]){
      const z2=-D+S-.003,z3=-S+.003
      board({x:[a,c],y:[.652,.707],z:[z2,z3],along:'z',r:.003,dirt:[.6,.6]})
      board({x:[a,c],y:[.097,.150],z:[z2,z3],along:'z',r:.003,dirt:[.6,.6]})
      const q=(z3-z2)/3
      for(let i=0;i<3;i++)board({x:e>0?[a+.010,c]:[a,c-.010],y:[.14,.66],z:[z2+i*q+.0004,z2+(i+1)*q-.0004],along:'y',r:.002,worn:.5,tone:.88,dirt:[.8,.8],seam:.8})
    }
    board({x:[S-.003,W-S+.003],y:[.10,.70],z:[-D+.008,-D+.022],along:'y',worn:.4,tone:.8})
    board({x:[.02,W-.02],y:[.112,.124],z:[-D+.02,-.02],worn:.3,tone:.7})
    // Turned knobs with a neck.
    const knob=[[0,.0075],[.004,.0068],[.010,.0062],[.014,.0095],[.0165,.0155],[.022,.0178],[.027,.017],[.031,.0128],[.0335,.007],[.0342,.0001]]
    // The wood round both knobs is black from hands.
    const c=Math.cos(yaw),s=Math.sin(yaw)
    ;[[W/2+.018,.621],[d1-.016,.345]].forEach(([x,y],i)=>touched.value[i].set(at[0]+c*x,y,at[1]-s*x,.0155))
    turned({at:[W/2+.018,.621,.0055],profile:knob,tone:1.05,rub:.55})
    turned({at:[d1-.016,.345,.0025],profile:knob.map(([a,r])=>[a,r*.92]),tone:1.05,rub:.55})
    return [mesh(material)]
  })
}
