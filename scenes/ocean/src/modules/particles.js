import * as T from '../../../../libs/three/three.module.min.js'
import vertexShader from '../shaders/particles.vert'
import fragmentShader from '../shaders/particles.frag'
import {specks} from './specks.js'
export function particles(scene,uniforms,rand){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  geometry.setAttribute('origin',new T.InstancedBufferAttribute(specks(rand),4))
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,fragmentShader,vertexShader})
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  scene.add(mesh)
  return level=>{geometry.instanceCount=level.motes}
}
