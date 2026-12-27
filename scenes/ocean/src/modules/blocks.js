import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,castMaterial} from './shared.js'

// Plain bodies in place of the corals, for work on the composition and the light only.
const colours={table:0xb59a5a,staghorn:0xc98a2c,cluster:0xb98aa8,boulder:0x9a8f5e,brain:0x8f9a5c,leaf:0xa88a63,tree:0xe05a72,fan:0xb3121c,whip:0xc9a24a,
  anemone:0xb9a06c,leather:0xb8a987,sponge:0x9a5a4c,tubes:0x8d6fb0,feather:0x3a2a22}
export const blocks=(...kinds)=>({shadow,spotsOf})=>{
  const spots=spotsOf(...kinds.length?kinds:Object.keys(colours)),geometry=new T.SphereGeometry(1,20,14)
  const vertex='varying vec3 at,facing,tint;void main(){vec4 p=instanceMatrix*vec4(position,1.);at=p.xyz;mat3 m=mat3(instanceMatrix);facing=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));tint=instanceColor;gl_Position=projectionMatrix*viewMatrix*p;}'
  const object=new T.InstancedMesh(geometry,material({vertex,fragment:'varying vec3 at,facing,tint;void main(){gl_FragColor=vec4(veil(lit(tint,at,normalize(facing),0.),at),1.);}'}),spots.length)
  const m=new T.Object3D()
  spots.forEach(({kind,x,y,z,r,h},i)=>{
    const flat=kind==='table'
    m.position.set(x,y+(flat?h*.88:h*.45),z)
    m.scale.set(r,flat?h*.13:h*.55,kind==='fan'?r*.12:r)
    m.updateMatrix()
    object.setMatrixAt(i,m.matrix)
    object.setColorAt(i,new T.Color(colours[kind]))
  })
  object.frustumCulled=false
  shadow.cast(object,castMaterial({vertex}))
  return {object}
}
