import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,pass} from './shared.js'
import {breakerField} from './breaker.js'
import flight from '../shaders/surf.spray.frag'
import vertex from '../shaders/spray.vert'
import fragment from '../shaders/spray.frag'

// The water that a breaking wave throws up: torn sheets, drops and mist, twelve on a twig. The video card keeps the place
// and the speed of each in two small pictures. make: a pass that knows the tank, see surf.js.
const levels={eco:[64,54],high:[96,108],ultra:[128,156]}
// The shore between these places is seen, world x.
const shore=[-21,42]

export function spray({renderer,make}){
  const plain={type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,count:2}
  const seen={spraySpot:{value:null},spraySpeed:{value:null},sprayPixel:{value:.001}}
  const fly=make(breakerField.glsl+flight,{...breakerField.uniforms,spraySpot:seen.spraySpot,spraySpeed:seen.spraySpeed,sprayShore:{value:new T.Vector2(...shore)}})
  const look=material({vertex,fragment,uniforms:seen,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const card=new T.InstancedBufferGeometry()
  card.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3))
  card.setIndex([0,1,2,0,2,3])
  const object=new T.Mesh(card,look)
  object.frustumCulled=false
  object.renderOrder=12
  let now,next
  function show(){[seen.spraySpot.value,seen.spraySpeed.value]=now.textures}
  // The fourth number of a place is its time left: nothing flies while it is 0.
  function clear(){
    const before=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(now)
    renderer.clear()
    renderer.setRenderTarget(before)
    renderer.setClearAlpha(alpha)
    show()
  }
  return {object,clear,
    refine(name){
      const [w,h]=levels[name]
      if(now?.width===w&&now.height===h)return
      now?.dispose();next?.dispose();
      [now,next]=[0,1].map(()=>new T.WebGLRenderTarget(w,h,plain))
      card.instanceCount=w*h
      clear()
    },
    // Share of the picture that a pixel is high.
    resize(w,h){seen.sprayPixel.value=1/h},
    // After every step of the tank, whose pictures are still in place.
    step(){
      pass(renderer,fly,next);
      [now,next]=[next,now]
      show()
    },
    dispose(){for(const one of [now,next,fly,look,card])one?.dispose()}}
}
