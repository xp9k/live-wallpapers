import * as T from '../../../../build/libs/three/three.module.min.js'
import {area,shore} from './layout.js'
import {simple} from './settings.js'
import {airflow,period} from './wind.js'
import {swellGLSL} from './waves.js'
import {pass,empty} from './shared.js'
import {surfField,turn,crests} from './surf-field.js'
import {spray} from './spray.js'
import tankCode from '../shaders/surf.tank.glsl'
import bedCode from '../shaders/surf.bed.frag'
import fillCode from '../shaders/surf.fill.frag'
import driveCode from '../shaders/surf.drive.frag'
import easeCode from '../shaders/surf.ease.frag'
import speedCode from '../shaders/surf.speed.frag'
import levelCode from '../shaders/surf.level.frag'
import heapCode from '../shaders/surf.heap.frag'
import knownCode from '../shaders/surf.known.glsl'
import settleCode from '../shaders/surf.settle.frag'
import foundCode from '../shaders/surf.found.frag'
import trackCode from '../shaders/surf.track.frag'
import frontCode from '../shaders/surf.front.frag'
import handCode from '../shaders/surf.hand.frag'
import flowCode from '../shaders/surf.flow.glsl'
import underCode from '../shaders/surf.under.frag'
import foamCode from '../shaders/surf.foam.frag'
import showCode from '../shaders/surf.show.frag'
import artCode from '../shaders/surf.art.frag'
import screen from '../shaders/screen.vert'
import picture from '../assets/surf/foam.webp'

// Size of a cell in metres, and seconds that are played before a picture out of nowhere: a coarse
// tank brings waves, foam and wet sand to life, the fine one sharpens them.
// block: so many cells wide is one of the extra pressure. Its last state is a good first guess for the next rounds.
const fine={eco:{cell:.2,block:2,lead:2},high:{cell:.16,block:2,lead:2.5},ultra:{cell:.1,block:4,lead:2.5}},coarse={cell:.4,block:1}
const history=32,rounds=2

export async function surf({renderer,texture,settings}){
  const sheet=await texture(picture,{color:false,repeat:false})
  Object.assign(sheet,{flipY:false,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const art=new T.WebGLRenderTarget(sheet.image.width,sheet.image.width,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:Math.min(4,renderer.capabilities.getMaxAnisotropy())})
  const unpack=new T.ShaderMaterial({vertexShader:screen,fragmentShader:artCode,uniforms:{sheet:{value:sheet}},depthTest:false,depthWrite:false})
  pass(renderer,unpack,art)
  unpack.dispose()
  sheet.dispose()
  surfField.uniforms.surfArt.value=art.texture
  const wide=area.right-area.left,long=area.far-area.near
  const head='precision highp float;precision highp sampler2D;\n'+`#define LEFT (${area.left.toFixed(1)})\n#define NEAR ${area.near.toFixed(1)}\n`+shore.glsl+airflow.glsl+swellGLSL+turn.glsl+tankCode+crests('surfFront')
  const own={surfState:{value:null},surfBed:{value:null},surfGrid:{value:new T.Vector4()},surfPush:{value:null},surfHeap:{value:null},surfFront:{value:null},crestPlace:{value:null},crestClock:{value:null},crestForm:{value:null},crestLook:{value:null},crestFound:{value:null},crestSwap:{value:null},surfArt:surfField.uniforms.surfArt,surfBlock:{value:1},surfFrom:{value:null},surfFromMore:{value:null},
    surfFill:{value:0},surfSize:{value:new T.Vector2()},surfUnder:{value:null},surfWhite:{value:null},surfFoamMap:{value:null},surfDrift:{value:null},surfPhase:{value:new T.Vector2()}}
  const make=(code,more={})=>new T.ShaderMaterial({
    glslVersion:T.GLSL3,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:head+code,uniforms:{...shore.uniforms,...airflow.uniforms,...own,...more},depthTest:false,depthWrite:false})
  const [bed,fill,drive,ease,speed,level,heap,settle,found,track,front,hand,under,foam,show]=[bedCode,fillCode,driveCode,easeCode,flowCode+speedCode,levelCode,heapCode,...[settleCode,foundCode,trackCode,frontCode,handCode].map(code=>knownCode+code),...[underCode,foamCode,showCode].map(code=>flowCode+code)].map(code=>make(code))
  const drops=spray({renderer,make})
  const half={type:T.HalfFloatType,depthBuffer:false}
  const plain={type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}

  // A tank with cells of a size. Two pictures of each field take turns.
  function tank({cell:size,block}){
    let wakes=1
    const w=Math.round(wide/size),h=Math.round(long/size)
    const ground=new T.WebGLRenderTarget(w,h,{...plain,format:T.RedFormat})
    let [water,water2]=[0,1].map(()=>new T.WebGLRenderTarget(w,h,plain))
    let [load,load2]=[0,1].map(()=>new T.WebGLRenderTarget(w,h,{...plain,count:2}))
    let [push,push2]=[0,1].map(()=>new T.WebGLRenderTarget(w/block,h/block,half))
    let [below,below2]=[0,1].map(()=>new T.WebGLRenderTarget(w,h,{...half,count:2}))
    const heaps=new T.WebGLRenderTarget(w,h,half)
    // What is known of every wave, the front that is new in a column, and the waves as the others read them.
    let [waves,waves2]=[0,1].map(()=>new T.WebGLRenderTarget(w,6,{...plain,count:4}))
    const [news,order]=[0,1].map(()=>new T.WebGLRenderTarget(w,1,plain)),fronts=new T.WebGLRenderTarget(w,20,plain)
    function use(dt=0,t=0){
      own.surfState.value=water.texture
      own.surfBed.value=ground.texture;
      [own.surfFoamMap.value,own.surfDrift.value]=load.textures
      own.surfGrid.value.set(size,dt,t%period,wakes)
      own.surfPush.value=push.texture;
      [own.surfUnder.value,own.surfWhite.value]=below.textures
      own.surfBlock.value=block
      own.surfHeap.value=heaps.texture
      own.surfFront.value=fronts.texture
      know(waves)
    }
    function know({textures}){[own.crestPlace.value,own.crestClock.value,own.crestForm.value,own.crestLook.value]=textures}
    // The mound of the palm lies elsewhere in narrow pictures.
    function floor(){use();pass(renderer,bed,ground)}
    floor()
    return {w,h,use,floor,ground,
      get water(){return water},get load(){return load},get push(){return push},get below(){return below},get waves(){return waves},
      set wakes(value){wakes=value},
      // Begins as a still lake or where another tank is.
      begin(from){
        use()
        function pour(target,how,one,more){
          own.surfFill.value=how
          own.surfFrom.value=one??null
          own.surfFromMore.value=more??null
          own.surfSize.value.set(target.width,target.height)
          pass(renderer,fill,target)
        }
        pour(load,from?3:1,...from?.load.textures??[])
        pour(push,from?3:1,from?.push.texture)
        pour(below,from?3:1,...from?.below.textures??[])
        pour(water,from?2:0,from?.water.texture,from?.ground.texture)
        // Every wave goes on where it is, also in a tank with other cells.
        if(from){
          know(from.waves)
          own.surfSize.value.set(w,6)
          pass(renderer,hand,waves)
        }else empty(renderer,waves)
        know(waves)
        pass(renderer,front,fronts)
      },
      // Plays from one moment to another in steps that the fastest wave cannot outrun.
      run(from,to){
        const n=Math.max(1,Math.ceil((to-from)*9/size-.01)),dt=(to-from)/n
        // The waves are looked at 25 times a second at least, or some would be lost.
        const looks=Math.min(n,Math.max(1,Math.ceil((to-from)*25-.01)))
        let seen=from
        const swim=material=>{
          pass(renderer,material,water2);
          [water,water2]=[water2,water]
          own.surfState.value=water.texture
        }
        function follow(t){
          use(t-seen,t)
          seen=t
          pass(renderer,heap,heaps)
          pass(renderer,settle,order)
          own.crestSwap.value=order.texture
          pass(renderer,found,news)
          own.crestFound.value=news.texture
          pass(renderer,track,waves2);
          [waves,waves2]=[waves2,waves]
          know(waves)
          pass(renderer,front,fronts)
        }
        for(let i=1;i<=n;i++){
          use(dt,from+i*dt)
          swim(speed)
          for(let k=0;k<rounds;k++){
            pass(renderer,k?ease:drive,push2);
            [push,push2]=[push2,push]
            own.surfPush.value=push.texture
          }
          swim(level)
          if(Math.floor(i*looks/n)>Math.floor((i-1)*looks/n))follow(from+i*dt)
        }
        use(to-from,to)
        pass(renderer,under,below2);
        [below,below2]=[below2,below];
        [own.surfUnder.value,own.surfWhite.value]=below.textures
        own.surfPhase.value.set((to/turn.period+64)%64,(from/turn.period+64)%64)
        pass(renderer,foam,load2);
        [load,load2]=[load2,load]
      },
      dispose(){for(const target of [ground,water,water2,load,load2,push,push2,below,below2,heaps,waves,waves2,news,order,fronts])target.dispose()}}
  }
  let sea,kind,layers,grade,shown=false,now=0
  // Simple water plays in the coarse tank of the lowest level.
  function choose(){
    const next=simple(settings,'water')?fine.eco:fine[grade]
    if(kind===next)return
    const before=sea
    kind=next
    sea=tank(kind)
    sea.begin(before)
    before?.dispose()
    layers?.dispose()
    layers=new T.WebGLRenderTarget(sea.w,sea.h*5,half)
    surfField.uniforms.surfLayers.value=layers.texture
    shown=false
  }
  function play(which,from,to,pace){
    const n=Math.max(1,Math.round((to-from)/pace))
    for(let i=0;i<n;i++){
      which.run(from+(to-from)*i/n,from+(to-from)*(i+1)/n)
      if(which===sea)drops.step()
    }
  }
  return {object:drops.object,
    // For the checks only.
    get waves(){return sea.waves},
    refine({name}){grade=name;choose();drops.refine(name)},
    resize(w,h){choose();sea.floor();drops.resize(w,h)},
    seek(t){
      const rough=tank(coarse)
      rough.begin()
      // The swell rises slowly: a sudden one would flood the beach.
      for(let i=0;i<8;i++){rough.wakes=(i+.5)/8;play(rough,t-history+i,t-history+i+1,1/15)}
      rough.wakes=1
      play(rough,t-history+8,t-kind.lead,1/15)
      sea.begin(rough)
      drops.clear()
      play(sea,t-kind.lead,t,1/40)
      rough.dispose()
      now=t
      shown=false
    },
    step(t,dt){
      sea.run(t-dt,t)
      drops.step()
      now=t
      shown=false
    },
    draw(){
      if(shown)return
      sea.use(0,now)
      surfField.uniforms.surfLines.value=own.surfFront.value
      pass(renderer,show,layers)
      surfField.uniforms.surfClock.value=(now/turn.period+64)%64
      shown=true
    },
    dispose(){for(const one of [sea,layers,art,bed,fill,drive,ease,speed,level,heap,settle,found,track,front,hand,under,foam,show,drops])one?.dispose()}}
}
