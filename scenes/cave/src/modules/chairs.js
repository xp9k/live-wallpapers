import * as T from '../../../../build/libs/three/three.module.min.js'
import {timber,workshop,ease,lerp} from '../assets/models/joinery.js'

// Every chair from its marks in the reference picture. Frame: origin on the floor below the back
// edge of the seat, z to the front, x to the left of a sitter. wide: feet behind and in front,
// deep: front feet, lean: top of the back, kick: back feet, seat: height, top: height of the posts.
const all=[
  {at:[.914,-4.825],yaw:1.809,wide:[.39,.411],deep:.41,lean:.091,kick:.049,top:1.0,seat:.502},
  {at:[2.003,-4.207],yaw:3.376,wide:[.409,.445],deep:.388,lean:.074,kick:.044,top:1.003,seat:.497},
  {at:[1.745,-5.806],yaw:.156,wide:[.412,.44],deep:.37,lean:.071,kick:.022,top:.986,seat:.478},
  {at:[2.789,-5.311],yaw:-1.411,wide:[.424,.436],deep:.404,lean:.091,kick:.042,top:.979,seat:.470}]

function chair({board},{wide,deep,lean,kick,top,seat},n){
  const [b,f]=wide.map(w=>w/2),P=.040,Q=.034
  // The back post is sawn from a wide plank: straight at the seat, curved back above and below.
  const bow=y=>y<seat?-kick*Math.pow(1-y/seat,1.7):-lean*Math.pow((y-seat)/(top-seat),1.35)
  for(const s of [-1,1])
    board({x:s<0?[-b-Q/2,-b+Q/2]:[b-Q/2,b+Q/2],y:[0,top-.004*(s>0)],z:[-P/2,P/2],along:'y',r:.0055,worn:1.5,step:.016,dirt:[.9,0],reach:[.17,.05],
      warp:(x,y,z)=>{
        // Thickest at the seat, slimmer to the top and the floor.
        const t=y<seat?1-y/seat:(y-seat)/(top-seat),k=1.12-.30*t*t
        return [s*b+(x-s*b)*(1.05-.12*t),y,z*k+bow(y)]
      }})
  for(const s of [-1,1])
    board({x:s<0?[-f-.018,-f+.020]:[f-.020,f+.018],y:[0,seat-.021],z:[deep-.020,deep+.018],along:'y',r:.005,worn:1.4,step:.02,dirt:[.9,.7],reach:[.17,.07],
      warp:(x,y,z)=>{const k=1+.16*Math.min(1,y/seat);return [s*f+(x-s*f)*k,y,deep+(z-deep)*k]}})
  // Two slats, hollow for the back; the upper one swells in the middle.
  const inner=b-Q/2+.005
  for(const [y0,y1,rise] of [[top-.137,top-.040,.020],[top-.352,top-.272,.004]]){
    const mid=(y0+y1)/2
    board({x:[-inner,inner],y:[y0,y1],z:[-.0085,.0085],r:.004,worn:1.2,step:.016,dirt:[.7,.7],tone:1.02,
      warp:(x,y,z)=>{
        const t=Math.abs(x)/inner,u=(y-y0)/(y1-y0)
        const up=rise*(1-ease(.52,.80,t))*u-.004*(1-t*t)*(1-u)
        return [x,y+up,z+bow(y)-.016*(1-t*t)]
      }})
  }
  // Seat of four planks, a little hollowed, cut out round the posts.
  const front=deep+.036,back=-P/2-.004,plan=(x,z)=>x*lerp(b+.014,f+.032,(z-back)/(front-back))
  for(let i=0;i<4;i++){
    const p=-1+i*.5
    board({x:[p+.0008*(i>0),p+.5-.0008*(i<3)],y:[seat-.021,seat],z:[back,front],along:'z',r:.004,worn:1.4,step:.018,tone:1.1,grey:.7,
      warp:(x,y,z)=>{
        // The width is given as a share of the seat, which is wider in front.
        let X=lerp(plan(p,z),plan(p+.5,z),(x-p)/.5)
        // Notches round the back posts.
        if(z<P/2-.004)X=Math.sign(X)*Math.min(Math.abs(X),b-Q/2-.001)
        const dip=.004*(1-Math.pow(Math.min(1,Math.abs(X)/(f+.03)),2))*ease(-.02,.12,z)*ease(front,front-.10,z)
        return [X,y-dip*(y>seat-.01)-.0006*(i%2),z]
      }})
  }
  // Aprons.
  const y0=seat-.074,y1=seat-.0205
  board({x:[-f+.012,f-.012],y:[y0,y1],z:[deep-.008,deep+.011],r:.003,dirt:[.6,.6],tone:.94})
  board({x:[-b+.012,b-.012],y:[y0,y1],z:[-.013,.006],r:.003,dirt:[.6,.6],tone:.94})
  for(const s of [-1,1])
    board({x:[-.0095,.0095],y:[y0,y1],z:[.012,deep-.012],along:'z',r:.003,dirt:[.6,.6],tone:.94,
      warp:(x,y,z)=>[x+s*lerp(b,f,z/deep),y,z]})
  // Stretchers in the form of an H.
  const h=seat*.375
  for(const s of [-1,1])
    board({x:[-.009,.009],y:[h-.014,h+.014],z:[bow(h)+.010,deep-.012],along:'z',r:.004,worn:1.5,step:.02,dirt:[.5,.5],
      warp:(x,y,z)=>[x+s*lerp(b,f,z/deep),y,z]})
  const m=deep*.5,w=lerp(b,f,.5)-.006
  board({x:[-w,w],y:[h-.012,h+.012],z:[m-.009,m+.009],r:.004,worn:1.3,step:.03,dirt:[.6,.6]})
}

export async function chairs(world){
  const material=await timber(world),object=new T.Group()
  let shown=-1
  return {object,refine({mesh}){
    if(mesh===shown)return
    shown=mesh
    for(const old of object.children.slice()){old.geometry.dispose();object.remove(old)}
    all.forEach((one,i)=>{
      // The two behind the table are farther away.
      const shop=workshop(501+i*77,i>1?Math.min(mesh,1):mesh)
      chair(shop,one,i)
      const m=shop.mesh(material)
      m.position.set(one.at[0],0,one.at[1])
      m.rotation.y=one.yaw
      object.add(m)
    })
  }}
}
