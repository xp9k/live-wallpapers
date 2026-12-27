import * as T from '../../../../../build/libs/three/three.module.min.js'
import {daylight} from '../../../src/modules/picture-daylight.js'
import {sharpness} from '../../../src/modules/settings.js'
import waves from '../../../src/shaders/picture.waves.glsl'
import vertex from '../../../src/shaders/picture.caustics.vert'
import fragment from '../../../src/shaders/picture.caustics.frag'
import scatter from '../../../src/shaders/picture.scatter.glsl'
import mist from './shaders/rays.frag'
import post from './shaders/godrays.frag'

export function lighting(renderer,scene,camera,uniforms,settings){
  const sky=new T.HemisphereLight(0xfffaf0,0x80c7df,2.1)
  scene.add(sky)
  const sun=new T.DirectionalLight(0xfff4db,2.65)
  sun.position.set(-4,8,2)
  scene.add(sun)
  const map=new T.WebGLRenderTarget(512,512,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const beams=new T.WebGLRenderTarget(1,1,{type,format:T.RGFormat,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const frame=new T.WebGLRenderTarget(1,1,{
    type,
    depthTexture:new T.DepthTexture(1,1)
  })
  // Daylight, golden hour, twilight and moon elevation.
  uniforms.cycle={value:new T.Vector4()}
  uniforms.sunTint={value:new T.Vector3()}
  uniforms.sourceAngle={value:new T.Vector2()}
  uniforms.direct={value:1}
  const focus=new T.Mesh(undefined,new T.ShaderMaterial({
    uniforms:{t:uniforms.t,sourceAngle:uniforms.sourceAngle},vertexShader:waves+vertex,fragmentShader:fragment,
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    depthWrite:false,depthTest:false
  }))
  uniforms.flux={value:map.texture}
  const params={...uniforms,frame:{value:frame.texture},beams:{value:beams.texture},depthMap:{value:frame.depthTexture},
    pixel:{value:new T.Vector2()},sun:{value:new T.Vector2()},steps:{value:8},
    viewSpan:{value:new T.Vector2()},fluxLod:{value:0}}
  const [rays,screen]=[scatter+mist,post].map(fragmentShader=>new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:params,vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader
  })))
  rays.frustumCulled=screen.frustumCulled=focus.frustumCulled=false
  const ortho=new T.OrthographicCamera()
  // Returns the share of the full resolution and whether edges are smooth at this size.
  function resize(level){
    const full=Math.min(devicePixelRatio,Math.sqrt(level.pixels/(innerWidth*innerHeight)))
    const part=sharpness(settings,full*Math.min(innerWidth,innerHeight)),scale=full*part
    const w=Math.round(scale*innerWidth),h=Math.round(scale*innerHeight)
    renderer.setSize(w,h,false)
    // The full size decides: smoothing that starts in a smaller picture would make it dearer.
    const fine=w*h/(part*part)<=2.4e6,samples=fine?Math.min(level.samples,renderer.capabilities.maxSamples):0
    if(samples!==frame.samples){
      frame.dispose()
      frame.samples=samples
    }
    frame.setSize(w,h)
    beams.setSize(Math.ceil(w/2),Math.ceil(h/2))
    map.setSize(level.map,level.map)
    focus.geometry.dispose()
    focus.geometry=new T.PlaneGeometry(5,5,level.rays,level.rays)
    params.steps.value=level.steps
    params.fluxLod.value=Math.log2(map.width/512)
    const matrix=camera.projectionMatrix.elements
    params.viewSpan.value.set(2/matrix[0],2/matrix[5])
    params.pixel.value.set(1/w,1/h)
    return {part,fine}
  }
  const projection=new T.Vector3()
  function shine(hour){
    const {altitude,cycle,direct,sourceAngle:[x,y],sunTint}=daylight(hour)
    uniforms.cycle.value.set(...cycle)
    uniforms.sourceAngle.value.set(x,y)
    uniforms.direct.value=direct
    uniforms.sunTint.value.set(...sunTint)
    projection.set(x,y,-1).applyMatrix4(camera.projectionMatrix)
    params.sun.value.set(projection.x*.5+.5,projection.y*.5+.5)
    sun.position.set(x*11,5+Math.abs(altitude)*4,2)
    sun.color.setRGB(...sunTint)
    sun.intensity=2.65*direct+cycle[3]*1.04
    sky.intensity=1.36+.74*cycle[0]+.24*cycle[2]
  }
  function draw(hour){
    shine(hour)
    renderer.setRenderTarget(map)
    renderer.render(focus,ortho)
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    renderer.setRenderTarget(beams)
    renderer.render(rays,ortho)
    renderer.setRenderTarget(null)
    renderer.render(screen,ortho)
  }
  return {resize,draw}
}
