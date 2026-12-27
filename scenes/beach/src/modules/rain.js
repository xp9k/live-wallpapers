import * as T from '../../../../build/libs/three/three.module.min.js'
import {heading} from './wind.js'
import {lightning} from './weather.js'
import fallVertex from '../shaders/rain.fall.vert'
import fallFragment from '../shaders/rain.fall.frag'
import splashVertex from '../shaders/rain.splash.vert'
import splashFragment from '../shaders/rain.splash.frag'
import boltVertex from '../shaders/rain.bolt.vert'
import boltFragment from '../shaders/rain.bolt.frag'

// Falling rain, the splashes where it lands, and lightning over the sea: small shapes that cover few
// pixels, the same for both versions of the scene. Single drops are seen up to forty metres away, behind
// them rain is a grey veil, see rainPass in weather.glsl. Drops fill boxes before the eye; they leave a
// box on one side and come in on the other. Small drops fall slower than large ones and the wind drives
// them more aslant. fall: metres a second, half: smallest and largest half of the width in metres,
// share: of the drops, behind: farther than the palm.
const boxes=[
  {size:[9,6.4,4.6],at:[0,3.1,-3],fall:8.6,half:[.0008,.0016],seen:.22,share:2},
  {size:[21,10,10.5],at:[.4,4.4,-8.2],fall:8.4,half:[.0007,.0014],seen:.36,share:3},
  {size:[21,10,10.5],at:[.4,4.4,-8.2],fall:5.8,half:[.0005,.0009],seen:.40,share:3},
  {size:[62,22,29],at:[1,8.4,-26],fall:7.8,half:[.0013,.0024],seen:1,share:7,behind:true},
  {size:[62,22,29],at:[1,8.4,-26],fall:5.6,half:[.0009,.0016],seen:1,share:5,behind:true}
]
const levels={eco:{drops:7000,splashes:350},high:{drops:18000,splashes:900},ultra:{drops:27000,splashes:1400}}
// Metres a second of air at the strength 1 of the wind, as far down as drops follow it.
const carry=4.2
// Pieces of one flash at most.
const pieces=2400

// ground: GLSL of float rainGround(vec2 q), the height of sand or water. look: GLSL of vec4 rainLook(vec3
// light, float cover), what the version writes into its picture. uniforms: those of both.
export function rain({ground,look,uniforms,defines={}}){
  const own={rainWay:{value:boxes.map(()=>new T.Vector3())},rainSpeed:{value:boxes.map(()=>new T.Vector3())},rainScreen:{value:new T.Vector2()},
    rainGust:{value:new T.Vector2()},rainClock:{value:0},rainShare:{value:0},rainLight:{value:new T.Vector3()},boltPower:{value:new T.Vector4()}}
  const make=(vertex,fragment,rest)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...uniforms,...own},defines,
    vertexShader:'precision highp float;\nprecision highp sampler2D;\nuniform mat4 projectionMatrix,viewMatrix;\nuniform vec3 cameraPosition;\n'+vertex,
    fragmentShader:look+fragment,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,...rest})
  const list=(name,value)=>`${name}[SHELLS]=vec3[](${boxes.map(box=>`vec3(${value(box).map(x=>x.toFixed(5)).join(',')})`).join(',')})`
  const places=`#define SHELLS ${boxes.length}\nconst vec3 ${list('rainSize',box=>box.size)},${list('rainAt',box=>box.at)},${list('rainKind',box=>[...box.half,box.seen])};\n`
  const looks={fall:make(places+fallVertex,fallFragment),splash:make(ground+splashVertex,splashFragment),bolt:make(boltVertex,boltFragment)}
  let seed=9173
  const dice=()=>(seed=seed*16807%2147483647)/2147483647
  function cards(count,numbers){
    const one=new T.InstancedBufferGeometry()
    one.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3))
    one.setIndex([0,1,2,0,2,3])
    for(const [name,width,fill] of numbers){
      const data=new Float32Array(count*width)
      if(fill)for(let i=0;i<count;i++)data.set(fill(i),i*width)
      one.setAttribute(name,new T.InstancedBufferAttribute(data,width))
    }
    one.instanceCount=0
    return one
  }
  const most=levels.ultra,all=boxes.reduce((sum,{share})=>sum+share,0)
  // Drops of a group of boxes. A row of them is spread over the boxes by their shares: any number of them from the
  // front is an even rain.
  function drops(behind){
    const row=boxes.flatMap((box,k)=>!!box.behind===behind?Array(box.share).fill(k):[]),part=row.length/all
    const shape=cards(Math.ceil(most.drops*part),[['drop',4,()=>[dice(),dice(),dice(),dice()]],['shell',1,i=>[row[i*7%row.length]]]])
    return {shape,part}
  }
  const near=drops(false),far=drops(true)
  const shapes={
    bolt:cards(pieces,[['ends',4],['kind',3]]),far:far.shape,
    splash:cards(most.splashes,[['spot',4,()=>[dice(),dice(),dice(),dice()]]]),near:near.shape}
  const scene=new T.Scene(),back=new T.Scene(),meshes={}
  for(const [i,name] of Object.keys(shapes).entries()){
    const mesh=meshes[name]=new T.Mesh(shapes[name],looks[name==='far'||name==='near'?'fall':name])
    mesh.frustumCulled=false
    mesh.renderOrder=name==='bolt'?11:19+i
    mesh.visible=false
    ;(name==='near'?scene:back).add(mesh)
  }
  const {bolt,splash}=meshes
  // The way of a flash: a straight line is broken in the middle, its halves again, down to pieces of a few
  // metres. Real channels have the same crookedness at every size.
  let shown
  function strike({number,side,far:away}){
    if(shown===number)return
    shown=number
    seed=(number*7919%2147483646)+1
    for(let i=0;i<5;i++)dice()
    const {ends,kind}=bolt.geometry.attributes
    let count=0
    const put=(a,b,from,to,type)=>{
      if(count===pieces)return
      ends.setXYZW(count,...a,...b)
      kind.setXYZ(count++,from,to,type)
    }
    function crooked(a,b,times){
      let way=[a,b]
      for(let n=0;n<times;n++){
        const next=[way[0]]
        for(let i=1;i<way.length;i++){
          const [x,y]=way[i-1],[u,v]=way[i],off=(dice()+dice()-1)*(n<2?.16:n<4?.26:.36)
          next.push([(x+u)/2+(v-y)*off,(y+v)/2-(u-x)*off*.6],[u,v])
        }
        way=next
      }
      return way
    }
    // An arm leaves its channel downwards, loses its strength on the way and forks again.
    function arm([x,y],lean,long,power,depth){
      const end=[x+Math.sin(lean)*long,y-Math.cos(lean)*long],way=crooked([x,y],end,depth?4:6),last=way.length-1
      const fade=i=>power*(1-i/last)**.8
      for(let i=1;i<=last;i++)put(way[i-1],way[i],fade(i-1),fade(i),1)
      if(depth>2)return
      for(let k=depth?dice()*2:1+dice()*3.5;k>=1;k--){
        const i=Math.floor(last*(.12+.7*dice()))
        arm(way[i],lean*.75+(dice()<.5?-1:1)*(.2+.45*dice()),long*(.18+.3*dice()),fade(i)*(.35+.35*dice()),depth+1)
      }
    }
    const top=1000,foot=[side*away+(dice()-.5)*460,0],main=crooked([side*away,top],foot,8),last=main.length-1
    for(let i=1;i<=last;i++)put(main[i-1],main[i],1,1,0)
    let turn=dice()<.5?-1:1
    for(let k=4+Math.floor(dice()*5);k>0;k--){
      const i=Math.floor(last*(.18+.62*dice())),height=main[i][1]
      arm(main[i],turn*(.3+.6*dice()),height*(.2+.5*dice()*dice()),.14+.42*dice()*dice(),0)
      if(dice()<.75)turn=-turn
    }
    // The glow follows the channel without its small bends. Its rows touch and never overlap.
    const rows=24,smooth=Array.from({length:rows+1},(_,k)=>{
      const middle=k/rows*last,part=main.slice(Math.max(0,Math.floor(middle-14)),Math.ceil(middle+15))
      return [part.reduce((sum,[x])=>sum+x,0)/part.length,top*(1-k/rows)]
    })
    for(let k=1;k<=rows;k++)put(smooth[k-1],smooth[k],1,1,2)
    ends.needsUpdate=kind.needsUpdate=true
    bolt.geometry.instanceCount=count
  }
  let level=levels.ultra,clock=0
  const way=boxes.map(()=>[0,0,0]),passed=[0,0]
  const turn=v=>v-Math.floor(v)
  // The wind that drives the rain swells and drops. blown: its way so far at the strength 1.
  const swell=t=>1+.20*Math.sin(t*.83)+.12*Math.sin(t*2.1+1)
  const blown=t=>t-.20/.83*Math.cos(t*.83)-.12/2.1*Math.cos(t*2.1+1)
  function blow(wind,from,to){
    // Seen from the beach a part of the way towards the eye is enough: more would tear the streaks apart like rays.
    const aside=1.3*wind*carry*heading[0],toward=.45*wind*carry*heading[1],air=blown(to)-blown(from),now=swell(to)
    boxes.forEach(({size,fall},k)=>{
      way[k]=[aside*air,-fall*(to-from),toward*air].map((v,i)=>turn(way[k][i]+v/size[i]))
      own.rainWay.value[k].set(...way[k])
      own.rainSpeed.value[k].set(aside*now,-fall,toward*now)
    })
    // The pattern of the gusts returns after 70 m.
    passed[0]=(passed[0]+aside*air)%70
    passed[1]=(passed[1]+toward*air)%70
    own.rainGust.value.set(...passed)
    clock=to
  }
  // scene: what falls before everything, back: what a palm may stand before.
  return {scene,back,looks:Object.values(looks),
    refine(name){level=levels[name]},
    resize(width,height){own.rainScreen.value.set(width/2,height/2)},
    step(now,dt){blow(now.wind,clock,clock+dt)},
    seek(now,time){for(const one of way)one.fill(0);passed.fill(0);blow(now.wind,0,time)},
    // light: what the grey sky sends, a vector. Tells whether there is anything to draw.
    draw(now,time,light){
      const {rain}=now,flash=now.storm>0?lightning(time):null
      own.rainClock.value=time%3600
      own.rainShare.value=rain
      own.rainLight.value.copy(light)
      // Weak rain has fewer drops, not paler ones.
      const amount=Math.min(1,rain*(.45+.55*rain))
      for(const [name,{part}] of [['near',near],['far',far]])shapes[name].instanceCount=Math.round(level.drops*part*amount)
      shapes.splash.instanceCount=Math.round(level.splashes*rain)
      meshes.near.visible=meshes.far.visible=shapes.near.instanceCount>0
      splash.visible=shapes.splash.instanceCount>0
      bolt.visible=!!flash&&flash.bolt&&flash.channel>.01
      if(bolt.visible)strike(flash)
      if(bolt.visible)own.boltPower.value.set(flash.channel*now.storm,flash.arms*now.storm,flash.power*now.storm,flash.far)
      return meshes.near.visible||splash.visible||bolt.visible
    },
    dispose(){for(const one of [...Object.values(looks),...Object.values(shapes)])one.dispose()}}
}
