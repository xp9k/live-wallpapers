import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import {skyField} from './sky-field.js'
import {weatherField} from './weather-field.js'
import {lamp,air,through} from './light.js'
import {airflow,heading} from './wind.js'
import {population,volumes,tile} from './sky-clouds.js'
import vertex from '../shaders/sky.screen.vert'
import airCode from '../shaders/sky.air.glsl'
import passCode from '../shaders/sky.pass.frag'
import againCode from '../shaders/sky.again.frag'
import clearCode from '../shaders/sky.air.frag'
import lookCode from '../shaders/sky.look.glsl'
import cloudCode from '../shaders/sky.clouds.glsl'
import iceCode from '../shaders/sky.cirrus.glsl'
import reelCode from '../shaders/sky.reel.glsl'
import pictureCode from '../shaders/sky.picture.frag'
import aroundCode from '../shaders/sky.around.frag'
import joinCode from '../shaders/sky.join.frag'
import shadeCode from '../shaders/sky.shade.frag'
import gatherCode from '../shaders/sky.gather.frag'
import deckCode from '../shaders/sky.deck.frag'
import openCode from '../shaders/sky.open.frag'
import showCode from '../shaders/sky.show.frag'
import threads from '../assets/sky/threads.webp'
import patches from '../assets/sky/patches.webp'
import moonFace from '../assets/sky/moon.webp'

// size: of the cloud picture against the screen, VIEW and LIGHT: most steps through the clouds,
// DECK: through the grey deck of bad weather, around: width of the panorama, shade: of the map of shadows
const levels={
  eco:{size:.6,steps:{VIEW_STEPS:120,LIGHT_STEPS:4,DECK:6},around:512,shade:128},
  high:{size:.85,steps:{VIEW_STEPS:180,LIGHT_STEPS:5,DECK:10},around:768,shade:192},
  ultra:{size:1,steps:{VIEW_STEPS:240,LIGHT_STEPS:6,DECK:14},around:1024,shade:256}
}
// How much of the sky is covered: rows of cumulus, metres that they are taller, how free the low
// sun is of them, share and thickness of the ice clouds.
const covers={none:[0,0,1,0,0],few:[8,-60,1,-.12,.8],some:[19,0,1,0,1],many:[44,60,.5,.1,1.15],most:[95,140,.15,.2,1.3]}
// Metres a second in a usual wind: the clouds, the rise of their billows, the ice clouds.
const speed=11,rise=1.1,iceSpeed=26
// Where the clouds and the ice clouds are at the start: a pleasant sky, the beach in the sun.
const start=[19140,505],startHigh=[185e3,163e3]

// Three pictures of the clouds. Two are shown, the older one passes into the newer one; the third
// is drawn meanwhile, strip by strip, for the moment when it will take over.
function reel(renderer,material,uniforms,options){
  const all=[0,1,2].map(()=>{
    const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,count:2,...options})
    // The distance needs one number only.
    target.textures[1].format=T.RedFormat
    return {target,time:0,light:null}
  })
  let [old,next,coming]=all,begun=0,built=0,span=1.6
  // Every strip of a picture has the same light, also when the hour runs.
  function strip(till,place){
    const {target,time,light}=coming,from=Math.round(built*target.width),to=Math.round(till*target.width)
    built=till
    if(to<=from)return
    const now=Object.entries(light.values).map(([name,value])=>{
      const own=uniforms[name].value,before=own.clone()
      own.copy(value)
      return [own,before]
    })
    place(time)
    target.scissorTest=true
    target.scissor.set(from,0,to-from,target.height)
    pass(renderer,material,target)
    target.scissorTest=false
    for(const [own,before] of now)own.copy(before)
  }
  function wait(time,snapshot){
    coming=all.find(one=>one!==old&&one!==next)
    coming.time=time
    coming.light=snapshot()
    built=0
  }
  return {
    size(w,h){
      if(old.target.width===w&&old.target.height===h)return false
      for(const {target} of all)target.setSize(w,h)
      return true
    },
    // A finished picture of this moment.
    whole(time,snapshot,place){
      this.begin(time,snapshot)
      this.fill(1,time,snapshot,place)
    },
    // The same in pieces, while nobody sees the clouds: fill until the share is 1.
    begin(time,snapshot){
      next=null
      wait(time,snapshot)
    },
    fill(share,time,snapshot,place){
      strip(Math.ceil(share*40)/40,place)
      if(share<1)return
      old=next=coming
      begun=time
      wait(begun+2*span,snapshot)
    },
    run(time,snapshot,place,length){
      while(time>=begun+span){
        strip(1,place)
        old=next;next=coming;begun+=span
        span=length
        wait(next.time+span,snapshot)
      }
      // Forty strips are enough: fewer calls than frames would make uneven frames.
      strip(Math.max(built,Math.ceil((time-begun)/span*40)/40),place)
    },
    show(time,exposure){
      uniforms.skyOld.value=old.target.textures[0];uniforms.skyOldFar.value=old.target.textures[1]
      uniforms.skyNew.value=next.target.textures[0];uniforms.skyNewFar.value=next.target.textures[1]
      uniforms.skyAge.value.set(time-old.time,next.time-time,old===next?0:Math.min(1,(time-begun)/span),uniforms.skyAge.value.w)
      uniforms.skyGains.value.set(exposure/old.light.exposure,exposure/next.light.exposure)
    },
    dispose(){for(const {target} of all)target.dispose()}}
}

export async function sky(world){
  const {renderer,camera,light:{now},settings,weather:mood}=world
  const [ice,where,moon]=await Promise.all([world.texture(threads,{color:false}),world.texture(patches,{color:false}),
    world.texture(moonFace,{color:false,repeat:false})])
  const target=(w,h,more)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...more}),wrap={wrapS:T.RepeatWrapping}
  const passing=target(256,64),again=target(32,32),clear=target(256,128,{...wrap,count:3})
  const joined=target(1,1,{...wrap,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const shade=target(1,1),ten=target(10,1,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const field=skyField.uniforms,grey=target(1,1)
  let noise=[],small
  const own=(names,make)=>Object.fromEntries(names.split(' ').map(name=>[name,{value:make()}]))
  const uniforms={
    airPass:{value:passing.texture},airAgain:{value:again.texture},
    skyClear:{value:clear.textures[0]},skySunHaze:{value:clear.textures[1]},skyMoonHaze:{value:clear.textures[2]},
    skyWeather:{value:null},skyThreads:{value:ice},skyPatches:{value:where},skyMoon:{value:moon},skyPixel:{value:.001},
    ...own('skyNoise skyFine skyOld skyOldFar skyNew skyNewFar',()=>null),
    ...own('sunLight moonLight skyDrift skyLampHigh skyLampLow skyIceSun skyIceMoon skyAbove skyBelow',()=>new T.Vector3()),
    deckLight:{value:world.deckLight},deckMap:{value:grey.texture},
    ...own('skyWindow skyAge skyCover',()=>new T.Vector4()),...own('skyHigh skySpeed skyGains skyStarlight',()=>new T.Vector2()),
    ...own('skyToWorld skyFromWorld',()=>new T.Matrix4()),skyStars:{value:new T.Matrix3()},
    ...airflow.uniforms,...lamp.uniforms,...weatherField.uniforms,...field
  }
  const head='#define PASS_TABLE\nprecision highp sampler3D;\n'+airflow.glsl+lamp.glsl+weatherField.glsl+skyField.glsl+airCode
  const clouds=lookCode+cloudCode.replace('TILE_SIZE',tile.toFixed(1)),seen=clouds+iceCode+reelCode
  const make=(fragmentShader,more)=>new T.ShaderMaterial({
    glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false,...more})
  const paint={pass:make(airCode+passCode),again:make(head+againCode),clear:make(head+clearCode,{defines:{STEPS:40}}),
    picture:make(head+clouds+pictureCode),around:make(head+clouds+aroundCode),join:make(head+seen+joinCode),
    shade:make(head+clouds+shadeCode),gather:make(head+gatherCode),open:make(head+lookCode+openCode),deck:make(head+deckCode),
    // At the far end: everything else hides the sky.
    show:make(head+seen+showCode,{vertexShader:vertex.replace('0.,1.)','1.,1.)'),depthTest:true})}
  pass(renderer,paint.pass,passing)
  pass(renderer,paint.again,again)
  const pictures=reel(renderer,paint.picture,uniforms),around=reel(renderer,paint.around,uniforms,wrap)
  field.skyMap.value=joined.texture
  field.cloudShade.value=shade.texture

  const object=new T.Mesh(new T.PlaneGeometry(2,2),paint.show)
  object.frustumCulled=false
  object.renderOrder=10

  let level,fresh=false,width=1,height=1
  // Under a closed deck the clouds sleep: their own clock stands still. Before it breaks up new pictures
  // of them are drawn in small pieces. awake: how much of these is ready, 0..1.
  // met: the video card has drawn some of them with these programs.
  let own_=0,awake=0,met=false
  const shut=()=>mood.level>=1
  // The way of the clouds is counted, so that a new setting of the wind does not move them at once.
  const way=new T.Vector3(),high=new T.Vector2()
  function blow(dt){
    const {wind}=settings
    way.x+=heading[0]*speed*wind*dt
    way.y+=rise*Math.min(1,wind)*dt
    way.z+=heading[1]*speed*wind*dt
    high.x+=.75*iceSpeed*wind*dt
    high.y+=.66*iceSpeed*wind*dt
  }
  // Puts the clouds where they are at a moment. The map and the noise repeat after a tile.
  function place(time){
    const {wind}=settings,ahead=time-own_,turn=v=>v-Math.floor(v/tile)*tile
    uniforms.skyDrift.value.set(turn(start[0]+way.x+heading[0]*speed*wind*ahead),turn(way.y+rise*Math.min(1,wind)*ahead),
      turn(start[1]+way.z+heading[1]*speed*wind*ahead))
    uniforms.skySpeed.value.set(heading[0]*speed*wind,heading[1]*speed*wind)
    uniforms.skyHigh.value.set(startHigh[0]+high.x,startHigh[1]+high.y)
  }
  // Light of a body at a height above the sea, from the same air as the panorama.
  function lampAt(out,body,height){
    const sun=body===now.sun,source=sun?air.sun:air.moon,part=through(body.height,height)
    out.set(...part.map((p,k)=>(sun?p:p**.6)*source[k]*(sun?now.exposure:body.power)))
  }
  function shine(){
    const u=uniforms,{solar,lamp:body,sun}=now
    u.sunLight.value.set(...air.sun).multiplyScalar(Math.PI*now.exposure)
    u.moonLight.value.set(...air.moon).multiplyScalar(Math.PI*now.moon.power)
    lampAt(u.skyLampHigh.value,body,1700)
    lampAt(u.skyLampLow.value,body,800)
    // The lamp changes from sun to moon at 1.2 degrees below the horizon.
    const last=solar?T.MathUtils.smoothstep(sun.height,-1.2,-.5):1
    u.skyLampHigh.value.multiplyScalar(last)
    u.skyLampLow.value.multiplyScalar(last)
    lampAt(u.skyIceSun.value,sun,8800)
    lampAt(u.skyIceMoon.value,now.moon,8800)
    u.skyStars.value.set(...now.stars.flat())
    u.skyStarlight.value.set(now.night*(1-.45*now.moon.power),now.night*(1-.86*now.moon.power))
    u.skyAge.value.w=Math.min(1,settings.wind)
    pass(renderer,paint.clear,clear)
  }
  const snapshot=()=>({exposure:now.exposure,values:Object.fromEntries(
    ['toLamp','skyLampHigh','skyLampLow','skyAbove','skyBelow'].map(name=>[name,uniforms[name].value.clone()]))})

  // The nine numbers of skyLight are read back from the video card.
  const numbers=new Float32Array(40),sent=new Float32Array(40)
  let gathered=1,waiting=false
  function spread(){
    // The eye opens for what lies under dark clouds.
    const gain=now.exposure/gathered,open=1+.9*mood.cover*mood.thick,sh=field.skySH.value
    sh.forEach((one,k)=>one.set(numbers[k*4],numbers[k*4+1],numbers[k*4+2]).multiplyScalar(gain*open))
    // What the clouds get from the sky above and from the sea below.
    for(const [out,y] of [[uniforms.skyAbove.value,1],[uniforms.skyBelow.value,-1]]){
      out.copy(sh[0]).addScaledVector(sh[1],y).addScaledVector(sh[6],-1).addScaledVector(sh[8],-1).clampScalar(0,1e3)
      // Clouds above a deck know nothing of it.
      if(mood.cover>0)out.lerp(aloft.set(...numbers.subarray(36,39)).multiplyScalar(gain*(y>0?1:.15)),mood.cover)
    }
    overcast(gain)
  }
  // Below the deck there is a part of all light from above, spread evenly and almost without its colour.
  const aloft=new T.Vector3()
  function overcast(gain){
    const {thick}=mood,high=Math.max(0,now.lamp.to[1]),above=now.bare.map((v,k)=>v*high+numbers[36+k]*gain)
    const mean=.2126*above[0]+.7152*above[1]+.0722*above[2]
    // One soft curve leads from noon to a night without a moon. The moon has a brightness of its own, without exposure.
    const real=mean*(1-now.night)/now.exposure+mean*.006*now.night,dim=(.47-.15*thick)*(real/.76)**.3/mean
    world.deckLight.set(...above.map((v,k)=>(mean+.35*(v-mean))*dim*[.94,1,1.03][k]))
  }
  const flash=weatherField.uniforms.weatherFlash.value
  function gather(wait){
    if(waiting&&!wait)return
    const {exposure}=now
    // Nine numbers of the sky as it is, and the light of the open sky.
    ten.scissorTest=true
    ten.scissor.set(0,0,9,1)
    pass(renderer,paint.gather,ten)
    ten.scissor.set(9,0,1,1)
    pass(renderer,paint.open,ten)
    if(wait){
      renderer.readRenderTargetPixels(ten,0,0,10,1,numbers)
      gathered=exposure
      return spread()
    }
    waiting=true
    renderer.readRenderTargetPixelsAsync(ten,0,0,10,1,sent).then(()=>{
      if(waiting){numbers.set(sent);gathered=exposure}
      waiting=false
    },()=>{waiting=false})
    // The buffer of the request must not catch what others read meanwhile.
    const gl=renderer.getContext()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  }
  const shaded=new T.Vector2()
  let shadeTime=0,joinTime=0,gatherTime=0
  function shadow(){
    place(own_)
    pass(renderer,paint.shade,shade)
    shaded.set(way.x,way.z)
    shadeTime=world.time
  }
  function join(){
    place(own_)
    if(!shut())around.show(own_,now.exposure)
    // The panorama lasts longer than a flash of lightning: it is drawn without it.
    const {w}=flash
    flash.w=0
    pass(renderer,paint.join,joined)
    flash.w=w
    joinTime=world.time
  }
  function whole(){
    // The clouds need the light of the sky and give back their own.
    waiting=false
    shadow()
    for(let i=0;i<2;i++){
      around.whole(own_,snapshot,place)
      join()
      gather(true)
    }
    pictures.whole(own_,snapshot,place)
    gatherTime=world.time
    fresh=met=true
    awake=1
  }
  // The sky under a closed deck. passed: seconds since the last picture.
  function covering(passed,often){
    const {time}=world
    if(!fresh){
      awake=0
      waiting=false
      for(let i=0;i<2;i++){join();gather(true)}
      if(!met){
        // The first look at the clouds makes the driver think for long. Better now than when the sky clears up.
        for(const one of [pictures,around]){one.begin(own_,snapshot);one.fill(.02,own_,snapshot,place)}
        shadow()
        met=true
      }
      gatherTime=time
      fresh=true
    }
    spread()
    if(mood.goal>=1)awake=0
    else if(awake<1&&passed>0){
      if(!awake)for(const one of [pictures,around])one.begin(own_,snapshot)
      awake=Math.min(1,awake+passed/2.4)
      for(const one of [pictures,around])one.fill(awake,own_,snapshot,place)
      if(awake===1)shadow()
    }
    if(often||time-joinTime>.4)join()
    if(often||time-gatherTime>1){gather(false);gatherTime=time}
  }

  // The part of the screen above the horizon, a little wider: clouds come in from the sides.
  const corner=new T.Vector3(),lens=new T.Matrix4()
  function look(){
    const {skyWindow,skyToWorld,skyFromWorld,skyPixel}=uniforms
    skyToWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    if(!lens.equals(skyToWorld.value)){lens.copy(skyToWorld.value);fresh=false}
    skyFromWorld.value.copy(skyToWorld.value).invert()
    corner.set(0,0,-1e4).applyQuaternion(camera.quaternion).setY(0).add(camera.position).project(camera)
    const low=Math.max(-1.02,Math.min(.9,corner.y-.004))
    skyWindow.value.set(-1.05,low,2.1,1.05-low)
    if(pictures.size(Math.max(8,Math.round(width*level.size*1.05)),Math.max(8,Math.round(height*level.size*(1.05-low)/2))))fresh=false
    skyPixel.value=2*camera.projectionMatrixInverse.elements[5]/height/level.size
    grey.setSize(Math.ceil(width*.525),Math.ceil(height*(1.05-low)*.25))
  }
  let covered
  function cover(){
    if(covered===settings.clouds)return
    covered=settings.clouds
    const [streets,...rest]=covers[covered]
    uniforms.skyWeather.value?.dispose()
    uniforms.skyWeather.value=population(streets)
    uniforms.skyCover.value.set(...rest)
    fresh=false
  }
  let hourBefore=0,timeBefore=0,litHour=0,windBefore=0,pathBefore
  return {object,
    refine({name}){
      level=levels[name]
      if(small!==(name==='eco')){
        small=name==='eco'
        for(const one of noise)one.dispose()
        noise=volumes(renderer,small);
        [uniforms.skyNoise.value,uniforms.skyFine.value]=noise.map(one=>one.texture)
      }
      for(const one of Object.values(paint))if(one!==paint.clear){
        one.defines={...level.steps}
        one.needsUpdate=true
      }
      met=false
      around.size(level.around,level.around/4)
      joined.setSize(level.around,level.around/4)
      shade.setSize(level.shade,level.shade)
      fresh=false
    },
    resize(w,h){width=w;height=h},
    step(t,dt){if(!shut()){blow(dt);own_+=dt}},
    // Programs that this weather does not need, see warm.js.
    spare:()=>['deck','picture','around','shade','gather','open'].map(name=>[paint[name],grey]),
    // The deck may break up when the clouds behind it are ready.
    get ready(){return awake===1},
    seek(t){
      own_=t
      way.set(0,0,0)
      high.set(0,0)
      blow(t)
      fresh=false
    },
    draw(){
      const {time,hour}=world,passed=time-timeBefore,turned=Math.abs(hour-hourBefore),path=settings.sunrise+settings.moon
      // The accelerated day moves the hour with the clock. Any other change is a leap.
      if(passed<0||turned>(passed>0?.012+passed*.24:.0005)&&turned<23.5||windBefore!==settings.wind||pathBefore!==path)fresh=false
      const quick=passed>0&&turned/passed>.01
      hourBefore=hour
      timeBefore=time
      windBefore=settings.wind
      pathBefore=path
      cover()
      look()
      // By the real clock the sky changes slowly: new tables of light every few seconds will do.
      if(!fresh||quick||Math.abs(hour-litHour)>.0015){shine();litHour=hour}
      const often=quick||mood.quick
      if(shut())covering(passed,often)
      else if(!fresh||awake<1)whole()
      else{
        spread()
        if(passed>0){
          pictures.run(own_,snapshot,place,quick?.5:1.6)
          around.run(own_,snapshot,place,quick?.6:3.2)
        }
        if(quick||time-shadeTime>.8)shadow()
        if(often||time-joinTime>.2)join()
        if(often||time-gatherTime>1){gather(false);gatherTime=time}
      }
      field.skyShadeMove.value.set(way.x-shaded.x,way.z-shaded.y)
      place(own_)
      if(!shut())pictures.show(own_,now.exposure)
      if(mood.cover>0)pass(renderer,paint.deck,grey)
    },
    dispose(){
      for(const one of [passing,again,clear,joined,shade,ten,grey,...noise,pictures,around,uniforms.skyWeather.value,ice,where,moon,
        object.geometry,...Object.values(paint)])one.dispose()
    }}
}
