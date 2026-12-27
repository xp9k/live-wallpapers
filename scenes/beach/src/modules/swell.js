import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import {breeze,heading} from './wind.js'
import {train} from './waves.js'
import {bed,area} from './layout.js'
import waves from '../shaders/swell.waves.frag'
import turn from '../shaders/swell.turn.frag'
import join from '../shaders/swell.join.frag'
import glsl from '../shaders/swell.glsl'

// The sea in front of the surf. Wind waves are a sum of thousands of real waves, made anew for
// every moment by a Fourier transform on the video card, in three squares of different size:
// long, middle and short waves. The squares lie at different angles, so that their repetition
// never lines up. The long swell of waves.js runs under them.
// loud: factor that keeps the small numbers of the transform within short floats.
const squares=[{side:173,angle:.37,loud:30},{side:29.3,angle:-.93,loud:200},{side:5.07,angle:1.97,loud:2000}]
const edges=[.03,1.2,8,170] // waves of each square, radians per metre
const count=squares.length

// Two pairs of independent normal numbers for every wave and for the wave that runs against it.
function dice(size){
  let seed=77123
  const next=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,(seed+.5)/4294967296)
  const own=new Float32Array(size*size*count*2)
  for(let i=0;i<own.length;i+=2){
    const r=Math.sqrt(-2*Math.log(next())),a=2*Math.PI*next()
    own[i]=r*Math.cos(a);own[i+1]=r*Math.sin(a)
  }
  const all=new Float32Array(size*size*count*4),row=size*count
  for(let c=0;c<count;c++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*row+c*size+x,j=(size-y)%size*row+c*size+(size-x)%size
    all.set([own[i*2],own[i*2+1],own[j*2],own[j*2+1]],i*4)
  }
  const map=new T.DataTexture(all,row,size,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  return map
}
// Course of every swell from the edge of the surf out to sea: turns of its phase, its height and
// its wave number across the shore. It is longer and faster over deep water.
const near=area.far-16,ratio=80,places=256
function course(){
  const g=9.81,data=new Float32Array(places*train.length*4)
  const depth=s=>Math.max(.4,-bed(-14,-s))
  train.forEach(({rate,kx},n)=>{
    const number=d=>{
      let k=rate*rate/g
      for(let i=0;i<40;i++)k=.5*(k+rate*rate/(g*Math.tanh(k*d)))
      return k
    }
    const flux=d=>{const k=number(d),kd=k*d;return rate/k*.5*(1+2*kd/Math.sinh(Math.min(60,2*kd)))}
    const across=s=>Math.sqrt(Math.max(1e-6,number(depth(s))**2-kx*kx))
    const own=flux(depth(area.far))
    let phase=0,at=near
    const walk=to=>{const steps=Math.max(4,Math.ceil((to-at)/2)),d=(to-at)/steps;for(let i=0;i<steps;i++)phase+=across(at+(i+.5)*d)*d;at=to}
    walk(area.far)
    const zero=phase
    phase=0;at=near
    for(let i=0;i<places;i++){
      const s=near*ratio**(i/(places-1))
      walk(s)
      data.set([phase-zero,Math.min(1.25,Math.sqrt(own/flux(depth(s)))),across(s),0],(n*places+i)*4)
    }
  })
  const map=new T.DataTexture(data,places,train.length,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  return map
}

const shared={swellMove:{value:null},swellSlope:{value:null},swellFold:{value:null},swellCourse:{value:null},
  swellTurn:{value:squares.flatMap(({side,angle})=>[Math.cos(angle),-Math.sin(angle),Math.sin(angle),Math.cos(angle)].map(v=>v/side))},
  swellSize:{value:256}}
export const swellField={uniforms:shared,glsl:`
#define SWELL_NEAR ${near.toFixed(1)}
#define SWELL_STEP ${((places-1)/Math.log(ratio)).toFixed(4)}
#define SWELL_PLACES ${places}
#define SWELL_SIDES vec3(${squares.map(one=>one.side.toFixed(2)).join(',')})
`+glsl}

export function swell(renderer){
  let size=0,random=null,work=[],result=null
  const flat=new T.OrthographicCamera(),screen=new T.Mesh(new T.PlaneGeometry(2,2))
  screen.frustumCulled=false
  const nearest={minFilter:T.NearestFilter,magFilter:T.NearestFilter,type:T.HalfFloatType,depthBuffer:false}
  const make=(fragmentShader,uniforms,defines={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,
    vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader,uniforms,defines})
  const spectrum=make(waves,{random:{value:null},size:{value:0},time:{value:0},wind:{value:0},heading:{value:new T.Vector2(...heading)},
    sides:{value:squares.map(one=>one.side)},angles:{value:squares.map(one=>one.angle)},edges:{value:edges},loud:{value:squares.map(one=>one.loud)}})
  const four=make(turn,{one:{value:null},two:{value:null},size:{value:0},span:{value:1},upright:{value:0}},{RADIX:4})
  const two=make(turn,four.uniforms,{RADIX:2})
  const last=make(join,{one:{value:null},two:{value:null},size:{value:0},square:{value:0},loud:spectrum.uniforms.loud})
  screen.material=last
  shared.swellCourse.value=course()
  function clear(){
    random?.dispose();result?.dispose()
    for(const target of work)target.dispose()
  }
  function refine(next){
    if(next===size)return
    clear()
    size=next
    random=dice(size)
    work=[0,1].map(()=>new T.WebGLRenderTarget(size*count,size,{...nearest,count:2}))
    result=new T.WebGLArrayRenderTarget(size,size,count,{depthBuffer:false,type:T.HalfFloatType})
    // Height and shift, slopes with their squares, squeezing of the surface.
    result.textures=[0,1,2].map(()=>{
      const map=new T.DataArrayTexture(null,size,size,count)
      Object.assign(map,{type:T.HalfFloatType,format:T.RGBAFormat,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
        minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,isRenderTargetTexture:true,renderTarget:result})
      return map
    })
    result.textures[1].anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    ;[shared.swellMove.value,shared.swellSlope.value,shared.swellFold.value]=result.textures
    shared.swellSize.value=size
    spectrum.uniforms.random.value=random
    for(const one of [spectrum,four,last])one.uniforms.size.value=size
  }
  function draw(){
    // Without any wind the swell alone keeps the surface a little alive.
    spectrum.uniforms.wind.value=5*Math.max(breeze.value.x,.17*Math.min(1,breeze.value.z))
    spectrum.uniforms.time.value=breeze.value.y
    pass(renderer,spectrum,work[0])
    let from=0
    for(const upright of [0,1])for(let span=1;span<size;){
      const step=size/span>=4?four:two
      step.uniforms.one.value=work[from].textures[0]
      step.uniforms.two.value=work[from].textures[1]
      step.uniforms.span.value=span
      step.uniforms.upright.value=upright
      step.uniformsNeedUpdate=true
      pass(renderer,step,work[1-from])
      from=1-from
      span*=step===four?4:2
    }
    last.uniforms.one.value=work[from].textures[0]
    last.uniforms.two.value=work[from].textures[1]
    for(let i=0;i<count;i++){
      last.uniforms.square.value=i
      last.uniformsNeedUpdate=true
      // The smaller pictures are made once, after the last square.
      for(const map of result.textures)map.generateMipmaps=i===count-1
      renderer.setRenderTarget(result,i)
      renderer.render(screen,flat)
    }
  }
  return {refine,draw,dispose(){
    clear()
    shared.swellCourse.value.dispose()
    for(const one of [spectrum,four,two,last])one.dispose()
  }}
}
