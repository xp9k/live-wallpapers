// Runs in a page of bake.cjs: what the 2.5D picture takes from the three-dimensional reef.
// Every coral becomes a card: its colour in full sun, the share of the sun in it, and how
// strongly it answers to the caustics. The light of an hour is put together at run time.
import * as T from '../../../../libs/three/three.module.min.js'
import {observer} from '../../src/modules/camera.js'
import {lighting} from '../../src/modules/lighting.js'
import {ocean} from '../../src/modules/ocean.js'
import {colonies} from '../../src/modules/corals.js'
import {plantReef} from '../../src/modules/reef.js'
import {detail} from '../../src/modules/detail.js'
import {settings} from '../../src/modules/settings.js'
import {anatomy} from '../../src/assets/models/reef-fish.js'

// Pixels for one unit of the view, a metre away. The rim is what the moving eye may uncover.
export const density=1500,half=[.8,.56]
// Tentacles in the colonies of corals.js.
const spots=[76,128,91,72,59]
let renderer,scene,camera,uniforms,things,floor,ledges,crowns,far,thickets,tentacles,obstacles,sun,sky
const flux=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType)

export async function open(){
  let seed=35739
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  renderer=new T.WebGLRenderer({canvas:document.createElement('canvas'),alpha:true})
  renderer.debug.onShaderError=(gl,program,...shaders)=>{throw new Error(shaders.map(s=>gl.getShaderInfoLog(s)).join('\n'))}
  renderer.getContext().getExtension('EXT_color_buffer_float')
  scene=new T.Scene()
  uniforms={t:{value:0},shadows:{value:[new T.Vector3(0,99,0),new T.Vector3(0,99,0)]}}
  camera=observer(settings).camera
  lighting(renderer,scene,camera,uniforms)
  ;[sky,sun]=scene.children
  const refine=[await ocean(scene,uniforms)]
  const planted=await plantReef(scene,uniforms,random)
  obstacles=planted.obstacles
  refine.push(planted.refine)
  refine.push(colonies(scene,uniforms,random,obstacles))
  for(const part of refine)part(detail.at(-1))
  const [,,ground,,a,b,c,...rest]=scene.children
  floor=ground;ledges=[a,b,c];[crowns,far,thickets,tentacles]=rest
  if(rest.length!==4||[crowns,far,thickets].map(mesh=>mesh.count).join()!=='24,64,14')throw new Error('The reef has changed: '+scene.children.length)
  // The corals stand upright. The 2.5D version bends them itself.
  const still=crowns.material.vertexShader.replace('float bend=height*height*','float bend=0.*')
  if(still===crowns.material.vertexShader)throw new Error('No bend in colony.vert')
  crowns.material.vertexShader=still
  uniforms.flux.value=flux
  scene.children[3].visible=false
  tentacles.material.depthWrite=true
  things=[]
  ledges.forEach((mesh,i)=>things.push({mesh,name:'ledge-'+i}))
  for(const [mesh,name] of [[crowns,'crown'],[far,'far'],[thickets,'thicket']]){
    mesh.frustumCulled=false
    mesh.userData.own=mesh.instanceMatrix.array.slice()
    for(let i=0;i<mesh.count;i++)things.push({mesh,i,name:name+'-'+i})
  }
  tentacles.userData.own=tentacles.instanceMatrix.array.slice()
  spots.reduce((from,count,i)=>{
    things.push({mesh:tentacles,from,count,name:'anemone-'+i})
    return from+count
  },0)
  if(tentacles.count!==spots.reduce((a,b)=>a+b))throw new Error('Other anemones')
  for(const thing of things){
    if(thing.i===undefined)continue
    const m=thing.mesh.userData.own.subarray(thing.i*16,thing.i*16+16)
    thing.d=-m[14]
    if(thing.mesh===thickets)continue
    const v=thing.mesh.geometry.attributes.variety.array.subarray(thing.i*4,thing.i*4+4)
    Object.assign(thing,{species:v[0],shear:v[2],seed:v[3],at:[m[12],m[13]],size:[m[0],m[5],m[10]]})
  }
  return {obstacles,contact:[...uniforms.contact.value.image.data],density,half,
    fish:[1,3,4,3].map((size,species)=>{
      const g=anatomy(species,size),take=name=>[...g.attributes[name].array]
      return {position:take('position'),normal:take('normal'),uv:take('uv'),part:take('part'),index:[...g.index.array]}
    })}
}
// Leaves only these things in the scene.
function only(list,ground=false){
  const keep=new Set(list)
  floor.visible=ground
  for(const mesh of [...ledges,crowns,far,thickets,tentacles])mesh.visible=false
  for(const mesh of [crowns,far,thickets,tentacles])mesh.instanceMatrix.array.fill(0)
  for(const {mesh,i,from=i,count=1} of things.filter(thing=>keep.has(thing))){
    mesh.visible=true
    if(from===undefined)continue
    mesh.instanceMatrix.array.set(mesh.userData.own.subarray(from*16,(from+count)*16),from*16)
    mesh.instanceMatrix.needsUpdate=true
  }
}
function shine(direct,caustic){
  uniforms.cycle.value.set(1,0,0,0)
  uniforms.sunTint.value.set(1,1,1)
  uniforms.sourceAngle.value.set(0,.5)
  uniforms.direct.value=direct
  sun.position.set(0,9,2);sun.color.setRGB(1,1,1);sun.intensity=2.65*direct
  sky.intensity=2.1
  flux.image.data.fill(caustic);flux.needsUpdate=true
}
// rect: left, bottom, right, top of the view a metre away.
function look([x0,y0,x1,y1]){
  const n=.1
  camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld()
  camera.projectionMatrix.makePerspective(x0*n,x1*n,y1*n,y0*n,n,40)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
const painted=()=>[floor,...ledges,crowns,thickets,tentacles].map(mesh=>mesh.material)
// The things alone, cut by what hides them. Rows start at the bottom.
function shot(list,hidden,rect,width,height,samples=4){
  const target=new T.WebGLRenderTarget(width,height,{type:T.FloatType,samples})
  look(rect)
  renderer.setRenderTarget(target)
  renderer.setClearColor(0,0)
  renderer.autoClear=false
  renderer.clear()
  if(hidden){
    for(const material of painted())material.colorWrite=false
    only(hidden,true)
    renderer.render(scene,camera)
    for(const material of painted())material.colorWrite=true
  }
  only(list)
  renderer.render(scene,camera)
  const data=new Float32Array(width*height*4)
  renderer.readRenderTargetPixels(target,0,0,width,height,data)
  target.dispose()
  return data
}
const screen=new T.Mesh(new T.PlaneGeometry(2,2)),stage=new T.Scene().add(screen),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
screen.frustumCulled=false
function depths(list,rect,width,height){
  const target=new T.WebGLRenderTarget(width,height,{type:T.FloatType,depthTexture:new T.DepthTexture(width,height,T.FloatType)})
  const flat=new T.WebGLRenderTarget(width,height,{type:T.FloatType})
  look(rect);only(list)
  renderer.autoClear=true
  renderer.setRenderTarget(target)
  renderer.render(scene,camera)
  screen.material=new T.ShaderMaterial({uniforms:{map:{value:target.depthTexture}},depthTest:false,vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 st;uniform highp sampler2D map;void main(){gl_FragColor=vec4(4./(40.-texture2D(map,st).r*39.9));}'})
  renderer.setRenderTarget(flat)
  renderer.render(stage,ortho)
  const data=new Float32Array(width*height*4)
  renderer.readRenderTargetPixels(flat,0,0,width,height,data)
  target.depthTexture.dispose();target.dispose();flat.dispose()
  return Float32Array.from({length:width*height},(_,i)=>data[i*4])
}
// Cards from the back to the front. Small distant corals share a card with their neighbours.
let cards
export function plan(){
  shine(1,0)
  const groups=things.filter(({name})=>!name.startsWith('far')).map(thing=>[thing])
  for(const side of [0,32]){
    const row=things.filter(({name})=>name.startsWith('far')).slice(side,side+32).sort((a,b)=>b.d-a.d)
    for(let i=0;i<32;i+=8)groups.push(row.slice(i,i+8))
  }
  // One pixel of this mask is four by four of the cards.
  const [w,h]=half.map(v=>Math.round(v*density/2)),all=[-half[0],-half[1],...half]
  cards=[]
  for(const list of groups){
    const z=depths(list,all,w,h)
    let x0=w,y0=h,x1=-1,y1=-1,sum=0,n=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const d=z[y*w+x]
      if(d>39)continue
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sum+=d;n++
    }
    if(!n)continue
    const box=[Math.max(0,x0-1),Math.max(0,y0-1),Math.min(w,x1+2),Math.min(h,y1+2)].map(v=>v*4)
    cards.push({list,box,d:sum/n})
  }
  cards.sort((a,b)=>b.d-a.d)
  return cards.map(({list,box,d})=>({names:list.map(({name})=>name),box,d,thing:list.length===1&&list[0].species!==undefined?(({species,shear,seed,at,size,d})=>({species,shear,seed,at,size,d}))(list[0]):null}))
}
// The mean of two by two pixels.
function shrink(data,w,h){
  const out=new Float32Array(w*h/4*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<4;c++)out[((y>>1)*(w>>1)+(x>>1))*4+c]+=data[(y*w+x)*4+c]/4
  return out
}
// part: 0 in the sun, 1 without the sun, 2 with caustics, 3 distance.
export function card(k,part){
  const {list,box}=cards[k],[x0,y0,x1,y1]=box,w=x1-x0,h=y1-y0
  // Counted from the left bottom of the whole view.
  const rect=[x0/density-half[0],y0/density-half[1],x1/density-half[0],y1/density-half[1]]
  if(part===3)return new Uint8Array(depths(list,rect,w,h).buffer)
  shine(part===1?0:1,part===2?.3:0)
  // Cards that are drawn earlier but stand nearer cut this one.
  const hidden=cards.slice(0,k).flatMap(card=>card.list)
  return new Uint8Array(shrink(shot(list,hidden,rect,w*2,h*2),w*2,h*2).buffer)
}
export function piece(bytes,from,size){
  let text=''
  const part=bytes.subarray(from,from+size)
  for(let i=0;i<part.length;i+=32768)text+=String.fromCharCode(...part.subarray(i,i+32768))
  return btoa(text)
}
