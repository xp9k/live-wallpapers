import {Group} from '../../../../build/libs/three/three.module.min.js'
import {common,uniforms} from './shared.js'
import {rain as falling} from './rain.js'

// Rain, splashes and lightning of the three-dimensional shore: they hide behind palm and waves.
export function rain(world){
  const {weather,deckLight,flash}=world,light=deckLight.clone()
  const own=falling({uniforms:uniforms(),ground:common+'float rainGround(vec2 q){return max(bed(q),surfAt(q).x);}\n',
    look:`precision highp float;
layout(location=0) out vec4 colour;
vec4 rainLook(vec3 light,float cover){return vec4(light,1.)*cover*.72;}
vec4 boltLook(vec3 light,float cover){return vec4(light,1.)*cover;}
`})
  const object=new Group()
  object.add(own.back,own.scene)
  return {object,
    // Programs that a sunny day does not need, see warm.js.
    spare:()=>own.looks.map(look=>[look,world.film.frame]),
    refine({name}){own.refine(name)},
    resize:own.resize,
    step(t,dt){own.step(weather,dt)},
    seek(t){own.seek(weather,t)},
    draw(){
      light.copy(deckLight).multiplyScalar(1.05-.3*weather.thick)
      light.x+=.21*flash.w;light.y+=.25*flash.w;light.z+=.3*flash.w
      own.draw(weather,world.time,light)
    },
    dispose:own.dispose}
}
