import * as T from '../../../../libs/three/three.module.min.js'
import {observer} from './camera.js'
import {lighting} from './lighting.js'
import {ocean} from './ocean.js'
import {reefLife} from './fish.js'
import {colonies} from './corals.js'
import {plantReef} from './reef.js'
import {particles} from './particles.js'
import {detail} from './detail.js'

// The three-dimensional reef.
async function build(canvas,settings,context){
  let seed=35739
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const renderer=new T.WebGLRenderer({canvas,context})
  const scene=new T.Scene(),eye=observer(settings),uniforms={t:{value:0},shadows:{value:[new T.Vector3(),new T.Vector3()]}}
  const light=lighting(renderer,scene,eye.camera,uniforms)
  const water=await ocean(scene,uniforms)
  const {obstacles,refine:reef}=await plantReef(scene,uniforms,random)
  const anemones=colonies(scene,uniforms,random,obstacles)
  const {move,refine:shoals}=reefLife(scene,uniforms,random,obstacles)
  const motes=particles(scene,uniforms,random)
  let level
  return {
    levels:detail.length,
    refine(index){
      const next=detail[index]
      if(next!==level)for(const part of [water,reef,anemones,shoals,motes])part(next)
      level=next
      eye.resize();light.resize(level)
    },
    step(t,dt){uniforms.t.value=t;eye.update(t,dt);move(t,dt)},
    draw:light.draw,
    dispose(){eye.dispose();renderer.dispose()}
  }
}
globalThis.oceanVersions={...globalThis.oceanVersions,'3d':build}
