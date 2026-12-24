import {timber,workshop,furniture} from '../assets/models/joinery.js'

// Draw-leaf table. Frame: x along the near long side to the right, z out of that side;
// origin at the outer corner of the near leg.
const at=[1.408,-4.470],yaw=.262,W=1.0,D=.70,H=.862

export async function table(world){
  const material=await timber(world)
  return furniture(at,yaw,material,fine=>{
    const {board,mesh}=workshop(1234,fine)
    const S=.070,foot=.70
    for(const [x,z] of [[0,-S],[W-S,-S],[0,-D],[W-S,-D]]){
      const cx=x?W:0,cz=z===-D?-D:0
      board({x:[x,x+S],y:[0,H-.048],z:[z,z+S],along:'y',r:.006,worn:1.6,step:.016,dirt:[.9,.7],reach:[.2,.12],tone:.96,
        warp:(a,y,c)=>{const t=Math.min(1,Math.max(0,(H-.135-y)/(H-.135))),k=1-(1-foot)*t;return [cx+(a-cx)*k,y,cz+(c-cz)*k]}})
    }
    // Apron between the legs, set back a little.
    const a=S-.004,y0=H-.132,y1=H-.047
    for(const z of [-.034,-D+.010])board({x:[a,W-a],y:[y0,y1],z:[z,z+.024],r:.004,step:.03,tone:.92,dirt:[.7,.7]})
    for(const x of [.010,W-.034])board({x:[x,x+.024],y:[y0,y1],z:[-D+a,-a],along:'z',r:.004,tone:.92,dirt:[.7,.7]})
    // The two leaves lie under the top and show as a second layer; they meet halfway along the short sides.
    const o=.062,X0=-o,X1=W+o,Z0=-D-o,Z1=o
    const lower=[H-.047,H-.0235],upper=[H-.0205,H]
    for(const [p,q] of [[Z0+.004,(Z0+Z1)/2-.001],[(Z0+Z1)/2+.001,Z1-.004]])
      board({x:[X0+.004,X1-.004],y:lower,z:[p,q],r:.004,worn:1.5,step:.016,tone:1.0,grey:.6})
    // A dark strip deep in the gap between the leaves and the top.
    board({x:[X0+.008,X1-.008],y:[H-.026,H-.018],z:[Z0+.008,Z1-.008],r:.001,worn:0,step:.3,tone:.35,seam:1})
    // Top: long boards between two cross boards at the ends.
    const C=.095,cuts=[Z0,Z0+.20,Z0+.418,Z0+.63,Z1]
    for(const x of [X0,X1-C])board({x:[x,x+C],y:upper,z:[Z0,Z1],along:'z',r:.0045,worn:1.6,step:.014,tone:1.1,grey:1,warp:(p,y,z)=>[p,y+.0008*Math.sin(z*8),z]})
    cuts.slice(1).forEach((c,i)=>{
      const lift=[.0004,-.0006,.0007,-.0002][i]
      board({x:[X0+C+.0006,X1-C-.0006],y:upper,z:[cuts[i]+(i?.0006:0),c-(i<3?.0006:0)],r:i===0||i===3?.0045:.0022,worn:i===3?1.8:1.1,step:.014,tone:1.14,grey:1,dirt:[.35,.35],seam:i===3?0:.6,
        warp:(x,y,z)=>[x,y+lift,z]})
    })
    return [mesh(material)]
  })
}
