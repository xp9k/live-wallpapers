import * as T from '../../../../build/libs/three/three.module.min.js'
import {opening,sash,casing} from './layout.js'
import {solid,surface} from './surface.js'
import {glazing,thickness} from './glass.js'
import {assembly,film,paintwork,reach,noise} from '../assets/models/joinery.js'

const upright={x:[0,1,0],a:[1,0,0],d:[0,0,1]},level={x:[1,0,0],a:[0,1,0],d:[0,0,1]}
const mirrored=outline=>outline.map(([a,...rest])=>[-a,...rest]).reverse()
const shift=(outline,by)=>outline.map(([a,...rest])=>[a+by,...rest])

// The casement in its own axes: s from the hinge, y up, d towards the room, 0 at its front.
// The glass lies in a rebate behind the moulding; the putty holds it from outside.
const G=.025,D=.042,rebate=.008
const moulding=(edge,spread)=>[[edge+spread,-G,.0012],[edge+spread*.86+.0006,-.0165,.004],[edge+.0045,-.0075,.0015],[edge+.0045,-.0056],[edge+.0006,-.0056],[edge,0,.0016]]
const bar=(low,high,below,above)=>[[low-below+rebate,-D],[high+above-rebate,-D],[high+above-rebate,-G],
  ...moulding(high,above),...mirrored(moulding(-low,below)),[low-below+rebate,-G]]
const {width,bottom,top}=sash
const shapes={
  hinged:[[0,-D,.002],[.0945+.017-rebate,-D],[.0945+.017-rebate,-G],...moulding(.0945,.017),[0,0,.003]],
  free:[[width-.1013-.017+rebate,-D],[width,-D,.002],[width,0,.003],...mirrored(moulding(-(width-.1013),.017)),[width-.1013-.017+rebate,-G]],
  mullions:[bar(.4822,.5145,.006,.006),bar(.8685,.9018,.006,.006)],
  foot:[[bottom,-D,.002],[.0905+.0125-rebate,-D],[.0905+.0125-rebate,-G],...moulding(.0905,.0125),[bottom,0,.003]],
  low:bar(.5045,.5245,.011,.009),
  high:bar(.892,.9225,.015,.006),
  head:[[1.31-.0125+rebate,-D],[top,-D,.002],[top,0,.003],...mirrored(moulding(-1.31,.0125)),[1.31-.0125+rebate,-G]]
}
function casement(){
  const {hinged,free,mullions,foot,low,high,head}=shapes,parts=[]
  const left=(a,d)=>reach(hinged,1,d)-.0004,right=(a,d)=>reach(free,-1,d)+.0004
  parts.push({...upright,outline:hinged,from:bottom,to:top,pitch:.045,wear:.08},
    {...upright,outline:free,from:bottom,to:top,curls:12,wear:.015,edge:.3,tone:[1,.12],scars:[
      [.44,1.292,-.004,.085,.013,0.55],[.36,1.312,0,.07,.010,0.39],[.10,1.300,0,.09,.012,0.55],[.05,1.325,0,.05,.022,0.39],
      [.70,1.293,-.01,.05,.008,0.33],[1.05,1.285,-.015,.09,.008,0.22],[.56,1.306,0,.03,.006,0.33]]},
    {...level,outline:foot,from:left,to:right,curls:5,wear:.012,edge:.25,tone:[1,.1],scars:[[.42,.03,0,.05,.02,.28],[1.27,.014,0,.03,.009,.33]]},
    {...level,outline:head,from:left,to:right,pitch:.045},
    {...level,outline:low,from:left,to:right,curls:9,wear:.025,edge:.42,tone:[.75,.3]},
    {...level,outline:high,from:left,to:right,curls:9,wear:.02,edge:.36,tone:[.75,.3],scars:[[.62,.905,0,.02,.006,0.28]]})
  for(const outline of mullions)for(const [below,above] of rows)
    parts.push({...upright,outline,from:(a,d)=>reach(below,1,d)-.0004,to:(a,d)=>reach(above,-1,d)+.0004,curls:4,wear:.025,edge:.4,tone:[.75,.2]})
  for(const part of parts)part.unseen=-G-.0005
  // Near parts come first: what they cover is not shaded.
  return parts.concat(putty())
}

// The visible glass of the nine panes [left,right,bottom,top], column by column from below.
const columns=[[shapes.hinged,shapes.mullions[0]],shapes.mullions,[shapes.mullions[1],shapes.free]]
const rows=[[shapes.foot,shapes.low],[shapes.low,shapes.high],[shapes.high,shapes.head]]
const openings=columns.flatMap(([l,r])=>rows.map(([b,t])=>[reach(l,1,.001-G),reach(r,-1,.001-G),reach(b,1,.001-G),reach(t,-1,.001-G)]))
// Hard old putty along every edge of every pane, outside. It has crumbled in places.
function putty(){
  const fillet=[[-rebate,-D+.001],[.0035,-G-thickness-.0002,.0016],[-rebate,-G-thickness-.0002]],turned=mirrored(fillet)
  const old={pitch:.02,wear:.03,edge:.1,chips:2.6,tone:[.7,.75],joint:0,caps:[false,false],shade:false}
  return openings.flatMap(([l,r,b,t])=>[
    {...upright,...old,outline:shift(fillet,l),from:a=>b+a-l,to:a=>t-(a-l)},{...upright,...old,outline:shift(turned,r),from:a=>b+r-a,to:a=>t-(r-a)},
    {...level,...old,outline:shift(fillet,b),from:a=>l+a-b,to:a=>r-(a-b)},{...level,...old,outline:shift(turned,t),from:a=>l+t-a,to:a=>r-(t-a)}])
}

// A forged strap for a handle, screwed to the free stile, and two butt hinges outside.
function sweep(path,sides,size){
  const position=[],uv=[],index=[],n=path.length
  let run=0
  path.forEach(([y,d],i)=>{
    const [py,pd]=path[Math.max(0,i-1)],[ny,nd]=path[Math.min(n-1,i+1)],l=Math.hypot(ny-py,nd-pd)
    const ty=(ny-py)/l,td=(nd-pd)/l,[half,thick]=size(i/(n-1))
    if(i)run+=Math.hypot(y-py,d-pd)
    for(let k=0;k<=sides;k++){
      const a=k/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
      // A rounded rectangle: hammered flat, with soft edges.
      const u=half*Math.sign(c)*Math.abs(c)**.6,v=thick*Math.sign(s)*Math.abs(s)**.75+.0004*noise(run*160,k%sides)
      position.push(u,y-td*v,d+ty*v)
      uv.push(run*2,k/sides*.05)
      if(i&&k<sides){const p=(i-1)*(sides+1)+k,q=p+sides+1;index.push(p,p+1,q,q,p+1,q+1)}
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// All iron is one mesh: many little parts would cost more to submit than to draw.
function ironmongery(){
  const parts=[]
  const put=(geometry,x,y,z,turn=0)=>parts.push(geometry.clone().rotateY(turn).translate(x,y,z))
  // The bow is a flattened arch between two leaf-shaped palms.
  const {smoothstep}=T.MathUtils,low=.824,high=1.003,path=[[high+.012,.0022],[high+.006,.0022]]
  for(let i=0;i<=40;i++){
    const angle=i/40*Math.PI,s=Math.sin(angle)
    path.push([(high+low)/2+(high-low)/2*Math.sign(Math.cos(angle))*Math.abs(Math.cos(angle))**.9,.0026+.0535*s**.78])
  }
  path.push([low-.006,.0022],[low-.012,.0022])
  put(sweep(path,14,t=>{
    const k=Math.min(t,1-t)*2,palm=1-smoothstep(k,.1,.28)
    return [.0085+.0035*palm*smoothstep(k,-.02,.07)+.0025*smoothstep(k,.4,1),.0058-.0036*palm+.0014*smoothstep(k,.4,1)]
  }),1.352,0,0)
  const head=new T.SphereGeometry(.0036,12,6,0,Math.PI*2,0,Math.PI/2)
  head.rotateX(Math.PI/2);head.scale(1,1,.5)
  for(const y of [high+.006,low-.006])put(head,1.352,y,.004)
  const knuckle=new T.CylinderGeometry(.0062,.0062,.0148,14),plate=new T.BoxGeometry(.002,.078,.032),tip=new T.SphereGeometry(.0058,12,8)
  for(const y of [.21,1.19]){
    for(let k=0;k<5;k++)put(knuckle,-.0062,y+(k-2)*.0156,-D-.0045)
    for(const side of [-1,1])put(tip,-.0062,y+side*.041,-D-.0045)
    put(plate,-.0008,y,-D+.013)
    put(plate,-.0095,y,-D+.0125,-sash.angle)
  }
  const whole=new T.BufferGeometry(),index=[]
  let base=0
  for(const {index:own,attributes} of parts){for(const i of own.array)index.push(base+i);base+=attributes.position.count}
  for(const [name,size] of [['position',3],['normal',3],['uv',2]])
    whole.setAttribute(name,new T.Float32BufferAttribute(parts.flatMap(g=>[...g.attributes[name].array]),size))
  return whole.setIndex(index)
}

// Lining boards and stops of the reveal, from the outside in. a is the distance from the
// opening into the wall, so that the same outlines serve both jambs and the head.
const inset=.008,back=-.332
const lining=[
  {outline:[[0,back],[.035,back],[.035,-.316],[0,-.316,.003]],tone:[.5,.25],wear:.04,edge:.4},
  {outline:[[.0045,-.318],[.03,-.318],[.03,-.262],[.0045,-.262]],wear:.8,tone:[.3,.6],dirt:.15},
  {outline:[[-.024,-.2683,.0035],[.02,-.2683],[.02,-.231],[-.012,-.231,.0025],[-.012,-.2462],[-.0135,-.2482],[-.024,-.2482,.0035]],
    wear:.01,edge:.12,tone:[1,.55],scars:[[.42,3.378,-.240,.13,.006,0.44],[.62,3.378,-.245,.05,.005,0.39],[.14,3.378,-.236,.10,.007,0.5]]},
  {outline:[[0,-.262],[.022,-.262],[.022,-.001],[0,-.001,.002]],wear:0,edge:.3,tone:[.45,1],bow:.0012,scars:[
    [.42,3.39,-.172,.06,.0075,1.3],[.355,3.39,-.187,.045,.0085,1.3],[.235,3.39,-.165,.035,.011,1.3],
    [.19,3.39,-.177,.016,.016,1.1],[.10,3.39,-.197,.075,.007,1.2],[.02,3.39,-.18,.02,.012,.6],[.80,3.39,-.18,.07,.007,1.2]]},
  {outline:[[-.012,-.094,.002],[.002,-.094],[.002,-.074],[-.012,-.074,.004]],wear:.08,tone:[.5,.7]}
]
// Architrave on the wall.
const {width:band,depth:thick}=casing
const architrave=[[-.004,-.002],[band,-.002],[band,thick+.006,.003],[band-.016,thick+.006,.003],[band-.018,thick],[.014,thick,.002],[.012,thick-.004],[-.004,thick-.004,.004]]
function frame(){
  const r=opening.right-inset,l=opening.left+inset,h=opening.top-inset
  const old={wear:.1,tone:[.45,.6],pitch:.045}
  const parts=[{...upright,...old,outline:shift(architrave,r),from:0,to:(a,d)=>h+a-r},
    {...upright,...old,outline:shift(mirrored(architrave),l),from:0,to:(a,d)=>h+l-a},
    {...level,...old,outline:shift(architrave,h),from:(a,d)=>l-(a-h),to:(a,d)=>r+a-h}]
  for(const piece of [...lining].reverse()){
    const over=(a,d)=>h+a-r
    parts.push({...upright,...piece,outline:shift(piece.outline,r),from:-.003,to:over,buried:1,pitch:.022},
      {...upright,...piece,outline:shift(mirrored(piece.outline),l),from:-.003,to:(a,d)=>h+l-a,buried:-1,pitch:.045,scars:[]},
      {...level,...piece,outline:shift(piece.outline,h),from:(a,d)=>l-(a-h),to:(a,d)=>r+a-h,buried:1,pitch:.045,scars:[]})
  }
  return parts
}

export async function window_(world){
  const object=new T.Group(),leaf=new T.Group()
  leaf.position.set(...sash.hinge)
  leaf.rotation.y=sash.angle
  object.add(leaf)
  const paint=await paintwork(world),maps=await film(world)
  const refineSash=assembly(casement(),paint,leaf,maps.image),refineFrame=assembly(frame(),paint,object,maps.image)
  const iron=surface({roughness:.5,metalness:.35},{
    uniforms:{film:{value:maps}},
    head:'varying vec2 st;',position:'st=uv;',fragmentHead:'uniform sampler2D film;',
    color:`vec4 mark=texture2D(film,st*vec2(1.,3.)+.2);
      float rust=smoothstep(.5,.85,mark.b+.45*mark.a-.1);
      diffuseColor.rgb=mix(vec3(.075,.068,.062),vec3(.17,.075,.032),rust);`,
    rough:'roughnessFactor=mix(.42,.9,rust);'
  })
  solid(ironmongery(),iron,leaf)
  leaf.add(await glazing(openings,-G-.0001))
  return {object,refine(detail){refineSash(detail);refineFrame(detail)}}
}
