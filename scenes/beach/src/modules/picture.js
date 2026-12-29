import {
  WebGLRenderer,WebGLRenderTarget,Scene,Mesh,Camera,PlaneGeometry,BufferGeometry,BufferAttribute,RawShaderMaterial,GLSL3,
  FloatType,HalfFloatType,UnsignedByteType,RedFormat,RGBAFormat,NearestFilter,LinearFilter,LinearMipmapLinearFilter,
  RepeatWrapping,ClampToEdgeWrapping,DataTexture,DataUtils,TextureLoader,CustomBlending,OneFactor,OneMinusSrcAlphaFactor,
  SrcAlphaFactor,DoubleSide,Vector2,Vector3,Vector4
} from '../../../../build/libs/three/three.module.min.js'
import {view,crop,palm,palmX,shore} from './layout.js'
import {airflow,breeze,period} from './wind.js'
import {cloudWind,cloudMotion} from './cloud-motion.js'
import {swellGLSL} from './waves.js'
import {detail} from './detail.js'
import {daylight,size as air} from './picture-air.js'
import {blow} from './picture-wind.js'
import {tank,uneven,turned} from './picture-surf.js'
import {climate} from './weather.js'
import {signs,tell} from './weather-field.js'
import {rain} from './rain.js'
import {observer} from './camera.js'
import {warming} from './warm.js'
import vertexShader from '../shaders/picture.screen.vert'
import common from '../shaders/picture.common.glsl'
import cloudCode from '../shaders/picture.clouds.glsl'
import weatherCode from '../shaders/weather.glsl'
import domeCode from '../shaders/picture.dome.glsl'
import skyCode from '../shaders/picture.sky.frag'
import mapCode from '../shaders/picture.sky-map.frag'
import veilCode from '../shaders/picture.veil.frag'
import shoreCode from '../shaders/picture.shore.frag'
import palmVertex from '../shaders/picture.palm.vert'
import palmCode from '../shaders/picture.palm.frag'
import waves from '../assets/picture/waves.webp'
import foam from '../assets/picture/foam.webp'
import clouds from '../assets/picture/clouds.webp'
import cirrus from '../assets/picture/cirrus.webp'
import moon from '../assets/picture/moon.webp'
import sand from '../assets/picture/sand.webp'
import leaves from '../assets/picture/palm.webp'
import cover from '../assets/picture/palm-cover.webp'

// scale: resolution of the sky relative to the frame, curtains: rows of clouds,
// waves: sizes of wind waves and how many patterns cross in each,
// steps: looks for the first wave on the way of a ray, sharp: most looks along a slanted pixel,
// tank: cells of the surf
const levels={
  eco:{scale:.60,deck:6,curtains:8,waves:4,cross:1,steps:5,sharp:2,tank:[112,92]},
  high:{scale:.76,deck:10,curtains:9,waves:5,cross:2,steps:8,sharp:4,tank:[176,144]},
  ultra:{scale:.94,deck:14,curtains:9,waves:5,cross:2,steps:11,sharp:8,tank:[200,168]}
}
// How much of the sky is covered, see cloudCover in picture.clouds.glsl.
const covers={none:[2,0,0,0],few:[.64,.8,-.08,.72],some:[.51,1,0,1],many:[.39,1.1,.07,1.15],most:[.21,1.22,.19,1.45]}
// Identical across loads, mode changes and resets of the video driver.
function noiseTexture(){
  let seed=3961
  const bytes=Uint8Array.from({length:256*256*4},()=>(seed=seed*16807%2147483647)>>>23)
  const map=new DataTexture(bytes,256,256)
  map.wrapS=map.wrapT=RepeatWrapping
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}
async function pictures(){
  const loader=new TextureLoader()
  const list={waveMap:waves,foamMap:foam,cloudMap:clouds,cirrusMap:cirrus,moonMap:moon,sandMap:sand,leafMap:leaves,coverMap:cover}
  const maps=await Promise.all(Object.entries(list).map(async([name,url])=>{
    const map=await loader.loadAsync(url),tiles=/wave|foam|cloud|cirrus/.test(name)
    map.flipY=false
    map.wrapS=map.wrapT=tiles?RepeatWrapping:ClampToEdgeWrapping
    if(name==='coverMap'||name==='moonMap')map.format=RedFormat
    return [name,{value:map}]
  }))
  return {...Object.fromEntries(maps),noiseMap:{value:noiseTexture()}}
}
// One net for each layer of the palm, from the back to the front: photo pixels and the number.
function layers(){
  const place=[],index=[]
  const boxes=[[1880,250,2330,560],[2000,60,2340,520],[2230,0,2560,520],[2290,60,2700,520],[2300,190,2780,560],
    [2300,330,2780,640],[2300,480,2780,860],[2180,480,2460,940],[1880,500,2340,890],[1880,420,2340,680]]
  const nets=[[...boxes[7],7,9,9],[1760,0,2740,1216,10,18,24],...[2,1,3,0,4,9,5,8,6].map(k=>[...boxes[k],k,9,9])]
  for(const [left,top,right,bottom,layer,columns,rows] of nets){
    const first=place.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      place.push(left+(right-left)*i/columns,top+(bottom-top)*j/rows,layer)
      if(i&&j){const a=first+j*(columns+1)+i,b=a-columns-1;index.push(b-1,b,a-1,b,a,a-1)}
    }
  }
  const net=new BufferGeometry()
  net.setAttribute('place',new BufferAttribute(new Float32Array(place),3))
  net.setIndex(index)
  return net
}

async function* build(canvas,settings,{hour,moment,progress}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null
  const renderer=new WebGLRenderer({canvas,context:gl})
  renderer.autoClear=false
  renderer.debug.onShaderError=(gl,program,...stages)=>{
    throw new Error([gl.getProgramInfoLog(program),...stages.map(stage=>gl.getShaderInfoLog(stage))].join('\n'))
  }
  const maps=await pictures()
  yield progress(.5)

  // The sky as numbers: half floats, because a video card may not smooth whole ones.
  const table=new Float32Array(air.width*air.height*3*4),short=new Uint16Array(table.length)
  const airMap=new DataTexture(short,air.width,air.height*3,RGBAFormat,HalfFloatType)
  airMap.minFilter=airMap.magFilter=LinearFilter
  const veil=new WebGLRenderTarget(1,1,{type:UnsignedByteType,minFilter:NearestFilter,magFilter:NearestFilter,depthBuffer:false})
  const shade=new WebGLRenderTarget(480,608,{format:RedFormat,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,depthBuffer:false})
  const dome=new WebGLRenderTarget(1,1,{type:HalfFloatType,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,depthBuffer:false})
  const turns=new Float32Array(44),sway=[0,0],v3=()=>({value:new Vector3()})
  const u={...maps,...shore.uniforms,...airflow.uniforms,airMap:{value:airMap},veilMap:{value:veil.texture},shadeMap:{value:shade.texture},
    crop:{value:new Vector4()},canvas:{value:new Vector2()},clock:{value:0},bright:{value:1},dark:{value:0},
    toLamp:v3(),toSun:v3(),toMoon:v3(),moonLit:v3(),lamp:v3(),lampAloft:v3(),sky:v3(),low:v3(),starlight:v3(),disc:{value:new Vector2()},night:{value:new Vector2()},
    ...signs(),deckLight:v3(),domeMap:{value:dome.texture},domePlace:{value:new Vector4()},iceWay:{value:new Vector4()},
    cloudTime:{value:new Vector4()},cloudCover:{value:new Vector4()},strength:{value:new Vector4()},palmPlace:v3(),turns:{value:turns},sway:{value:new Vector2()}}
  const surf=tank(renderer,u)
  const {now:air_,...weather}=climate(settings)
  const world=[shore.glsl,airflow.glsl,swellGLSL,uneven,turned].join('\n')
  const make=(fragmentShader,rest)=>new RawShaderMaterial({glslVersion:GLSL3,vertexShader,fragmentShader,uniforms:u,depthTest:false,depthWrite:false,...rest})
  const over={side:DoubleSide,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor}
  const looks={
    veil:make(common+veilCode),
    dome:make(common+weatherCode+cloudCode+mapCode),
    sky:make(common+weatherCode+skyCode),
    // The row of the horizon is shared between sky and sea.
    shore:make(common+weatherCode+domeCode+world+shoreCode,{blending:CustomBlending,blendSrc:SrcAlphaFactor,blendDst:OneMinusSrcAlphaFactor}),
    shade:make(common+weatherCode+palmCode,{...over,vertexShader:'precision highp float;\n'+palmVertex}),
    palm:make(common+weatherCode+palmCode,{...over,vertexShader:'precision highp float;\n'+palmVertex})
  }
  // Rain, splashes and lightning stand in space, before the lens of the same photo.
  const {camera:eye,resize:lens}=observer()
  const falling=rain({uniforms:u,defines:{AIR_W:air.width,AIR_H:air.height},ground:'uniform sampler2D surfMap;uniform vec4 surfPlace;'+shore.glsl+
      'float rainGround(vec2 q){vec2 g=vec2(q.x,-q.y);float b=bed(q);if(g.y<surfPlace.y+.2)return b;vec4 v=textureLod(surfMap,(g-surfPlace.xy)/surfPlace.zw,0.);return max(b,v.x);}\n',
    look:common+`
vec4 rainLook(vec3 light,float cover){return vec4(develop(light),1.)*cover;}
vec4 boltLook(vec3 light,float cover){return vec4(develop(light),1.)*cover;}
`})
  const warm=warming(renderer,eye,()=>falling.looks.map(look=>[look,null]))
  const camera=new Camera(),scene=new Scene(),screen=new PlaneGeometry(2,2),net=layers(),mesh=new Mesh(screen,looks.sky)
  mesh.frustumCulled=false
  scene.add(mesh)
  function paint(material,target=null,shape=screen){
    mesh.material=material
    mesh.geometry=shape
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }

  const frame=crop(16,9),rainLight=new Vector3(),flashTint=new Vector3(.7,.82,1)
  const motion=cloudMotion(settings,air_)
  let time=moment,quality,lit,played
  let domeLight,domeWind,domeAge,domeCover
  // What the water of the last seconds depends on.
  const cause=()=>[air_.wind,air_.waves,shore.uniforms.trunkX.value].join()
  // The light of an hour takes the processor some milliseconds, so it goes in steps of a quarter of
  // a minute: the eye cannot see them.
  function shine(moment){
    const hour=Math.round(moment*240)/240,asked=[hour,settings.sunrise,settings.moon,settings.timeMode,air_.cover,air_.thick].join()
    if(lit===asked)return
    lit=asked
    const {now,...light}=daylight(hour,settings,air_,table)
    for(let i=0;i<table.length;i++)short[i]=DataUtils.toHalfFloat(Math.min(60000,table[i]))
    airMap.needsUpdate=true
    u.toLamp.value.set(...now.lamp.to)
    u.toSun.value.set(...now.sun.to)
    u.toMoon.value.set(...now.moon.to)
    u.moonLit.value.set(...now.moon.lit)
    u.lamp.value.set(...light.lamp)
    u.lampAloft.value.set(...light.cloudLamp)
    u.sky.value.set(...light.sky)
    u.low.value.set(...light.low)
    u.starlight.value.set(...light.stars)
    u.deckLight.value.set(...light.deck)
    u.disc.value.set(now.solar?now.sun.power:0,now.moon.seen)
    u.night.value.x=u.dark.value=now.night
  }
  const api={gl,renderer,scale:1,
    get time(){return time},
    step(dt){
      time+=dt
      weather.step(time,dt)
      falling.step(air_,dt)
      motion.step(dt)
      breathe()
      surf.follow(time)
      warm.step()
    },
    seek(t){
      weather.leap(t)
      falling.seek(air_,t)
      const near=t>=time&&t-time<1.5&&played===cause()
      time=t
      motion.seek(t)
      breathe()
      if(near)surf.follow(t);else surf.seek(t)
      played=cause()
    },
    // The weather that was chosen is there at once, for a picture that stands still.
    settle(){if(weather.leap(time))api.seek(time)},
    resize(width,height){
      if(quality!==settings.quality){
        quality=settings.quality
        const {deck,curtains,waves,cross,steps,sharp,tank:cells}=levels[quality]
        const defines={DECK:deck,CURTAINS:curtains,WAVES:waves,CROSS:cross,STEPS:steps,AIR_W:air.width,AIR_H:air.height,SEAM:surf.seam.toFixed(2),SHORE:surf.shore.toFixed(2),SWELL:surf.swell.toFixed(3)}
        for(const [name,look] of Object.entries(looks)){
          look.defines=name==='shade'?{...defines,SHADE:''}:defines
          look.needsUpdate=true
        }
        for(const {value:map} of [maps.waveMap,maps.foamMap,maps.sandMap]){map.anisotropy=sharp;map.needsUpdate=true}
        falling.refine(quality)
        warm.begin()
        surf.refine(cells)
        breathe()
        surf.seek(time)
      }
      const ratio=Math.min(devicePixelRatio||1,2)
      const scale=ratio*Math.min(1,Math.sqrt(detail[quality].pixels/(width*height*ratio*ratio)))*api.scale
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
      if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
      Object.assign(frame,crop(width,height))
      u.crop.value.set(frame.left,frame.top,frame.width,frame.height)
      u.canvas.value.set(w,h)
      // Extend the view a little on either side and above the frame for tilted water
      // and wet sand. A texel covers the same angle in both directions at the centre.
      const span=frame.width*view.width/view.focal,left=(frame.left-.5)*view.width/view.focal
      const pixel=span/(w*levels[quality].scale),top=(view.horizon-frame.top*view.height)/view.focal
      dome.setSize(Math.ceil((span+.18)/pixel),Math.ceil((top+.18)/pixel))
      u.domePlace.value.set(left-.09,dome.width*pixel,dome.height*pixel,pixel)
      domeLight=undefined
      lens(width,height)
      eye.updateMatrixWorld()
      falling.resize(w,h)
      const x=palmX(frame)
      if(shore.uniforms.trunkX.value!==x){
        shore.uniforms.trunkX.value=x
        surf.ground()
      }
      u.palmPlace.value.set(x,(x-palm.x)*view.focal/-palm.z,1)
    },
    draw(hour){
      shine(hour)
      breathe()
      u.clock.value=time%period
      u.bright.value=settings.light
      u.cloudCover.value.set(...covers[settings.clouds])
      const calm=Math.min(1,settings.wind*2)
      u.night.value.y=calm
      // Clouds go with the wind of their height. Their pattern returns after 64 km.
      const {way,age,deck}=motion
      const row=4300,toward=2655+cloudWind[1]*way,aside=1229+cloudWind[0]*way
      u.cloudTime.value.set(Math.floor(toward/row)%4096,toward%row,-aside%64000,age%10000)
      // The two high layers have their own tile sizes and wind shear.
      u.iceWay.value.set(-1.9*aside/89600%1,1.9*toward/150000%1,2.2*toward/120000%1,-2.2*aside/44800%1)
      u.strength.value.set(air_.wind,air_.waves,-aside%37700,toward%37700)
      tell(u,air_,motion,time)
      blow(turns,sway)
      u.sway.value.set(...sway)
      surf.show()
      // Reuse both targets in still air and under a clear sky. Rain and lightning
      // have their own clock and can change the map even without wind.
      const shift=air_.cover>0?deck:settings.clouds!=='none'?way:0
      const growth=settings.clouds==='none'?0:age
      if(domeLight!==lit||domeWind!==shift||domeAge!==growth||domeCover!==settings.clouds||air_.rain>0){
        paint(looks.dome,dome)
        paint(looks.veil,veil)
        domeLight=lit
        domeWind=shift
        domeAge=growth
        domeCover=settings.clouds
      }
      renderer.setRenderTarget(shade)
      renderer.clear()
      paint(looks.shade,shade,net)
      const {width:w,height:h}=canvas,sky=(view.horizon/view.height-frame.top)/frame.height
      const line=Math.round(h*(1-sky)),both=2
      // Each half of the picture has its own shader and is not touched by the other.
      renderer.setRenderTarget(null)
      renderer.setScissorTest(true)
      renderer.setScissor(0,Math.max(0,line-both),w,h)
      paint(looks.sky)
      renderer.setScissor(0,0,w,Math.min(h,line+both))
      paint(looks.shore)
      renderer.setScissorTest(false)
      const wet=falling.draw(air_,time,rainLight.copy(u.deckLight.value).multiplyScalar(1.05-.3*air_.thick).addScaledVector(flashTint,.3*u.weatherFlash.value.w))
      if(wet)renderer.render(falling.back,eye)
      paint(looks.palm,null,net)
      if(wet)renderer.render(falling.scene,eye)
    },
    dispose(){
      surf.dispose()
      falling.dispose()
      for(const map of Object.values(maps))map.value.dispose()
      for(const one of [airMap,veil,shade,dome,screen,net,...Object.values(looks)])one.dispose()
      renderer.dispose()
    }}
  // The one wind of the scene, see wind.js.
  function breathe(){breeze.value.set(air_.wind,time%period,air_.waves,0)}
  weather.leap(moment)
  motion.seek(moment)
  api.resize(innerWidth,innerHeight)
  yield progress(.75)
  shine(hour())
  yield progress(1)
  return api
}
globalThis.beachVersions={...globalThis.beachVersions,'2.5d':build}
