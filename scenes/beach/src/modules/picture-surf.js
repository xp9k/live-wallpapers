import {WebGLRenderTarget,Scene,Mesh,Camera,PlaneGeometry,RawShaderMaterial,GLSL3,FloatType,HalfFloatType,NearestFilter,LinearFilter,Vector2,Vector4} from '../../../../build/libs/three/three.module.min.js'
import {shore} from './layout.js'
import {airflow,period} from './wind.js'
import {swellGLSL} from './waves.js'
import vertexShader from '../shaders/picture.screen.vert'
import head from '../shaders/picture.surf.glsl'
import bedCode from '../shaders/picture.surf.bed.frag'
import waterCode from '../shaders/picture.surf.water.frag'
import foamCode from '../shaders/picture.surf.foam.frag'
import viewCode from '../shaders/picture.surf.view.frag'

// left, near edge, width and length of the water that is simulated, metres
const place=[-26,6.4,52,27.6]
// swell: how much of the waves of waves.js reaches this shore, turn: seconds a pattern of foam lives,
// history: seconds played before a picture out of nowhere
const swell=1.12,turn=6.4,history=26
// The surf: a small simulation that the shaders of the picture read. u: their uniforms.
export function tank(renderer,u){
  const own={surfWater:{value:null},surfGround:{value:null},surfFoam:{value:null},surfFlow:{value:null},
    surfPlace:{value:new Vector4(...place)},surfCell:{value:new Vector2()},surfTime:{value:new Vector2()},surfAnew:{value:new Vector2()}}
  Object.assign(u,{surfPlace:own.surfPlace,surfFoam:{value:null},surfFlow:{value:null},surfMap:{value:null},surfTurn:{value:new Vector2()}})
  const look=(fragment,world='')=>new RawShaderMaterial({glslVersion:GLSL3,vertexShader,fragmentShader:head+world+fragment,
    uniforms:{...own,...shore.uniforms,...airflow.uniforms},defines:{SWELL:swell.toFixed(3)},depthTest:false,depthWrite:false})
  const looks={bed:look(bedCode,shore.glsl),water:look(waterCode,airflow.glsl+swellGLSL),foam:look(foamCode),view:look(viewCode),
    still:look('out vec4 made;void main(){made=vec4(max(0.,-groundAt(ivec2(gl_FragCoord.xy))),0.,0.,1.);}')}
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
  let targets=[],ground,water,water2,foam,foam2,view,rate,now=0,count=0,shown=false
  function use(){
    own.surfWater.value=water.texture
    own.surfGround.value=ground.texture;
    [own.surfFoam.value,own.surfFlow.value]=foam.textures
  }
  function step(){
    // Whole steps from the beginning of time: the same moment always finds the same water.
    count++
    const t=count/rate,phase=t/turn,before=(count-1)/rate/turn
    own.surfTime.value.set(t%period,1/rate)
    own.surfAnew.value.set(Math.floor(phase)>Math.floor(before)?0:1,Math.floor(phase+.5)>Math.floor(before+.5)?0:1)
    use()
    pass(looks.water,water2);
    [water,water2]=[water2,water]
    use()
    pass(looks.foam,foam2);
    [foam,foam2]=[foam2,foam]
    shown=false
  }
  const api={swell,seam:place[1]+place[3],shore:place[1]+.4,
    refine([columns,rows]){
      for(const target of targets)target.dispose()
      const make=options=>new WebGLRenderTarget(columns,rows,options)
      targets=[ground=make(sharp),water=make(sharp),water2=make(sharp),foam=make({...soft,count:2}),foam2=make({...soft,count:2}),view=make(soft)]
      own.surfCell.value.set(place[2]/columns,place[3]/rows)
      // A wave of five metres a second may not pass half a cell in a step.
      rate=Math.ceil(5.2*rows/place[3]*2/30)*30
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
      if(!shown){
        use()
        pass(looks.view,view)
        shown=true
      }
      u.surfMap.value=view.texture;
      [u.surfFoam.value,u.surfFlow.value]=foam.textures
      const phase=now/turn
      u.surfTurn.value.set(phase-Math.floor(phase),0)
    },
    dispose(){
      for(const one of [...targets,...Object.values(looks),mesh.geometry])one.dispose()
    }}
  return api
}
