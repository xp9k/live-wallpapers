import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial} from './shared.js'
import {simple} from './detail.js'
import {heading} from './current.js'
import {view} from './layout.js'
import {unpack} from './models.js'
import {sink,tubes,stamps,polyp,bloom,fringe} from './soft-shape.js'
import {grains} from './soft-grain.js'
import bytes from '../assets/models/soft.bin'
import lighting from '../shaders/soft.light.glsl'
import vertex from '../shaders/soft.vert'
import fragment from '../shaders/soft.frag'

// Soft corals, anemones, sponges and feather stars. build/models/soft.cjs has grown them; here their skeletons
// get bodies as fine as the distance asks for, and every colony of a kind and fineness is drawn at once.
const round=(...steps)=>r=>{for(const [least,n] of steps)if(r>least)return n;return steps[steps.length-1][1]}
const arms=[0,1,2,3].map(polyp),long=bloom()
// How every kind is put together, by fineness 0 (right before the eye) .. 4 (far). m: the unpacked models, o: where
// to, k: number of the specimen.
const forms={
  fan:[
    (m,o,k)=>tubes(o,m('fan',k?1+k%2:0),{sides:round([.03,12],[.012,8],[0,6]),knots:.12,dense:9}),
    (m,o,k)=>tubes(o,m('fan',k?1+k%2:0),{sides:round([.03,8],[.01,5],[0,3]),knots:.12,dense:9,skip:2}),
    (m,o,k)=>tubes(o,m('fan',1+k%2),{sides:round([.03,6],[.012,4],[0,3]),knots:.1,skip:3,dense:9}),
    (m,o)=>tubes(o,m('fan',3),{sides:round([.03,4],[0,3]),dense:9}),
    (m,o)=>tubes(o,m('fan',3),{sides:()=>3,skip:3,least:.013,short:3,dense:9})],
  tree:[
    (m,o,k)=>{tubes(o,m('tree',k),{sides:round([.06,16],[.03,10],[.009,7],[0,4]),dense:3.5});stamps(o,m('polyps',k),arms[3],{scale:.03})},
    (m,o,k)=>{tubes(o,m('tree',k),{sides:round([.06,10],[.03,7],[.009,5],[0,3]),dense:3.5});stamps(o,m('polyps',k),arms[1],{scale:.033})},
    (m,o,k)=>{tubes(o,m('tree',k),{sides:round([.06,6],[.009,4],[0,3]),dense:3.5,skip:2,short:2});stamps(o,m('polyps',k),arms[0],{scale:.036,every:2,tip:.3})},
    (m,o,k)=>{tubes(o,m('tree',k),{sides:round([.06,5],[0,3]),dense:3.5,skip:4,short:4});stamps(o,m('polyps',k),arms[0],{scale:.07,every:10,tip:.4})},
    (m,o,k)=>{tubes(o,m('tree',k),{sides:()=>3,dense:3.5,skip:6,short:7});stamps(o,m('polyps',k),arms[0],{scale:.16,every:70,tip:.5})}],
  whip:[
    (m,o,k)=>tubes(o,m('whip',k),{sides:()=>8,knots:.07,dense:30,end:.75}),
    (m,o,k)=>tubes(o,m('whip',k),{sides:()=>6,knots:.07,dense:30,end:.75}),
    (m,o,k)=>tubes(o,m('whip',k),{sides:()=>4,skip:2,dense:30,end:.8}),
    (m,o,k)=>tubes(o,m('whip',k),{sides:()=>3,skip:3,dense:30,end:.8}),
    (m,o,k)=>tubes(o,m('whip',k),{sides:()=>3,skip:6,least:.016,dense:30,end:.9})],
  anemone:[
    (m,o,k)=>{tubes(o,m('anemone',k),{sides:()=>8,end:.8,thin:1,dense:12});body(o,m('disc',k),4,1)},
    (m,o,k)=>{tubes(o,m('anemone',k),{sides:()=>5,end:.8,thin:1,dense:12,pick:[0,2,4,6,8,9]});body(o,m('disc',k),4,1)},
    (m,o,k)=>{tubes(o,m('anemone',k),{sides:()=>4,end:.8,thin:1,dense:12,pick:[0,3,6,9]});body(o,m('disc',k),4,1,4,1)},
    (m,o,k)=>{tubes(o,m('anemone',k),{sides:()=>3,end:.9,thin:1,dense:12,every:2,least:.028,pick:[0,4,8]});body(o,m('disc',k),4,1,4,1)},
    (m,o,k)=>{tubes(o,m('anemone',k),{sides:()=>3,end:.9,thin:1,dense:12,every:5,least:.045,pick:[0,9]});body(o,m('disc',k),4,1,4,1)}],
  leather:[
    (m,o,k)=>{body(o,m('leather',k),24,24);stamps(o,m('fur',k),long,{scale:.03})},
    (m,o,k)=>{body(o,m('leather',k),24,24,2);stamps(o,m('fur',k),long,{scale:.033,every:3})},
    (m,o,k)=>{body(o,m('leather',k),24,24,2);stamps(o,m('fur',k),arms[0],{scale:.05,every:6,tip:.6})},
    (m,o,k)=>body(o,m('leather',k),24,24,4),(m,o,k)=>body(o,m('leather',k),24,24,4)],
  sponge:[[1,1],[2,2],[2,4],[4,8],[4,8]].map(step=>(m,o,k)=>body(o,m('sponge',k),16,7,...step)),
  tubes:[[1,1],[1,2],[2,2],[3,4],[4,8]].map(step=>(m,o,k)=>body(o,m('tubes',k),3,5,...step)),
  feather:[
    (m,o,k)=>{tubes(o,m('feather',k),{sides:()=>6,dense:20});fringe(o,m('feather',k),{per:5,wide:.016})},
    (m,o,k)=>{tubes(o,m('feather',k),{sides:()=>4,dense:20,skip:2});fringe(o,m('feather',k),{per:3,wide:.026})},
    (m,o,k)=>{tubes(o,m('feather',k),{sides:()=>3,skip:3,dense:20});fringe(o,m('feather',k),{per:1,wide:.06})},
    (m,o,k)=>{tubes(o,m('feather',k),{sides:()=>3,skip:5,least:.02,dense:20,every:2});fringe(o,m('feather',k),{per:1,wide:.09,every:2})},
    (m,o,k)=>tubes(o,m('feather',k),{sides:()=>3,skip:8,least:.07,dense:20,every:2})]
}
// Adds a finished mesh with its texture repeated a and b times. It is woven in columns and rows: wide and tall say
// how many of them become one.
function body(out,mesh,a,b,wide=1,tall=wide){
  const {position:p,normal:n,uv,shade,tip,index}=mesh,from=out.position.length/3
  for(let i=0;i<shade.length;i++)out.point(p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],uv[i*2]*a,uv[i*2+1]*b,0,tip[i],.5,0,shade[i])
  if(wide*tall===1){for(const i of index)out.index.push(from+i);return}
  const columns=index[1]-index[0]-1,rows=index.length/6/columns,corner=(j,i,k)=>from+index[(j*columns+i)*6+k]
  for(let j=0;j<rows;j+=tall)for(let i=0;i<columns;i+=wide){
    const p=corner(j,i,0),q=corner(j+tall-1,i,1),r=corner(j,i+wide-1,2),s=corner(j+tall-1,i+wide-1,5)
    out.index.push(p,q,r,r,q,s)
  }
}
// number: order in the shader, count: specimens, thin: share of light that comes through the body and through polyps
// or fingers, points: fineness from which on light is worked out at the points only, tall: height of the grown
// specimen, soft: way of the tips by the height of the colony, lean: how much it follows the slope, tones: the tone
// up to which they count, colour and second colour.
const kinds={
  fan:{number:0,count:2,thin:[.25,.25],points:1,tall:1.8,soft:.075,lean:.1,tones:[[.5,0xb3151c,0xdc5040],[.66,0xc0561c,0xe9a24c],[.88,0x6f3d74,0xc0a4bb],[1,0xc08a1e,0xe6c763]]},
  tree:{number:1,count:3,thin:[.7,.75],points:1,tall:1.72,soft:.085,lean:.35,tones:[[.22,0xe34058,0xf3c9c6],[.45,0xd8326e,0xf2d2dc],[.7,0xe8662e,0xf5dcc6],[.86,0xb42a62,0xe9c6d2],[1,0x8c3aa4,0xdfcbe6]]},
  whip:{number:2,count:2,thin:[.2,.2],points:1,tall:2.6,soft:.2,lean:.2,tones:[[.45,0xb5482a,0xe9c9a4],[.7,0xd1b06a,0xf0e6c8],[1,0xc9bb8c,0xf1ead2]]},
  anemone:{number:3,count:2,thin:[.2,.65],points:1,tall:.8,soft:.55,lean:.8,tones:[[.35,0xa98a5c,0xe9dcb4],[.62,0x8d8f58,0xd3d6a0],[.85,0x70834e,0xcfd9a6],[1,0x7f8f6a,0xe6e2c0]]},
  leather:{number:4,count:3,thin:[.3,.7],points:2,tall:.85,soft:.05,lean:.6,tones:[[.4,0xa58a5c,0xdccf9c],[.75,0x9a8860,0xcfd09a],[1,0xa8866a,0xe4d2ae]]},
  sponge:{number:5,count:2,thin:[.04,.04],points:2,tall:1.62,soft:0,lean:.4,tones:[[.35,0x9c5a48,0xc79a86],[.7,0x8c6654,0xbda18d],[1,0x99686a,0xc9a29c]]},
  tubes:{number:6,count:2,thin:[.25,.25],points:2,tall:2,soft:0,lean:.3,tones:[[.42,0x8a6a98,0xb9a4c0],[.7,0xc79a2a,0xe6cc72],[1,0x8b6f9c,0xb9a6c4]]},
  feather:{number:7,count:2,thin:[.1,.45],points:1,tall:1.2,soft:.16,lean:.75,tones:[[.35,0x6e1418,0xa03028],[.6,0x1c1714,0x4a3f34],[.8,0xc49a22,0xe8d070],[1,0x5a2a14,0xd9c9a8]]}
}
// Least radius of a colony as a share of its distance for every fineness.
const finest={fan:[.3,.14,.045,.022],tree:[.3,.075,.043,.02],whip:[.2,.075,.035,.018],anemone:[.12,.06,.03,.015],leather:[.12,.065,.036,.018],sponge:[.12,.05,.03,.014],tubes:[.12,.04,.024,.014],feather:[.09,.036,.018,.01]}
const care={low:2,medium:1.35,high:1,ultra:.5}

export function softs({renderer,settings,shadow,spotsOf}){
  const models=unpack(bytes),grain=grains(),object=new T.Group(),bodies=new Map(),meshes=new Map()
  const m=(name,k)=>{
    const g=models[name+k]
    if(g.plain)return g.plain
    const {position,normal,...rest}=g.attributes,q=new Float32Array(normal.count*3),plain={position:position.array,normal:q,index:g.index.array,parent:g.index.array}
    for(let i=0;i<q.length;i++)q[i]=normal.array[Math.floor(i/3)*4+i%3]/127
    // Bytes to shares of one. Places on the texture are kept in two bytes each.
    for(const [key,{array}] of Object.entries(rest))plain[key]=key==='uv'?Float32Array.from({length:array.length/2},(_,i)=>(array[i*2]+array[i*2+1]/255)/255):Float32Array.from(array,v=>v/255)
    return g.plain=plain
  }
  function shape(kind,k,fine){
    const name=[kind,k,fine].join()
    if(!bodies.has(name)){
      const out=sink(),g=new T.BufferGeometry()
      forms[kind][fine](m,out,k)
      g.setAttribute('position',new T.Float32BufferAttribute(out.position,3))
      g.setAttribute('normal',new T.BufferAttribute(Int8Array.from(out.normal,v=>v*127),3,true))
      g.setAttribute('uv',new T.Float32BufferAttribute(out.uv,2))
      g.setAttribute('grain',new T.BufferAttribute(Uint8Array.from(out.grain,v=>v*255),4,true))
      g.setAttribute('hollow',new T.BufferAttribute(Uint8Array.from(out.shade,v=>v*255),1,true))
      g.setIndex(out.index)
      bodies.set(name,g)
    }
    return bodies.get(name)
  }
  // looks: lit at every pixel or at the points only.
  const looks={},casts={}
  for(const [kind,{number,thin}] of Object.entries(kinds)){
    const defines={KIND:number,THIN:`vec2(${thin.map(v=>v.toFixed(2))})`}
    looks[kind]=[{},{POINTS:1}].map(more=>material({vertex:lighting+vertex,fragment:lighting+fragment,defines:{...defines,...more},uniforms:{grainMap:{value:grain}},side:['tree','leather','feather'].includes(kind)?T.DoubleSide:T.FrontSide}))
    casts[kind]=castMaterial({vertex:lighting+vertex,defines})
  }
  // Where every colony stands and what it looks like.
  const colonies=[],pose=new T.Object3D(),up=new T.Vector3(),tilt=new T.Quaternion(),spin=new T.Quaternion(),y=new T.Vector3(0,1,0),colour=new T.Color(),hsl={}
  for(const spot of spotsOf(...Object.keys(kinds))){
    const {kind,seed,tone,normal,r,h,s,hero}=spot,{count,tall,soft,lean,tones}=kinds[kind],chance=seed%997/997
    up.set(normal[0]*lean,1,normal[2]*lean).normalize()
    // Things on a steep wall lean out of it further.
    if(normal[1]<.6)up.set(normal[0]*(lean+.35),1,normal[2]*(lean+.35)).normalize()
    let turn=spot.turn
    if(kind==='fan'){
      // Across the current; the large ones show their face to the eye.
      const eye=Math.atan2(view.eye[0]-spot.x,view.eye[2]-spot.z),flow=Math.atan2(heading[0],heading[1])
      turn=hero?eye+(spot.x>0?.3:-.25):mixAngle(flow,eye,.45)+(chance-.5)*.9
    }
    tilt.setFromUnitVectors(y,up)
    pose.quaternion.copy(tilt).multiply(spin.setFromAxisAngle(y,turn))
    pose.position.set(spot.x,spot.y-(kind==='anemone'?.0:.02)-.02*h,spot.z)
    const tallness=h/tall/r
    pose.scale.set(r,r*Math.max(.62,Math.min(1.5,tallness)),r)
    pose.updateMatrix()
    const [,main,second]=tones.find(([to])=>tone<=to)??tones[tones.length-1],shift=(chance*7%1-.5),paint=hex=>{
      colour.setHex(hex).getHSL(hsl)
      return colour.setHSL((hsl.h+.022*shift+1)%1,hsl.s*(1-.12*Math.abs(shift)),hsl.l*(1+.22*(chance*13%1-.5))).toArray()
    }
    colonies.push({kind,s,size:r/s,specimen:kind==='fan'?(hero&&r/s>.15?0:1+seed%2):seed%count,...reach(spot),matrix:pose.matrix.toArray(),flesh:paint(main),second:paint(second),own:[soft*h,chance,h,hero?1:0]})
  }
  function mesh(kind,k,fine,shades){
    const name=[kind,k,fine,shades].join()
    if(meshes.has(name))return meshes.get(name)
    const most=colonies.filter(one=>one.kind===kind).length,geometry=new T.InstancedBufferGeometry(),from=shape(kind,k,fine)
    geometry.setIndex(from.index)
    for(const [key,value] of Object.entries(from.attributes))geometry.setAttribute(key,value)
    for(const [key,size] of [['own',4],['second',3],['flesh',3]])geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(most*size),size))
    const one=new T.InstancedMesh(geometry,shades?casts[kind]:looks[kind][fine>=kinds[kind].points?1:0],most)
    one.frustumCulled=false
    one.userData.name=kind+' '+fine
    if(shades){
      shadow.cast(one,casts[kind])
      // Only the lamp sees it.
      one.layers.set(1)
    }
    object.add(one)
    meshes.set(name,one)
    return one
  }
  function fill(one,list){
    list.forEach(({matrix,own,second,flesh},i)=>{
      one.instanceMatrix.array.set(matrix,i*16)
      for(const [key,value] of [['own',own],['second',second],['flesh',flesh]])one.geometry.attributes[key].array.set(value,i*value.length)
    })
    for(const key of ['own','second','flesh'])one.geometry.attributes[key].needsUpdate=true
    one.instanceMatrix.needsUpdate=true
    one.count=list.length
    one.visible=true
  }
  return {object,
    refine({name}){
      for(const one of meshes.values()){one.visible=false;one.count=0}
      const rough=care[name]*(simple(settings,'corals')?2.2:1),groups=new Map()
      const put=(kind,k,fine,shades,colony)=>{
        const key=[kind,k,fine,shades].join()
        if(!groups.has(key))groups.set(key,[kind,k,fine,shades,[]])
        groups.get(key)[4].push(colony)
      }
      for(const colony of colonies){
        const {kind,size,s,specimen}=colony,fine=finest[kind].findIndex(least=>size>least*rough),own=fine<0?4:fine
        if(colony.seen)put(kind,specimen,own,false,colony)
        // Shadows are soft anyway: coarser bodies will do.
        if(colony.casts)put(kind,specimen,Math.min(4,own+(own?2:1)),true,colony)
      }
      for(const [kind,k,fine,shades,list] of groups.values())fill(mesh(kind,k,fine,shades),list)
    },
    dispose(){
      for(const one of meshes.values()){one.geometry.dispose();one.dispose()}
      for(const g of [...bodies.values(),...Object.values(models)])g.dispose()
      for(const one of [...Object.values(looks).flat(),...Object.values(casts)])one.dispose()
      grain.dispose()
    }}
}
// Can the eye see it, with room for the drift of the eye? Does its shadow fall into the picture? The map ends 18 m away.
function reach({x,y,r,h,s}){
  const side=Math.abs(x)-1.3*r-.2-view.width*.53*s,low=(y+h*1.2-view.eye[1]+.1)/s+(1.04-view.horizon)*view.height,high=(y-.1*h-view.eye[1]-.1)/s-(view.horizon+.04)*view.height
  return {seen:side<0&&low>0&&high<0,casts:s<18&&side<1.4&&high<.35}
}
function mixAngle(a,b,t){
  // A plane has two faces: the nearer one counts.
  let d=(b-a)%Math.PI
  if(d>Math.PI/2)d-=Math.PI
  if(d<-Math.PI/2)d+=Math.PI
  return a+d*t
}
