import * as T from '../../../../build/libs/three/three.module.min.js'
import {material} from './shared.js'
import {shoreline} from './layout.js'
import placing from '../shaders/shells.place.glsl'
import vertex from '../shaders/shells.vert'
import fragment from '../shaders/shells.frag'
import touch from '../shaders/shells.touch.vert'
import sandVertex from '../shaders/sand.vert'
import sandFragment from '../shaders/sand.frag'

const {sin,cos,PI,exp,hypot,abs,min,max}=Math
let seed=4177
const dice=(low=0,high=1)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return low+(high-low)*seed/4294967296}
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// Everything that the sea and the palm have left on the sand, as one mesh.
const all={position:[],normal:[],tint:[],anchor:[],drape:[],index:[]},spots=[]
// A surface over u and v, 0..1: at(u,v) gives a point in metres, paint(u,v) its colour.
function lay([x,s],[columns,rows],at,paint,{turn=0,tilt=0,sink=0,drape=0}={}){
  const points=[],index=[],first=all.position.length/3,spin=new T.Matrix4().makeRotationY(turn).multiply(new T.Matrix4().makeRotationX(tilt)),p=new T.Vector3()
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    p.fromArray(at(i/columns,j/rows)).applyMatrix4(spin)
    points.push(p.x,p.y-sink,p.z)
    all.tint.push(...paint(i/columns,j/rows))
    all.anchor.push(x,-s)
    all.drape.push(drape)
    if(i<columns&&j<rows){const k=j*(columns+1)+i,l=k+columns+1;index.push(k,k+1,l,l,k+1,l+1)}
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shape.setIndex(index)
  shape.computeVertexNormals()
  all.position.push(...points)
  all.normal.push(...shape.attributes.normal.array)
  all.index.push(...index.map(i=>i+first))
}
// Half a cockle, hollow side down: ribs run from the hinge to the wavy edge.
function cockle(where,size,turn,sink,[inner,outer]){
  const ribs=21
  lay(where,[63,11],(u,v)=>{
    // Rays from the hinge, which stands close to the edge, to a nearly round outline.
    const a=(u-.5)*PI*1.04,ahead=max(0,cos(a)),r=v*size*(.09+.91*ahead**.6)*(1+.012*cos(u*ribs*2*PI))
    const rib=.012*size*abs(sin(u*ribs*PI))*min(1,v*3),dome=(1-v**2.4)**.6*(.5+.5*min(1,v*3)*ahead**.4)
    return [sin(a)*r*1.06,size*.36*dome+rib,size*.5-cos(a)*r]
  },(u,v)=>{
    const ring=.5+.5*sin(v*23+sin(u*9)),shade=.72+.28*abs(sin(u*ribs*PI))
    return blend(inner,outer,min(1,v*.7+.35*ring*v)).map(c=>c*shade)
  },{turn,sink,tilt:.12})
  spots.push([...where,size*.75,size*.7])
}
// A snail's house on its side: a tube that grows with every turn of the coil. It ends in the sand.
function snail(where,size,turn,sink,[pale,band]){
  const turns=4.78,grow=1.62
  lay(where,[76,10],(u,v)=>{
    const a=u*turns*2*PI,k=grow**((u-1)*turns),r=.2*size*k,tube=.21*size*k,b=v*2*PI
    const out=r+tube*cos(b),along=size*(.78*(1-k**.9)-.36)+tube*sin(b)*1.55
    return [cos(a)*out,sin(a)*out,along]
  },(u,v)=>{
    const spot=sin(u*turns*37+sin(v*12)*1.5)*sin(v*19+u*31)>.35?1:0
    return blend(pale,band,.25+.5*(.5+.5*sin(v*2*PI*2))*(.4+.6*spot)).map(c=>c*(.85+.15*sin(u*turns*90)))
  },{turn,sink:sink-.27*size})
  spots.push([...where,size*.6,size*.6])
}
// A splinter of a shell: a small bent plate with a broken outline.
function splinter(where,size,tint){
  const cut=Array.from({length:7},()=>dice(.55,1)),bend=dice(.3,1.2),long=dice(.6,1)
  lay(where,[7,2],(u,v)=>{
    const a=u*2*PI,r=v*size*.5*cut[Math.round(u*7)%7]
    return [cos(a)*r,size*.12+bend*size*.25*(1-v*v),sin(a)*r*long]
  },(u,v)=>tint.map(c=>c*(1-.12*v)),{turn:dice(0,6.3),tilt:dice(-.5,.5)})
}
// A stiff or limp thing along a path: round and tapering, or a flat ribbon.
function strand(where,length,thick,{bend,flat=0,drape=0,tint,end=.35,lift=0,knots=0,turn=dice(0,6.3)}){
  const n=Math.max(6,Math.round(length/.02)),path=[],way=[0,0]
  let a=turn,curl=dice(-bend,bend)
  for(let i=0;i<=n;i++){
    path.push([way[0],way[1],a])
    curl=curl*.86+dice(-bend,bend)*.5
    a+=curl*length/n*10
    way[0]+=cos(a)*length/n;way[1]+=sin(a)*length/n
  }
  const [mx,mz]=path[n>>1],roll=dice(0,6),hump=dice(.4,1)
  lay(where,[flat?2:6,n],(u,v)=>{
    const [x,z,to]=path[Math.round(v*n)],size=thick*(1-(1-end)*v)*(1+knots*max(0,sin(v*31+roll))**6)
    const b=flat?u*PI:u*2*PI,side=cos(b)*size*.5,up=(flat?.18:1)*sin(b)*size*.5
    const twist=flat*.9*sin(v*9+roll),y=up*cos(twist)+side*sin(twist)
    return [x-mx-sin(to)*side*cos(twist),max(y+size*.35+lift*hump*sin(v*PI)*(1+.6*sin(v*7+roll)),0),z-mz+cos(to)*side*cos(twist)]
  },(u,v)=>tint.map(c=>c*(.8+.25*sin(v*17+roll)*sin(u*5+roll))),{drape})
}
function gather(){
  const cream=[[.62,.50,.38],[.70,.62,.52]],rust=[[.50,.27,.16],[.66,.50,.38]]
  cockle([-1.85,7.2],.058,.7,.006,rust)
  cockle([1.7,6.62],.046,-2.2,.012,cream)
  cockle([3.45,8.35],.036,2.6,.004,cream)
  snail([.62,7.62],.074,.9,.012,[[.66,.55,.42],[.30,.16,.09]])
  snail([-4.3,8.05],.045,2.4,.006,[[.62,.52,.42],[.36,.24,.17]])
  // Driftwood, grey from salt and sun.
  strand([2.55,7.0],.36,.013,{bend:.35,tint:[.23,.18,.135],knots:.5,lift:.012,turn:.4})
  strand([2.63,6.98],.1,.007,{bend:.3,tint:[.23,.18,.135],lift:.02,turn:1.2})
  strand([-3.2,8.5],.24,.01,{bend:.5,tint:[.27,.22,.17],knots:.6,lift:.006,turn:2.9})
  strand([-.5,6.45],.13,.008,{bend:.5,tint:[.20,.15,.11],knots:.4,lift:.004,turn:5.4})
  // Leaflets that the palm has shed.
  for(const [x,s,long,turn] of [[4.35,7.55,.44,2.6],[4.95,8.2,.36,.5],[3.75,8.0,.3,3.9],[5.2,7.1,.4,1.7]])
    strand([x,s],long,.022,{bend:.12,flat:1,tint:blend([.36,.27,.15],[.27,.18,.10],dice()),end:.12,lift:.014,turn})
  // Dry sea grass on the line of the highest waves, in a few loose tangles, and single blades between them.
  const line=x=>shoreline(x)-2.95+.16*sin(x*1.7)+.08*sin(x*4.1+1)
  for(const [x,count,wide] of [[-5.3,9,.1],[-3.7,16,.13],[-1.05,7,.09],[.55,13,.12],[2.2,6,.08],[4.0,15,.12]]){
    for(let i=0;i<count;i++){
      const at=x+dice(-1,1)*dice()*wide*2.4
      strand([at,line(at)+dice(-1,1)*dice()*wide],dice(.05,.19),dice(.0028,.0055),{bend:1.5,flat:1,drape:1,tint:blend([.085,.06,.035],[.20,.145,.085],dice()**1.5),lift:dice(0,.014)})
    }
    spots.push([x,line(x),wide*1.7,wide*.8])
  }
  for(let i=0;i<16;i++){
    const x=dice(-6.6,6)
    strand([x,line(x)+dice(-.25,.12)],dice(.03,.12),dice(.0028,.005),{bend:1.3,flat:1,drape:1,tint:blend([.09,.065,.04],[.21,.155,.09],dice())})
  }
  for(let i=0;i<64;i++){
    const x=dice(-6.8,6.4),near=i<44?line(x)+dice(-1,1)*dice()*.45:dice(6,8.2)
    splinter([x,near],.005+.011*dice()**2.5,blend([.74,.68,.60],[.60,.42,.31],dice()**2))
  }
}

// shared: uniforms of the sand that the things and their shadows need as well.
export function shells(shared){
  if(!all.position.length)gather()
  const shape=new T.BufferGeometry()
  for(const [name,size] of [['position',3],['normal',3],['tint',3],['anchor',2],['drape',1]])shape.setAttribute(name,new T.Float32BufferAttribute(all[name],size))
  shape.setIndex(all.index)
  const patches=new T.InstancedBufferGeometry(),disc=new T.CircleGeometry(1,20)
  patches.setIndex(disc.index)
  patches.setAttribute('position',disc.attributes.position)
  patches.setAttribute('spot',new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x,s,a,b])=>[x,-s,a,b])),4))
  const things=new T.Mesh(shape,material({vertex:placing+vertex,fragment,uniforms:shared,side:T.DoubleSide}))
  // The shadow is the sand itself without the lamp, laid closely over it.
  const near={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8}
  const shadow=new T.Mesh(shape,material({vertex:placing+sandVertex,fragment:sandFragment,uniforms:shared,side:T.DoubleSide,defines:{SHADOW_OF_THINGS:1},...near}))
  const contact=new T.Mesh(patches,material({vertex:touch,uniforms:shared,blending:T.MultiplyBlending,premultipliedAlpha:true,transparent:true,depthWrite:false,side:T.DoubleSide,...near,polygonOffsetUnits:-16,
    fragment:'varying vec2 at;void main(){float d=max(0.,1.-length(at));gl_FragColor=vec4(vec3(1.-.42*d*d*(3.-2.*d)),1.);}'}))
  const group=new T.Group()
  things.renderOrder=2.3
  shadow.renderOrder=2.1
  contact.renderOrder=2.2
  for(const mesh of [things,shadow,contact]){mesh.frustumCulled=false;group.add(mesh)}
  return group
}
