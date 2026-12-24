import * as T from '../../../../libs/three/three.module.min.js'
import {shoals} from './shoals.js'
import {anatomy} from '../assets/models/reef-fish.js'
import swim from '../shaders/fish.vert'
import scales from '../shaders/scales.glsl'

function shoal(scene,uniforms,{species,count,far,poses,swim:strokes}){
  const animation=new T.InstancedBufferAttribute(strokes,3)
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:species===2?.22:.39,metalness:species===2?.46:.09,
    defines:{SPECIES:species}})
  material.onBeforeCompile=shader=>{
    shader.uniforms.flux=uniforms.flux
    shader.vertexShader=swim+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=animateFish(position);')
    shader.fragmentShader=scales+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=pigment();')
      .replace('#include <opaque_fragment>','outgoingLight=submerged(outgoingLight);\n#include <opaque_fragment>')
  }
  const mesh=new T.InstancedMesh(undefined,material,count)
  mesh.instanceMatrix=new T.InstancedBufferAttribute(poses,16)
  mesh.frustumCulled=false
  scene.add(mesh)
  function refine(level){
    mesh.geometry.dispose()
    mesh.geometry=anatomy(species,far?2:level.fish).setAttribute('swim',animation)
  }
  return {mesh,animation,refine}
}
export function reefLife(scene,uniforms,rand,obstacles){
  const {groups,shadows,move}=shoals(rand,obstacles)
  const batches=groups.map(group=>shoal(scene,uniforms,group))
  return {
    move(t,dt){
      move(t,dt)
      shadows.forEach((p,i)=>uniforms.shadows.value[i].copy(p))
      for(const {mesh,animation} of batches)mesh.instanceMatrix.needsUpdate=animation.needsUpdate=true
    },
    refine(level){for(const batch of batches)batch.refine(level)}
  }
}
