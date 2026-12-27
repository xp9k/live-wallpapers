import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial} from './shared.js'
import {unpack} from './models.js'
import facts from '../assets/models/fish.json'
import bytes from '../assets/models/fish.bin'
import skinImage from '../assets/textures/fish-skin.webp'
import bodyImage from '../assets/textures/fish-body.webp'
import vertex from '../shaders/fish.vert'
import fragment from '../shaders/fish.frag'

// Bodies of the fish: one mesh per species and grade of detail, every fish is an instance of it.
export const names=facts.map(one=>one.name)
// How a body bends when it swims: waves along it, sway of the head, of the middle, of the tail.
const gaits={butterfly:[.8,.012,-.05,.1],anthias:[1,.018,-.08,.15],male:[1,.018,-.08,.15],chromis:[.95,.015,-.06,.13],clown:[1.05,.03,-.09,.17],tang:[.75,.008,-.04,.09],
  idol:[.75,.008,-.04,.09],parrot:[.8,.012,-.05,.11],sergeant:[.9,.014,-.06,.12],wrasse:[1.1,.016,-.07,.14],fusilier:[1.05,.016,-.08,.145]}

async function pixels(url){
  const image=new Image()
  image.src=url
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
  const context=canvas.getContext('2d',{willReadFrequently:true})
  context.drawImage(image,0,0)
  return context.getImageData(0,0,canvas.width,canvas.height).data
}
// Colour with the opacity of the fins, and slopes of the relief with the silver of the skin.
async function skins(){
  const [colour,body]=await Promise.all([pixels(skinImage),pixels(bodyImage)]),n=names.length,w=512,h=256,relief=new Uint8Array(w*h*n*4)
  for(let j=0;j<h*n;j++)for(let i=0;i<w;i++){
    // The picture is three wide: relief, opacity, shine. It stands on its head: rows go down.
    const at=(x,y)=>body[((Math.min(h-1,Math.max(0,y))+j-j%h)*w*3+Math.min(w-1,Math.max(0,x)))*4],y=j%h,o=(j*w+i)*4
    relief[o]=128+Math.max(-127,Math.min(127,(at(i+1,y)-at(i-1,y))*.9))
    relief[o+1]=128+Math.max(-127,Math.min(127,(at(i,y-1)-at(i,y+1))*.9))
    relief[o+2]=body[(j*w*3+i+2*w)*4]
    const open=body[(j*w*3+i+w)*4],below=body[(Math.min(h*n-1,j+1)*w*3+i+w)*4],right=body[(j*w*3+Math.min(w-1,i+1)+w)*4]
    colour[(2*j*2*w+2*i)*4+3]=open
    colour[(2*j*2*w+2*i+1)*4+3]=(open+right)/2
    colour[((2*j+1)*2*w+2*i)*4+3]=y<h-1?(open+below)/2:open
    colour[((2*j+1)*2*w+2*i+1)*4+3]=y<h-1?(right+below)/2:right
  }
  const array=(data,width,height,space)=>{
    const map=new T.DataArrayTexture(data,width,height,n)
    map.format=T.RGBAFormat
    map.colorSpace=space
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.anisotropy=4
    map.generateMipmaps=map.needsUpdate=true
    return map
  }
  return [array(new Uint8Array(colour.buffer),2*w,2*h,T.SRGBColorSpace),array(relief,w,h,T.NoColorSpace)]
}
// Numbers of a fish for the video card: place and size; yaw, pitch, roll and bend of the body; phase and
// strength of the tail, opening and phase of the breast fins; tint, brightness, stroke of the breast fins, folded fins.
const stride=16
export async function bodies({shadow}){
  const [skin,relief]=await skins(),meshes=unpack(bytes),object=new T.Group(),species=[],shared={skinMap:{value:skin},reliefMap:{value:relief}}
  facts.forEach(({name,low,size,arm},layer)=>{
    const uniforms={...shared,frame:{value:new T.Vector4(...low,...size)},arm:{value:new T.Vector4(...arm,layer)},gait:{value:new T.Vector4(...gaits[name])},solid:{value:0}}
    const skinOf=material({vertex,fragment,uniforms,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor})
    const cast=castMaterial({vertex,uniforms:{...uniforms,solid:{value:1}}})
    species.push([0,1,2].map(grade=>{
      const geometry=new T.InstancedBufferGeometry().copy(meshes[name+grade]),mesh=new T.Mesh(geometry,skinOf)
      geometry.instanceCount=0
      mesh.frustumCulled=false
      // After the open water: the thin fins let it through.
      mesh.renderOrder=6
      shadow.cast(mesh,cast)
      object.add(mesh)
      return {mesh,geometry,data:null,buffer:null,count:0}
    }))
  })
  function room(one,count){
    if(one.data&&one.data.length>=count*stride)return
    one.data=new Float32Array(Math.max(4,count)*stride)
    one.buffer=new T.InstancedInterleavedBuffer(one.data,stride,1)
    one.buffer.setUsage(T.DynamicDrawUsage)
    for(const [k,key] of ['place','turn','swim','look'].entries())one.geometry.setAttribute(key,new T.InterleavedBufferAttribute(one.buffer,4,k*4))
  }
  return {object,
    // Room for so many fish of every species in every grade.
    reserve(counts){counts.forEach((count,k)=>species[k].forEach(one=>{one.geometry.dispose();room(one,count)}))},
    begin(){for(const all of species)for(const one of all)one.count=0},
    // Where the numbers of the next fish go.
    next(kind,grade){const one=species[kind][grade];return {data:one.data,at:stride*one.count++}},
    end(){for(const all of species)for(const one of all){
      one.geometry.instanceCount=one.count
      one.mesh.visible=one.count>0
      if(!one.count)continue
      one.buffer.clearUpdateRanges()
      one.buffer.addUpdateRange(0,one.count*stride)
      one.buffer.needsUpdate=true
    }},
    hide(){for(const all of species)for(const one of all){one.geometry.instanceCount=0;one.mesh.visible=false}},
    dispose(){skin.dispose();relief.dispose();for(const all of species)for(const {mesh,geometry} of all){geometry.dispose();mesh.material.dispose()}}
  }
}
