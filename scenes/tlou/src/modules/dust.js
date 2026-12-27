import * as T from '../../../../build/libs/three/three.module.min.js'
import {daylight} from './surface.js'
import {view} from './layout.js'
import vertexShader from '../shaders/dust.vert'
import fragmentShader from '../shaders/dust.frag'

const POOL=1720, usual=1.4
// Dust floats with the air of the room, sinks slowly and shines only where light meets it.
export async function dust({wind,settings,light,random}){
  const mote=new T.InstancedBufferAttribute(new Float32Array(POOL*4),4).setUsage(T.DynamicDrawUsage)
  const bright=new T.InstancedBufferAttribute(new Float32Array(POOL),1).setUsage(T.DynamicDrawUsage)
  const quad=new T.PlaneGeometry(2,2),geometry=new T.InstancedBufferGeometry()
  geometry.index=quad.index
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('mote',mote).setAttribute('bright',bright)
  const lampTint={value:new T.Vector3()},airTint={value:new T.Vector3()}
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{shadowDepth:daylight.shadowDepth,screenPixel:daylight.screenPixel,toShadow:{value:light.lamp.shadow.matrix},
      toLamp:{value:light.toLamp},lampTint,airTint}})
  const object=new T.Mesh(geometry,material)
  object.frustumCulled=false
  object.renderOrder=10
  const age=new Float32Array(POOL),life=new Float32Array(POOL),turn=new Float32Array(POOL)
  const at=mote.array,air=new T.Vector3(),ray=new T.Vector3(),up=new T.Vector3(0,1,0)
  // A mote appears unseen somewhere in the view, between the lens and just behind the casement.
  function born(i){
    ray.set((random()*1.1-.55)*view.width,view.horizon-(random()*1.1-.05)*view.height,-view.focal).divideScalar(view.focal).applyAxisAngle(up,-view.yaw)
    const reach=(view.eye[2]+.15)/-ray.z, far=.35+(reach-.35)*Math.sqrt(random())
    for(let k=0;k<3;k++)at[i*4+k]=view.eye[k]+ray.getComponent(k)*far
    at[i*4+3]=.00012+.0005*random()**4
    age[i]=0;life[i]=14+16*random();turn[i]=random()*6.28
  }
  for(let i=0;i<POOL;i++){born(i);age[i]=random()*life[i]}
  function update(t,dt){
    for(let i=0;i<POOL;i++){
      if((age[i]+=dt)>life[i])born(i)
      const k=i*4,x=at[k],y=at[k+1],z=at[k+2],size=at[k+3]/.0006
      // The draught from the casement loses itself in the room; small eddies stay everywhere.
      wind(x,y,z,air).multiplyScalar(.075/(1+.5*Math.max(0,z)))
      at[k]+=dt*(air.x+.011*Math.sin(y*7.3+z*4.1+t*.21))
      at[k+1]+=dt*(air.y+.009*Math.sin(x*6.1-z*5.3+t*.17)-.004-.012*size*size)
      at[k+2]+=dt*(air.z+.011*Math.sin(x*4.7+y*6.9-t*.19))
      const fade=Math.min(1,age[i]/3,(life[i]-age[i])/3)
      bright.array[i]=fade*fade*(3-2*fade)*(.75+.25*Math.sin(t*(.6+turn[i]*.3)+turn[i]))
    }
    mote.needsUpdate=bright.needsUpdate=true
  }
  let motes=0
  return {object,update,
    refine(level){motes=level.motes},
    draw(){
      geometry.instanceCount=Math.min(POOL,Math.round(motes*settings.dust/usual))
      object.visible=geometry.instanceCount>0
      const {color,intensity}=light.lamp
      lampTint.value.set(color.r,color.g,color.b).multiplyScalar(intensity)
      airTint.value.copy(daylight.skyTint.value).multiplyScalar(.01)
    }}
}
