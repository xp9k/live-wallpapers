// A plain hollow with a hole, to look at the light without the real rock: --parts=vault,...
import * as T from '../../../../build/libs/three/three.module.min.js'
import {skylight} from '../../src/modules/layout.js'
import {surface} from '../../src/modules/surface.js'
export async function vault(){
  const object=new T.Group(),{center:[x,y,z],radius:[a,b],throat}=skylight
  const add=(geometry,color,roughness=.8)=>{const m=new T.Mesh(geometry,surface({color,roughness,side:T.DoubleSide}));m.castShadow=m.receiveShadow=true;object.add(m);return m}
  add(new T.PlaneGeometry(11,16),0x7a6650).rotateX(-Math.PI/2).position.set(0,0,-4)
  const roof=new T.Shape([[-5.5,-4],[5.5,-4],[5.5,12],[-5.5,12]].map(p=>new T.Vector2(...p))),hole=new T.Path()
  hole.absellipse(x,-z,a,b,0,Math.PI*2);roof.holes.push(hole)
  const slab=add(new T.ExtrudeGeometry(roof,{depth:throat,bevelEnabled:false,curveSegments:40}),0x6b5a48)
  slab.rotation.x=-Math.PI/2;slab.position.y=y-throat/2
  add(new T.PlaneGeometry(11,5),0x6b5a48,.4).position.set(0,2.4,-11.9)
  add(new T.PlaneGeometry(16,5),0x6b5a48).rotateY(Math.PI/2).position.set(-4.6,2.4,-4)
  add(new T.PlaneGeometry(16,5),0x6b5a48).rotateY(-Math.PI/2).position.set(4.6,2.4,-4)
  const ball=add(new T.SphereGeometry(.45,48,32),0xb0a898,.25);ball.position.set(.4,.45,-7.6)
  return {object}
}
