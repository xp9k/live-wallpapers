import * as T from '../../../../build/libs/three/three.module.min.js'
import {material} from './shared.js'
import {random} from './noise.js'
import vertex from '../shaders/motes.vert'
import fragment from '../shaders/motes.frag'
import bubbleVertex from '../shaders/motes.bubble.vert'
import bubbleFragment from '../shaders/motes.bubble.frag'
import sparkVertex from '../shaders/motes.spark.vert'
import sparkFragment from '../shaders/motes.spark.frag'

// What floats in the water: plankton and flakes, now and then a string of bubbles from the reef, and at
// night the blue sparks of plankton that the moving water touches.
const counts={low:900,medium:1500,high:2400,ultra:3600}
const vents={none:0,few:3,many:12},string=26
const sparks={none:0,some:320,many:900}
// The water carries the flakes along, metres per second. They come back on the other side of their box:
// near ones live in a small box, which fits into the large one a whole number of times.
const drift=[.043,-.0035,.017],box=[9.6,5.4,9.6]
export function motes(world){
  const {settings,spots}=world,rand=random(4711),object=new T.Group(),card=[-1,-1,0, 1,-1,0, -1,1,0, 1,1,0]
  const blending={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}
  // attributes: numbers for every instance by name.
  function swarm(attributes,shader,order){
    const geometry=new T.InstancedBufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(card,3))
    geometry.setIndex([0,1,2,2,1,3])
    for(const [name,size,values] of attributes)geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),size))
    const mesh=new T.Mesh(geometry,material({...blending,...shader}))
    mesh.frustumCulled=false
    mesh.renderOrder=order
    object.add(mesh)
    return mesh
  }
  const list=(n,make)=>Array.from({length:n},(_,i)=>make(i)).reduce((all,one)=>{all.push(...one);return all},[])
  const flakes=swarm([['seed',4,list(counts.ultra*2,()=>[rand(),rand(),rand(),rand()])]],
    {vertex,fragment,uniforms:{carried:{value:new T.Vector3()},lines:{value:900}}},10)
  // Strings rise from hollows between the corals, not from the sand.
  // The first ones stand near the lens at the edge of the path, by turns on both sides: there they climb
  // before open water.
  const places=spots.filter(({hero,s,x})=>!hero&&s>2&&s<4.9&&Math.abs(x)<.75*s)
  const near=o=>Math.abs(o.s-2.7)+2.5*Math.abs(Math.abs(o.x)/o.s-.42)
  const sides=[1,-1].map(side=>places.filter(({x})=>x*side>0).sort((a,b)=>near(a)-near(b)))
  const starts=Array.from({length:vents.many},(_,i)=>{
    const side=sides[i%2].length?sides[i%2]:places
    return side.length?side[(i>>1)*3%side.length]:{x:(rand()-.5)*3,y:.1,z:-3-3*rand(),h:0}
  })
  const bubbles=swarm([
    ['vent',4,list(vents.many*string,i=>{const {x,y,z,h}=starts[Math.floor(i/string)];return [x,y+h*.5,z,Math.floor(i/string)*.382%1]})],
    // Delay in the string, size, speed, turn. A string begins with its largest bubbles.
    ['seed',4,list(vents.many*string,i=>{const k=i%string,big=rand();return [.13*k+.2*k*rand()*rand(),k<4?.6+.4*big:.75*big**1.4,rand(),rand()]})]
  ],{vertex:bubbleVertex,fragment:bubbleFragment,uniforms:{rounds:{value:16},lines:flakes.material.uniforms.lines}},11)
  const lights=swarm([['seed',4,list(sparks.many,()=>[rand(),rand(),rand(),rand()])]],
    {vertex:sparkVertex,fragment:sparkFragment,uniforms:{lines:flakes.material.uniforms.lines}},12)
  let level='high'
  return {object,
    refine({name}){level=name},
    resize(width,height){flakes.material.uniforms.lines.value=height},
    draw(){
      const night=lights.material.uniforms.phase.value.w,way=world.time*(.25+.75*settings.current/100)*(settings.current?1:0)
      flakes.material.uniforms.carried.value.fromArray(drift.map((v,k)=>v*way%box[k]))
      flakes.geometry.instanceCount=Math.round(counts[level]*settings.plankton/100)
      flakes.visible=settings.plankton>0
      bubbles.geometry.instanceCount=vents[settings.bubbles]*string
      bubbles.visible=settings.bubbles!=='none'
      // Whole rounds in the period of the clock, see current.js.
      bubbles.material.uniforms.rounds.value=settings.bubbles==='many'?22:16
      lights.geometry.instanceCount=sparks[settings.glow]
      lights.visible=settings.glow!=='none'&&night>.05
    },
    dispose(){for(const mesh of object.children){mesh.geometry.dispose();mesh.material.dispose()}}
  }
}
