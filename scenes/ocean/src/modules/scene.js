import * as T from '../../../../libs/three/three.module.min.js'
import {observer} from './camera.js'
import {lighting} from './lighting.js'
import {ocean} from './ocean.js'
import {reefLife} from './fish.js'
import {colonies} from './corals.js'
import {plantReef} from './reef.js'
import {particles} from './particles.js'
import {detail,lighter} from './detail.js'

// The three-dimensional reef.
async function build(canvas,settings,context){
  let seed=35739
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const renderer=new T.WebGLRenderer({canvas,context})
  const scene=new T.Scene(),eye=observer(settings),uniforms={t:{value:0},shadows:{value:[new T.Vector3(),new T.Vector3()]}}
  const light=lighting(renderer,scene,eye.camera,uniforms,settings)
  const water=await ocean(scene,uniforms)
  const {obstacles,refine:reef}=await plantReef(scene,uniforms,random)
  const anemones=colonies(scene,uniforms,random,obstacles)
  const {move,refine:shoals}=reefLife(scene,uniforms,random,obstacles)
  const motes=particles(scene,uniforms,random)
  let level,sea,share=1
  return {
    levels:detail.length,
    // What a picture costs against one without the lighter settings, roughly.
    get share(){return share},
    refine(index){
      const next=detail[index],own=lighter(next,settings)
      if(next!==level)for(const part of [reef,anemones,shoals,motes])part(next)
      if(next!==level||own.sea!==sea)water(own)
      level=next;sea=own.sea
      eye.resize()
      const {part,fine}=light.resize(own)
      share=part**1.2*(fine&&next.samples&&!own.samples?.4:1)*(settings.water==='simple'?.93:1)
    },
    step(t,dt){uniforms.t.value=t;eye.update(t,dt);move(t,dt)},
    draw:light.draw,
    dispose(){eye.dispose();renderer.dispose()}
  }
}
globalThis.oceanVersions={...globalThis.oceanVersions,'3d':build}
