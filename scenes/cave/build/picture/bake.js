// Runs in a page of bake.cjs: what the 2.5D picture takes from the three-dimensional cave.
// The eye and the rock never move, so light can be taken apart: what every pixel gives back of a
// white sky, of a white beam, and when the beam reaches it. Real colours come at run time.
import {createScene,parts} from '../../src/modules/scene.js'
import {settings} from '../../src/modules/settings.js'
import {lit} from '../../src/modules/surface.js'
import {transfer} from '../../src/modules/transfer.js'
import {sunAt} from '../../src/modules/heavens.js'
import {breeze} from '../../src/modules/wind.js'
import * as T from '../../../../build/libs/three/three.module.min.js'

const width=2560,height=1440
const own={...settings,timeMode:'manual',hour:12,quality:'ultra',dust:1,fireflies:0}
const mode={value:0}   // 1: the beam falls everywhere, 2: share of the beam, 3: sway of the plants
let room,scene,camera,renderer,light,air,flies,white
const moss=mesh=>mesh.name.startsWith('moss')
const each=run=>{for(const part of scene.children)if(part.name)part.traverse(mesh=>mesh.isMesh&&run(mesh,part.name))}

export async function open(){
  const first=parts.fireflies
  parts.fireflies=async world=>{const part=await first(world);flies=part.flies;return part}
  room=await createScene(document.body.appendChild(Object.assign(document.createElement('canvas'),{width,height})),own)
  ;({renderer,world:{scene,camera,light}}=room)
  renderer.debug.onShaderError=(gl,program,...shaders)=>{throw new Error(shaders.map(s=>gl.getShaderInfoLog(s)).join('\n'))}
  const render=renderer.render
  renderer.render=(stage,eye)=>{const material=stage.children[0]?.material;if(material?.uniforms?.haze)air=material;render.call(renderer,stage,eye)}
  room.resize(width,height)
  room.seek(4)
  breeze.value.x=0
  const known=new Set()
  each((mesh,part)=>{
    const {material}=mesh
    if(known.has(material)||!material.userData.hasOwnProperty('through'))return
    known.add(material)
    const before=material.onBeforeCompile,key=material.customProgramCacheKey()
    material.onBeforeCompile=shader=>{
      before(shader)
      shader.uniforms.bakeMode=mode
      const swap=(name,from,to)=>{
        if(!shader[name].includes(from))throw new Error('The shader has no '+from)
        shader[name]=shader[name].replace(from,()=>to)
      }
      swap('fragmentShader','uniform float bare;','uniform float bare;uniform int bakeMode;float bakeShare=0.;'+(part==='plants'?'varying vec2 vFlow;':''))
      // Bright light is bent at run time, after everything is added.
      swap('fragmentShader','over=max(peak-.25,0.)','over=0.')
      swap('fragmentShader','float share=beamAt(','float share=bakeMode==1?1.:beamAt(')
      swap('fragmentShader','if(share>0.){','bakeShare=behind?0.:share;if(share>0.){')
      swap('fragmentShader','if(bare>.5)','if(bakeMode==2)gl_FragColor=vec4(vec3(bakeShare),1.);'+(part==='plants'?'if(bakeMode==3)gl_FragColor=vec4(vFlow,0.,1.);':'')+'if(bare>.5)')
      if(part!=='plants')return
      swap('fragmentShader','if(moving>.5)','if(true)')
      swap('vertexShader','varying vec3 litAt;','varying vec3 litAt;varying vec2 vFlow;')
      // How far a full push of the air bends this place, as a share of the width of the picture.
      swap('vertexShader','transformed=frondAt;','transformed=frondAt;float bent=clamp(position.y,0.,1.);vFlow=vec2((bent*bent+.6*bent*(1.-bent))*(distance(root,middle)+distance(middle,tip))*.045*1848./2720./-(viewMatrix*vec4(frondAt,1.)).z,trait.x);')
    }
    material.customProgramCacheKey=()=>key+'bake'+part
    material.needsUpdate=true
  })
  room.draw(12)
  light.settle()
  room.draw(12)
  white=lit.skyHole.value.y
  return {white,flies:flies.map(({home,perch,...fly})=>({...fly,home:{...home},perch:perch&&{...perch}}))}
}
const target=new T.WebGLRenderTarget(width,height,{type:T.FloatType,samples:4})
const flat=new T.WebGLRenderTarget(width,height,{type:T.UnsignedByteType})
// base: all that stands still and the moss. Otherwise the plants alone, cut by what is before them.
function shot(base,into=target){
  const away=[]
  for(const part of scene.children)if(['dust','fireflies'].includes(part.name)&&part.visible){part.visible=false;away.push(part)}
  each((mesh,part)=>{
    const plant=part==='plants'&&!moss(mesh)
    if(base&&plant&&mesh.visible){mesh.visible=false;away.push(mesh)}
    mesh.material.colorWrite=base||plant
  })
  renderer.setClearColor(0,0)
  renderer.setRenderTarget(into)
  renderer.render(scene,camera)
  for(const object of away)object.visible=true
  each(mesh=>{mesh.material.colorWrite=true})
  const data=into===flat?new Uint8Array(width*height*4):new Float32Array(width*height*4)
  renderer.readRenderTargetPixels(into,0,0,width,height,data)
  return data
}
const bytes=data=>new Uint8Array(data.buffer)
const bounce=transfer()
const none=[0,0,0]
// Sets the light: beam and sky are white and as strong as told.
function shine(beam,sky,hour=12){
  lit.bodyLight.value.setScalar(beam===true?1:0)
  lit.skyHole.value.setScalar(sky)
  for(let i=0;i<8;i++)bounce.solve(hour,beam?[1,1,1]:none,[sky,sky,sky],[.17,.15,.12].map(v=>v*sky))
  bounce.spread(1,true)
  lit.probes.value=bounce.texture
}
export function sky(){
  mode.value=0
  shine(false,white)
  return bytes(shot(true))
}
export function plantSky(){
  mode.value=0
  shine(false,white)
  return bytes(shot(false))
}
// The beam alone, as if nothing were in its way, by its angle from the south in degrees.
export function direct(angle,base=true){
  shine(false,0)
  lit.bodyLight.value.setScalar(1)
  sunAt(12+angle/15,lit.body.value)
  mode.value=1
  const data=bytes(shot(base))
  mode.value=0
  return data
}
export function sway(){
  mode.value=3
  const data=bytes(shot(false))
  mode.value=0
  return data
}
// The mean of blocks of pixels.
function shrink(data,step){
  const w=width/step,h=height/step,out=new Float32Array(w*h*3)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const from=(y*width+x)*4,to=(Math.floor(y/step)*w+Math.floor(x/step))*3
    for(let c=0;c<3;c++)out[to+c]+=data[from+c]/(step*step)
  }
  return out
}
// What the walls throw back of the beam at an hour, small.
export function indirect(hour){
  mode.value=0
  shine(1,0,hour)
  lit.bodyLight.value.setScalar(0)
  return bytes(shrink(shot(true),8))
}
// Share of the beam that reaches every pixel at an hour, 0..255.
export function share(hour){
  room.draw(hour)
  lit.bodyLight.value.setScalar(1)
  mode.value=2
  const data=shot(true,flat),out=new Uint8Array(width*height)
  mode.value=0
  for(let i=0;i<out.length;i++)out[i]=data[i*4]
  return out
}
// Exposure of the eye for every tenth of an hour.
export function exposures(){
  const out=[]
  for(let i=-10;i<=240;i++){light.daytime((i+240)%240/10);if(i>=0)out.push(light.exposure.value)}
  light.daytime(12)
  return out
}
const screen=new T.Mesh(new T.PlaneGeometry(2,2)),stage=new T.Scene().add(screen),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
screen.frustumCulled=false
function sheet(material,into){
  screen.material=material
  renderer.setRenderTarget(into)
  renderer.render(stage,ortho)
  const data=new Float32Array(into.width*into.height*4)
  renderer.readRenderTargetPixels(into,0,0,into.width,into.height,data)
  return data
}
const small=Array.from({length:2},()=>new T.WebGLRenderTarget(480,270,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter}))
let haze
// Light of the air for a haze of 1: of the beam at an hour, or of the sky.
export function mist(hour){
  if(hour!==null)room.draw(hour)
  const {uniforms}=air
  haze??=new T.ShaderMaterial({uniforms,vertexShader:air.vertexShader,depthTest:false,depthWrite:false,
    // The drifting clouds are added at run time.
    fragmentShader:air.fragmentShader.replace('float puff(vec3 p){',()=>'float puff(vec3 p){return .5;')})
  lit.bodyLight.value.setScalar(hour===null?0:1)
  lit.skyHole.value.setScalar(hour===null?1:0)
  uniforms.haze.value=uniforms.shaft.value=1
  let data
  for(let i=0;i<32;i++){
    uniforms.turn.value=(i*.61803398875)%1
    uniforms.keep.value=i/(i+1)
    uniforms.past.value=small[1].texture
    data=sheet(haze,small[0])
    small.reverse()
  }
  return bytes(Float32Array.from({length:480*270},(_,i)=>data[i*4]))
}
export function depth(){
  const into=new T.WebGLRenderTarget(1280,720,{type:T.FloatType})
  const data=sheet(new T.ShaderMaterial({uniforms:{map:air.uniforms.depthMap},vertexShader:air.vertexShader,depthTest:false,depthWrite:false,
    fragmentShader:'uniform highp sampler2D map;varying vec2 st;void main(){gl_FragColor=vec4(12./(60.-texture2D(map,st).r*59.8));}'}),into)
  return bytes(Float32Array.from({length:1280*720},(_,i)=>data[i*4]))
}
export function piece(bytes,from,size){
  let text=''
  const part=bytes.subarray(from,from+size)
  for(let i=0;i<part.length;i+=32768)text+=String.fromCharCode(...part.subarray(i,i+32768))
  return btoa(text)
}
