import * as T from '../../../../build/libs/three/three.module.min.js'
import {material} from './shared.js'
import {view} from './layout.js'
import {heading} from './wind.js'
import {swell,swellField} from './swell.js'
import vertex from '../shaders/water.vert'
import fragment from '../shaders/water.frag'
import optics from '../shaders/water.glsl'

// rows and columns of the net, waves: points across every square of wind waves
const levels={eco:{net:[260,300],waves:128},high:{net:[400,360],waves:256},ultra:{net:[460,400],waves:256}}
// The net reaches from the edge of the simulated surf on the sand to the horizon, as slopes of the view.
const reach=[view.eye[1]/6.1,view.eye[1]/24000]

// The surface of the sea from the wet sand to the horizon.
export function water({renderer,frame,settings}){
  const waves=swell(renderer)
  const span={value:new T.Vector4()},way={value:new T.Vector2()}
  // The way of the gusts is counted, so that a new setting of the wind does not move them at once.
  let blown=0
  function blow(metres){
    blown=metres
    const [a,b,c,d]=swellField.uniforms.swellTurn.value,x=heading[0]*1.6*blown/36,y=heading[1]*blown/36
    way.value.set((a*x+c*y)%1,(b*x+d*y)%1)
  }
  const surface=material({side:T.DoubleSide,vertex:swellField.glsl+vertex,fragment:swellField.glsl+optics+fragment,
    uniforms:{...swellField.uniforms,waterSpan:span,waterWay:way,waterReach:{value:new T.Vector3(...reach,0)}},
    // The thin edge of a wave lets the sand through. Drawn after the beach, before the sky.
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const object=new T.Mesh(new T.BufferGeometry(),surface)
  object.frustumCulled=false
  object.renderOrder=5
  return {object,
    refine({name}){
      const {net:[columns,rows],waves:size}=levels[name]
      object.geometry.dispose()
      object.geometry=new T.PlaneGeometry(1,1,columns,rows).translate(.5,.5,0)
      surface.uniforms.waterReach.value.z=1/rows
      waves.refine(size)
    },
    step(t,dt){blow(blown+4*settings.wind*dt)},
    seek(t){blow(4*settings.wind*t)},
    draw(){
      // A little wider than the picture: crests lean in from the sides.
      const left=(frame.left-.5)*view.width/view.focal,right=left+frame.width*view.width/view.focal
      span.value.set(left-.03,right+.03,.6,0)
      waves.draw()
    },
    dispose(){
      waves.dispose()
      object.geometry.dispose()
      surface.dispose()
    }}
}
