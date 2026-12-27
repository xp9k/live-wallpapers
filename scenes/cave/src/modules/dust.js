import * as T from '../../../../build/libs/three/three.module.min.js'
import {hole} from './heavens.js'
import {lit} from './surface.js'
import beam from '../shaders/beam.glsl'
import vertex from '../shaders/dust.vert'
import fragment from '../shaders/dust.frag'

const most=2600,period=1200
// Motes in the air round the beam. They are seen only where sun or moon falls on them; the
// vertex shader looks into the depth map of the beam, so a mote in the shade is not drawn at all.
export async function dust(world){
  const {random,settings,light}=world
  const place=new Float32Array(most*3),trait=new Float32Array(most*4)
  for(let i=0;i<most;i++){
    place.set([random(),random(),random()],i*3)
    // Size, brightness, two phases. Most are fine, a few are fibres and flakes.
    trait.set([.35+.65*Math.pow(random(),3),.4+.6*random(),random(),random()],i*4)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(place,3))
  geometry.setAttribute('trait',new T.BufferAttribute(trait,4))
  const time={value:0},pixels={value:1000}
  const material=new T.ShaderMaterial({uniforms:{...lit,time,pixels,hole:{value:new T.Vector3(...hole.at)}},
    vertexShader:beam+vertex,fragmentShader:fragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const object=new T.Points(geometry,material)
  object.frustumCulled=false
  object.renderOrder=19
  let motes=1100
  const size=new T.Vector2()
  return {object,
    update(t){time.value=t%period;light.time=t},
    refine(level){motes=level.motes},
    draw(){
      world.renderer.getDrawingBufferSize(size)
      pixels.value=size.y*world.camera.projectionMatrix.elements[5]*.5
      geometry.setDrawRange(0,Math.min(most,Math.round(motes*settings.dust)))
      object.visible=settings.dust>0&&lit.bodyLight.value.y>1e-4
    }}
}
