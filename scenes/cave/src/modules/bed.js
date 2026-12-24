import {timber,workshop,furniture,ease} from '../assets/models/joinery.js'

// Frame of the bed: x from the outer face of the foot to the head, y up, z from the near side
// to the far side. Measured from the corners of the posts in the reference picture.
const at=[-.446,-4.585],yaw=2.945,W=1.606,L=2.395,P=.085

export async function bed(world){
  const material=await timber(world)
  return furniture(at,yaw,material,fine=>{
    const {board,mesh}=workshop(4711,fine)
    const lean=(k,s)=>(x,y,z)=>[x+k*y,y,z+s*y]
    // Posts, each hewn a little differently.
    for(const [x,z,h,s] of [[0,0,.772,.003],[0,W-P,.765,-.004],[L-P,0,1.256,.002],[L-P,W-P,1.262,-.003]])
      board({x:[x,x+P],y:[0,h],z:[z,z+P],along:'y',r:.007,worn:1.3,step:.022,tone:.92,dirt:[.9,0],reach:[.2,.05],warp:lean(s*.5,s)})
    // Foot board: rails, centre stile and lying planks, seen from outside.
    const a=P-.004,b=W-P+.004,m=W/2
    board({x:[.014,.062],y:[.622,.722],z:[a,b],along:'z',r:.006,worn:1.5,step:.022,tone:1.08,dirt:[.6,.6],warp:(x,y,z)=>[x,y-.006*Math.sin(z*2.1),z]})
    board({x:[.014,.060],y:[.222,.328],z:[a,b],along:'z',r:.005,worn:1.2,step:.026,dirt:[.6,.6]})
    board({x:[.020,.054],y:[.324,.626],z:[m-.037,m+.037],along:'y',r:.003,worn:.8,dirt:[.7,.7]})
    for(const [z0,z1] of [[a,m-.034],[m+.034,b]])
      for(const [y0,y1] of [[.318,.443],[.447,.632]])
        board({x:[.030,.050],y:[y0,y1],z:[z0,z1],along:'z',r:.004,worn:.8,tone:.9,dirt:[.8,.8],seam:.95})
    // Side rails and what carries the mattress.
    for(const z of [.018,W-.056])
      board({x:[P-.004,L-P+.004],y:[.222,.425],z:[z,z+.038],r:.005,worn:1.2,step:.03,tone:.95,dirt:[.6,.6],warp:(x,y,q)=>[x,y-.005*Math.sin(x*1.3),q]})
    for(const z of [.056,W-.084])board({x:[P,L-P],y:[.25,.29],z:[z,z+.028],worn:.5,tone:.8,step:.2})
    for(let i=0;i<13;i++){const x=.12+i*(L-.32)/12;board({x:[x,x+.085],y:[.290,.310],z:[.058,W-.058],along:'z',r:.003,step:.16,tone:.85})}
    // Head board: the arched top board, centre stile, four planks on each side, lower rail.
    const h0=L-.064,h1=L-.018
    const arch=z=>{const t=Math.abs(z-m)/(m-P);return .104*(1-ease(.17,.80,t)*.93-.07*t)-.004*Math.cos(z*7)}
    board({x:[h0,h1],y:[1.070,1.180],z:[a,b],along:'z',r:.007,worn:1.2,step:.016,tone:1.06,dirt:[.5,.5],
      warp:(x,y,z)=>[x,y+(y-1.07)/.11*arch(z),z]})
    board({x:[h0+.006,h1-.006],y:[.30,1.074],z:[m-.043,m+.043],along:'y',r:.003,worn:.8,dirt:[.4,.6]})
    board({x:[h0,h1],y:[.222,.33],z:[a,b],along:'z',dirt:[.5,.5]})
    for(const [z0,z1] of [[a,m-.04],[m+.04,b]])
      for(const [y0,y1] of [[.325,.631],[.635,.802],[.806,.952],[.956,1.078]])
        board({x:[h0+.018,h1-.006],y:[y0,y1],z:[z0,z1],along:'z',r:.004,worn:.8,tone:.94,dirt:[.8,.8],seam:.95})
    return [mesh(material)]
  })
}
