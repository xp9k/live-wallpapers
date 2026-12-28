import {WebGLRenderTarget,Scene,Mesh,Camera,PlaneGeometry,RawShaderMaterial,GLSL3,FloatType,HalfFloatType,NearestFilter,LinearFilter,Vector2,Vector3,Vector4} from '../../../../build/libs/three/three.module.min.js'
import {shore} from './layout.js'
import {airflow,period} from './wind.js'
import {swellGLSL} from './waves.js'
import vertexShader from '../shaders/picture.screen.vert'
import head from '../shaders/picture.surf.glsl'
import bedCode from '../shaders/picture.surf.bed.frag'
import waterCode from '../shaders/picture.surf.water.frag'
import foamCode from '../shaders/picture.surf.foam.frag'
import shapeCode from '../shaders/picture.surf.shape.frag'
import viewCode from '../shaders/picture.surf.view.frag'

// left, near edge, width and length of the water that is simulated, metres
const place=[-26,6.4,52,27.6]
// swell: how much of the waves of waves.js reaches this shore, turn: seconds a pattern of foam lives,
// history: seconds played before a picture out of nowhere
const swell=1.12,turn=6.4,history=26
// The foam moves this often in a second, the water some times faster.
const pace=30
// No crest is straight: one part comes earlier than another, and it is high here and low there.
export const uneven=`
float comesLate(float x,float t){return .55*sin(.23*x+.11*t+2.)+.35*sin(.51*x-.07*t);}
float comesHigh(float x,float t){return .95+.27*sin(.17*x+.23*t+1.)+.2*sin(.29*x-.31*t+4.);}
float comes(float x,float t){return comesHigh(x,t)*trainAt(x,t+comesLate(x,t));}
`
// The patterns of the foam are laid down anew earlier in one place than in another, never everywhere at once.
export const turned=`
float surfTurned(vec2 q){return .35*sin(q.x*.31+q.y*.23)+.3*sin(q.x*.13-q.y*.37+1.7)+.2*sin(q.x*.71+.4);}
`
// The surf: a small simulation that the shaders of the picture read. u: their uniforms.
export function tank(renderer,u){
  const own={surfWater:{value:null},surfGround:{value:null},surfFoam:{value:null},surfFlow:{value:null},surfUnder:{value:null},surfShape:{value:null},noiseMap:u.noiseMap,
    surfPlace:{value:new Vector4(...place)},surfCell:{value:new Vector2()},surfTime:{value:new Vector3()},surfPhase:{value:new Vector2()},surfDay:{value:0}}
  Object.assign(u,{surfPlace:own.surfPlace,surfFoam:{value:null},surfFlow:{value:null},surfMap:{value:null},surfView:{value:null},surfTurn:{value:new Vector2()}})
  const look=(fragment,world='')=>new RawShaderMaterial({glslVersion:GLSL3,vertexShader,fragmentShader:head+turned+world+fragment,
    uniforms:{...own,...shore.uniforms,...airflow.uniforms},defines:{SWELL:swell.toFixed(3)},depthTest:false,depthWrite:false})
  const looks={bed:look(bedCode,shore.glsl),water:look(waterCode,airflow.glsl+swellGLSL+uneven),foam:look(foamCode,airflow.glsl),shape:look(shapeCode),view:look(viewCode),
    still:look('out vec4 made;void main(){made=vec4(max(0.,-groundAt(ivec2(gl_FragCoord.xy))),0.,0.,0.);}')}
  const camera=new Camera(),scene=new Scene(),mesh=new Mesh(new PlaneGeometry(2,2),looks.bed)
  mesh.frustumCulled=false
  scene.add(mesh)
  function pass(material,target){
    mesh.material=material
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }
  const sharp={type:FloatType,minFilter:NearestFilter,magFilter:NearestFilter,depthBuffer:false}
  const soft={type:HalfFloatType,minFilter:LinearFilter,magFilter:LinearFilter,depthBuffer:false}
  let targets=[],ground,water,water2,foam,foam2,shape,view,rate,now=0,count=0,shown=false
  function use(){
    own.surfWater.value=water.texture
    own.surfGround.value=ground.texture;
    [own.surfFoam.value,own.surfFlow.value,own.surfUnder.value]=foam.textures
  }
  function step(){
    // Whole steps from the beginning of time: the same moment always finds the same water.
    count++
    const t=count/rate
    own.surfTime.value.set(t%period,1/rate,1/pace)
    use()
    pass(looks.water,water2);
    [water,water2]=[water2,water]
    shown=false
    if(count%(rate/pace))return
    own.surfPhase.value.set((t/turn%1+1)%1,((t-1/pace)/turn%1+1)%1)
    use()
    pass(looks.foam,foam2);
    [foam,foam2]=[foam2,foam]
  }
  const api={swell,seam:place[1]+place[3],shore:place[1]+.4,
    refine([columns,rows]){
      for(const target of targets)target.dispose()
      const make=options=>new WebGLRenderTarget(columns,rows,options)
      targets=[ground=make(sharp),water=make(sharp),water2=make(sharp),foam=make({...soft,count:3}),foam2=make({...soft,count:3}),shape=make(soft),view=make(soft)]
      own.surfCell.value.set(place[2]/columns,place[3]/rows)
      // A wave of five metres a second may not pass half a cell in a step.
      rate=Math.ceil(5.2*rows/place[3]*2/pace)*pace
      api.ground()
    },
    ground(){if(ground)pass(looks.bed,ground)},
    seek(t){
      use()
      pass(looks.still,water)
      renderer.setRenderTarget(foam)
      renderer.clear()
      count=Math.floor((t-history)*rate)
      now=t
      api.follow(t)
    },
    follow(t){
      if(t-now>2)return api.seek(t)
      now=t
      const last=Math.floor(t*rate)
      while(count<last)step()
    },
    show(){
      // Under a high lamp broken water is drawn softer, see picture.surf.shape.frag.
      const high=Math.min(1,Math.max(0,(u.toLamp.value.y-.1)/.35)),day=high*high*(3-2*high)
      if(own.surfDay.value!==day){own.surfDay.value=day;shown=false}
      if(!shown){
        use()
        own.surfTime.value.x=now%period
        pass(looks.shape,shape)
        own.surfShape.value=shape.texture
        pass(looks.view,view)
        shown=true
      }
      u.surfMap.value=shape.texture
      u.surfView.value=view.texture;
      [u.surfFoam.value,u.surfFlow.value]=foam.textures
      const phase=now/turn
      u.surfTurn.value.set(phase-Math.floor(phase),0)
    },
    dispose(){
      for(const one of [...targets,...Object.values(looks),mesh.geometry])one.dispose()
    }}
  return api
}
