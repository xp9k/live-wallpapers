import * as T from '../../../../build/libs/three/three.module.min.js'
import {view} from './layout.js'
import {ranges} from './settings.js'
import lens from '../shaders/garden.lens.glsl'
import vertexShader from '../shaders/firefly.vert'
import fragmentShader from '../shaders/firefly.frag'

const {PI,cos,sin,min,max,exp,hypot}=Math
const smooth=(a,b,x)=>{const k=max(0,min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
// Glow of one flash: up in a fifth of a second, a short steady light, a slow fade.
const flash=(age,hold,fade)=>age<0?0:smooth(0,.2,age)*(age<.2+hold?1:exp(-(age-.2-hold)/fade))

// Fireflies over the grass behind the window. Each one flies, rests and signals on its own.
export async function fireflies(world){
  const {settings,random,wind,phase}=world,most=ranges.fireflies[1]
  const roll=(a=1,b=0)=>b+(a-b)*random()
  const swarm=Array.from({length:most},(_,i)=>{
    // Home is somewhere in the view through the panes, .6 to 6 metres behind the window.
    const distance=3.5+5.6*((i*.618+.3)%1)**1.4,side=(roll(2860,1930)-view.width/2)/view.focal*distance
    const c=cos(view.yaw),s=sin(view.yaw),y=view.eye[1]-(roll(1420,420)-view.horizon)/view.focal*distance
    const home=[view.eye[0]+c*side+s*distance,y,view.eye[2]+s*side-c*distance]
    const at=home.map(value=>value+roll(.3,-.3))
    return {home,at,was:[...at],heading:roll(2*PI),turn:0,climb:0,speed:.1,haste:.1,errand:roll(2),
      pause:roll(6.8,3.2),hold:roll(.5,.15),fade:roll(.8,.42),bright:roll(1,.55),age:-roll(6)}
  })
  const plane=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry()
  geometry.index=plane.index
  geometry.setAttribute('position',plane.attributes.position)
  const spots=new T.InstancedBufferAttribute(new Float32Array(most*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('spot',spots)
  geometry.setAttribute('kind',new T.InstancedBufferAttribute(Float32Array.from({length:most*2},(_,i)=>i%2?roll():roll(.0034,.0022)),2))
  const object=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader:lens+vertexShader,fragmentShader,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true}))
  object.frustumCulled=false
  object.renderOrder=-40
  // The flight runs at half pace, the signals keep their own time.
  const gale={},step=1/60,glide=step*.5
  function fly(bug){
    for(let k=0;k<3;k++)bug.was[k]=bug.at[k]
    // A new errand every few seconds: hurry, stroll or hover.
    if((bug.errand-=glide)<0){bug.errand=roll(3.2,.8);bug.haste=random()<.3?roll(.07,.02):roll(.42,.12)}
    bug.speed+=(bug.haste-bug.speed)*glide*1.6
    bug.turn+=(roll(9,-9)-bug.turn*1.1)*glide*3
    // Far from home the way bends back.
    const [x,y,z]=bug.home,dx=x-bug.at[0],dy=y-bug.at[1],dz=z-bug.at[2],away=hypot(dx,dz)
    const back=dx*-sin(bug.heading)+dz*cos(bug.heading)
    bug.heading+=(bug.turn+smooth(.25,.9,away)*back/(away+.01)*2.6)*glide
    // They signal while they rise and sink again in the dark.
    const lit=bug.age>=0&&bug.age<.7
    bug.climb+=((lit?.16:-.035)+.35*dy+roll(1.4,-1.4)-bug.climb)*glide*2.2
    wind(...bug.at,gale)
    bug.at[0]+=(cos(bug.heading)*bug.speed+gale.x*.05)*glide
    bug.at[1]+=bug.climb*glide
    bug.at[2]=min(-.55,bug.at[2]+(sin(bug.heading)*bug.speed+gale.z*.05)*glide)
    if((bug.age+=step)>bug.pause)bug.age=-roll(1.2)
  }
  let rest=0
  return {object,
    update(t,dt){
      for(rest+=dt;rest>=step;rest-=step)swarm.forEach(fly)
    },
    draw(){
      const [,,twilight,night]=phase.value.toArray(),dark=smooth(.45,.95,min(1,twilight*.7+night))
      geometry.instanceCount=settings.fireflies
      object.visible=dark>0&&settings.fireflies>0
      if(!object.visible)return
      // Drawn between the last two steps: the screen has its own rhythm.
      const part=rest/step,between=({was,at},k)=>was[k]+(at[k]-was[k])*part
      swarm.forEach((bug,i)=>spots.setXYZW(i,between(bug,0),between(bug,1),between(bug,2),dark*bug.bright*flash(bug.age,bug.hold,bug.fade)))
      spots.needsUpdate=true
    }}
}
