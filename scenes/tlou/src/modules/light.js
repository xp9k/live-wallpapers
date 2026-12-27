import * as T from '../../../../build/libs/three/three.module.min.js'
import {daylight} from './surface.js'
import {opening} from './layout.js'
import {breeze} from './wind.js'
import vertex from '../shaders/screen.vert'
import beams from '../shaders/beams.frag'
import soften from '../shaders/soften.frag'
import shrink from '../shaders/shrink.frag'
import glow from '../shaders/glow.frag'
import develop from '../shaders/develop.frag'

const {smoothstep}=T.MathUtils
// Sun or moon, sky, bounced light, dusty air and the picture itself: everything about light.
export function lighting(renderer,scene,camera,settings){
  const lamp=new T.DirectionalLight(0xffffff,1)
  lamp.castShadow=true
  lamp.shadow.bias=-.0003
  lamp.shadow.normalBias=.002
  lamp.target.position.set((opening.left+opening.right)/2,(opening.bottom+opening.top)/2,-.1)
  // Seen from the lamp the light of the room comes through the opening alone.
  const box=lamp.shadow.camera,span=1.9
  Object.assign(box,{left:-span/2,right:span/2,top:span/2,bottom:-span/2,near:.5,far:8})
  box.updateProjectionMatrix()
  // The lamp is wider than the real sun: haze around it softens the shadows.
  daylight.penumbra.value.x=.022*(box.far-box.near)/span
  scene.add(lamp,lamp.target)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  // Day, golden hour, twilight and moonlight, each 0..1.
  const phase={value:new T.Vector4()}
  const type=T.HalfFloatType,plain={type,depthBuffer:false}
  // Three short floats without alpha: half the memory traffic of the usual format.
  const frame=new T.WebGLRenderTarget(1,1,{type,format:T.RGBFormat,internalFormat:'R11F_G11F_B10F',depthTexture:new T.DepthTexture(1,1)})
  const [raw,air]=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{...plain}))
  const small=new T.WebGLRenderTarget(1,1,{...plain,generateMipmaps:true,minFilter:T.LinearMipmapNearestFilter})
  const halo=new T.WebGLRenderTarget(1,1,{...plain})
  const toLamp=daylight.toLamp.value,toRoom={value:new T.Matrix4()}
  const uniforms={frame:{value:frame.texture},depthMap:{value:frame.depthTexture},raw:{value:raw.texture},air:{value:air.texture},
    small:{value:small.texture},halo:{value:halo.texture},shadowDepth:daylight.shadowDepth,pane:daylight.pane,
    pixel:daylight.screenPixel,airPixel:{value:new T.Vector2()},toRoom,toShadow:{value:lamp.shadow.matrix},
    toScreen:{value:camera.projectionMatrix},eye:{value:camera.position},toLamp:daylight.toLamp,
    steps:{value:8},probes:{value:8},beamTint:{value:new T.Vector3()},hazeTint:{value:new T.Vector3()},exposure:{value:1},phase}
  daylight.corners.value=air.texture
  const flat=new T.OrthographicCamera(),screen=new T.Mesh(new T.PlaneGeometry(2,2))
  screen.frustumCulled=false
  const passes=[[beams,raw],[soften,air],[shrink,small],[glow,halo],[develop,null]].map(([fragmentShader,target])=>
    [new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false}),target])
  let settled=false,drawn=-1
  const shone=new T.Vector3()
  // The lamp stands at an angle from the axis of the window (positive: to the left, seen
  // from the room) and at a height. The shadows of the bars in the original picture ask for 45
  // and 41 degrees at 13:00. The sun stays on the left, so that its low light draws the bars on
  // reveal and curtain in the morning and in the evening. The moon stands almost straight in
  // front, a little to the right: it draws bars and leaves on the folds of the right curtain.
  function daytime(hour){
    const course=(hour-6)/13, height=Math.sin(course*Math.PI)
    const up=course>0&&course<1?height:-Math.abs(height)
    const day=smoothstep(up,-.05,.45),gold=smoothstep(up,-.17,.1)*(1-smoothstep(up,.12,.55))
    const twilight=smoothstep(up,-.42,-.1)*(1-smoothstep(up,-.03,.14))
    const night=1-smoothstep(up,-.42,-.1)
    phase.value.set(day,gold,twilight,night)
    const moon=up<-.06, late=hour<12?hour+4:hour-20
    const azimuth=(moon?-2-late:65-37*course)*Math.PI/180
    const elevation=(moon?22+17*Math.sin(late/9*Math.PI):Math.max(2.5,41.3*up))*Math.PI/180
    toLamp.set(-Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),-Math.cos(azimuth)*Math.cos(elevation))
    lamp.position.copy(lamp.target.position).addScaledVector(toLamp,4)
    const right=daylight.lampRight.value.set(toLamp.z,0,-toLamp.x).normalize()
    daylight.lampUp.value.crossVectors(toLamp,right).multiplyScalar(span/(box.far-box.near))
    right.multiplyScalar(span/(box.far-box.near))
    if(moon){lamp.color.setRGB(.55,.72,1);lamp.intensity=1.4*night}
    else{lamp.color.setRGB(1,.92-.38*gold,.7-.54*gold);lamp.intensity=19*smoothstep(up,-.04,.42)}
    const sky=daylight.skyTint.value.set(.92,1,1.04).multiplyScalar(1.4*day)
    sky.x+=.6*gold+.17*twilight+.032*night; sky.y+=.36*gold+.25*twilight+.05*night; sky.z+=.16*gold+.47*twilight+.088*night
    // The beam ends on the floor or, when the lamp is low, on the far wall.
    const reach=Math.min(1.6/toLamp.y,3.4/-toLamp.z)
    daylight.bounceAt.value.set(2.69,.7,-.1).addScaledVector(toLamp,-reach)
    const through=lamp.intensity*-toLamp.z
    daylight.bounceTint.value.set(lamp.color.r,lamp.color.g*.92,lamp.color.b*.8).multiplyScalar(.032*through)
    // Eyes that got used to the dark see more of the room.
    daylight.fillTint.value.set(.036,.034,.05).multiplyScalar(twilight).addScaledVector(sky,.055)
    daylight.fillTint.value.x+=.034*night; daylight.fillTint.value.y+=.05*night; daylight.fillTint.value.z+=.078*night
    daylight.ambient.value.copy(sky).multiplyScalar(.004).addScaledVector(daylight.bounceTint.value,.008)
    daylight.doorway.value.set(1,1,.96).multiplyScalar(.16*day+.09*gold+.05*twilight).addScaledVector(daylight.fillTint.value,.75*night)
    daylight.sillTint.value.set(lamp.color.r,lamp.color.g*.95,lamp.color.b*.85).multiplyScalar(.0028*lamp.intensity*toLamp.y)
    // The share of the reveal between the shadows of bars and vines, seen as one lamp.
    daylight.revealTint.value.set(lamp.color.r,lamp.color.g*.95,lamp.color.b*.85).multiplyScalar(.026*lamp.intensity*(Math.max(0,-toLamp.x)+.1*toLamp.y))
    const dusty=.4+.43*settings.dust
    uniforms.beamTint.value.set(lamp.color.r,lamp.color.g,lamp.color.b).multiplyScalar((.0004+.005*gold)*lamp.intensity*dusty)
    uniforms.hazeTint.value.copy(sky).multiplyScalar(.0006*dusty)
    uniforms.exposure.value=settings.light
  }
  function resize(width,height,level){
    // Above five million pixels the edge filter of develop.frag is enough. The size before the
    // steps of app.js decides: each step down then saves time.
    const full=Math.min(level.pixels,innerWidth*innerHeight*Math.min(devicePixelRatio||1,2)**2)
    const samples=full>5e6?0:Math.min(level.samples,renderer.capabilities.maxSamples)
    if(samples!==frame.samples){frame.dispose();frame.samples=samples}
    frame.setSize(width,height)
    daylight.screenPixel.value.set(1/width,1/height)
    const part=Math.min(1,Math.sqrt(level.air/(width*height))),w=Math.ceil(width*part),h=Math.ceil(height*part)
    raw.setSize(w,h);air.setSize(w,h)
    uniforms.airPixel.value.set(1/w,1/h)
    // The glow is soft: 480 pixels across are enough for any screen.
    const tiny=Math.min(.25,480/width)
    small.setSize(Math.ceil(width*tiny),Math.ceil(height*tiny))
    halo.setSize(Math.ceil(width*tiny/3),Math.ceil(height*tiny/3))
    uniforms.steps.value=level.steps
    uniforms.probes.value=level.probes
    daylight.taps.value.set(...level.taps)
    if(lamp.shadow.mapSize.x!==level.shadow||!lamp.shadow.map){
      lamp.shadow.mapSize.set(level.shadow,level.shadow)
      lamp.shadow.map?.dispose()
      // Packed depth finds the caster, the depth texture compares and filters in hardware.
      const depthTexture=new T.DepthTexture(level.shadow,level.shadow)
      depthTexture.compareFunction=T.LessEqualCompare
      depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
      lamp.shadow.map=new T.WebGLRenderTarget(level.shadow,level.shadow,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture})
      daylight.shadowDepth.value=depthTexture
      daylight.penumbra.value.y=1.2/level.shadow
    }
    settled=false
  }
  function pass([material,target]){
    screen.material=material
    renderer.setRenderTarget(target)
    renderer.render(screen,flat)
  }
  function draw(){
    // Shadows move slowly: at 60 frames a second every other frame draws them again.
    const time=breeze.value.y
    if(!settled||Math.abs(time-drawn)>.03||shone.distanceToSquared(toLamp)>1e-9){
      renderer.shadowMap.needsUpdate=true
      drawn=time
      shone.copy(toLamp)
    }
    camera.updateMatrixWorld()
    toRoom.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    // The light in the corners comes from the picture before, so the first one takes three.
    for(let i=settled?2:0;i<3;i++){
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      pass(passes[0]);pass(passes[1])
    }
    settled=true
    for(const step of passes.slice(2))pass(step)
  }
  return {daytime,draw,resize,phase,lamp,toLamp,frame}
}
