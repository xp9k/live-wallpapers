import * as T from '../../../../build/libs/three/three.module.min.js'
import {skylight} from './layout.js'
import {sunAt,moonAt,sunlight,moonlight,skylightAt,hole} from './heavens.js'
import {lit} from './surface.js'
import {transfer} from './transfer.js'
import vertex from '../shaders/screen.vert'
import beam from '../shaders/beam.glsl'
import common from '../shaders/gather.glsl'
import holeFrag from '../shaders/hole.frag'
import nookFrag from '../shaders/nook.frag'
import airFrag from '../shaders/air.frag'
import shrinkFrag from '../shaders/shrink.frag'
import spreadFrag from '../shaders/spread.frag'
import developFrag from '../shaders/develop.frag'

const {smoothstep}=T.MathUtils
// Sun or moon, sky, bounced light, visible air and the picture itself.
//
// The rock and the furniture never move and neither does the eye. So the costly part of the light,
// the soft light of the sky that falls through the hole and the shade of nooks, is gathered once
// for every pixel over some dozens of frames and then stays, also when the picture gets another
// resolution: it has a size of its own. The beam has a depth map
// that is drawn again when sun or moon have moved by a hair. The light that the beam throws back
// from what it falls on comes from the transfer made by build/bake.
export function lighting(renderer,scene,camera,settings){
  renderer.shadowMap.enabled=false
  renderer.toneMapping=T.NoToneMapping
  renderer.info.autoReset=false
  const half=T.HalfFloatType,near=T.NearestFilter
  const picture=(options={})=>new T.WebGLRenderTarget(1,1,{type:half,depthBuffer:false,...options})
  const deep=(size=1)=>{
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType)
    depth.minFilter=depth.magFilter=near
    return new T.WebGLRenderTarget(size,size,{format:T.RedFormat,type:T.UnsignedByteType,minFilter:near,magFilter:near,depthTexture:depth})
  }
  const frame=picture({depthBuffer:true,resolveDepthBuffer:false,format:T.RGBFormat,internalFormat:'R11F_G11F_B10F'})
  // Things that stand still are drawn one strip per frame, and the picture passes softly from one
  // finished round to the next: shown, next, and the one in work.
  const strip=picture({depthBuffer:true,resolveDepthBuffer:false,format:T.RGBFormat,internalFormat:'R11F_G11F_B10F',minFilter:near,magFilter:near})
  const rounds=Array.from({length:3},()=>picture({format:T.RGBFormat,internalFormat:'R11F_G11F_B10F',minFilter:near,magFilter:near}))
  const still=deep()                              // depth of all that stands still
  const stand=deep()                              // the same in the size of the soft light
  const holeSum=picture({minFilter:near,magFilter:near})
  const nookSum=picture({format:T.RGFormat,minFilter:near,magFilter:near})
  const airs=[picture(),picture()]
  const glows=Array.from({length:6},()=>picture({format:T.RGBFormat,internalFormat:'R11F_G11F_B10F'}))
  const bodyDepth=deep(1024),movingDepth=deep(1024),holeDepth=deep(1536)

  // Full screen passes.
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),sheet=new T.Mesh(new T.PlaneGeometry(2,2))
  sheet.frustumCulled=false
  const stage=new T.Scene();stage.add(sheet)
  const pass=(fragmentShader,uniforms,options={})=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false,...options})
  const add={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true}
  const shared={depthMap:{value:still.depthTexture},unproject:{value:new T.Matrix4()},cameraWorld:{value:camera.matrixWorld},eye:{value:new T.Vector3()},turn:{value:0}}
  const soft={...shared,depthMap:{value:stand.depthTexture}}
  const holePass=pass(common+holeFrag,{...soft,holeDepth:{value:holeDepth.depthTexture},holeView:{value:new T.Matrix4()},
    holeRange:{value:new T.Vector2(.12,14)},lampAt:{value:new T.Vector3()},area:{value:1}},add)
  const nookPass=pass(common+nookFrag,{...soft,lens:{value:new T.Vector4()},shift:{value:new T.Vector2()},reach:{value:.75}},add)
  const airPass=pass(common+airFrag.replace('#include <beam>',()=>'#define AIR_STEPS 4\n'+beam),{...shared,...lit,past:{value:null},keep:{value:0},haze:{value:.05},shaft:{value:1},hours:{value:0}})
  const shrink=pass(shrinkFrag,{map:{value:null},pixel:{value:new T.Vector2()},first:{value:0}})
  const spread=pass(spreadFrag,{map:{value:null},pixel:{value:new T.Vector2()},share:{value:.5}},{...add,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const develop=pass(developFrag,{frame:{value:frame.texture},air:{value:null},glow:{value:glows[0].texture},depthMap:shared.depthMap,
    airPixel:{value:new T.Vector2()},seed:{value:0},dim:{value:0}})
  const paste=pass('uniform sampler2D map;uniform vec2 strip;void main(){gl_FragColor=texelFetch(map,ivec2(gl_FragCoord.xy-strip),0);}',{map:{value:strip.texture},strip:lit.strip})
  const lay=pass('uniform highp sampler2D depthMap;uniform sampler2D from,to;uniform float share;void main(){ivec2 at=ivec2(gl_FragCoord.xy);gl_FragColor=mix(texelFetch(from,at,0),texelFetch(to,at,0),share);float z=12./(60.-texelFetch(depthMap,at,0).r*59.8);gl_FragDepth=(60.-12./(z*.9995-.003))/59.8;}',
    {depthMap:shared.depthMap,from:{value:null},to:{value:null},share:{value:1}},{depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth})
  const backdrop=new T.Mesh(sheet.geometry,lay)
  backdrop.frustumCulled=false
  backdrop.renderOrder=-1000
  function run(material,target){
    sheet.material=material
    renderer.setRenderTarget(target)
    renderer.render(stage,ortho)
  }

  // Depth pictures: every mesh lends its place to a plain depth material.
  const plain=new T.MeshDepthMaterial({side:T.DoubleSide})
  const moves=new Set(['plants']),ghosts=new Set(['dust','fireflies'])
  function cast(eye,target,wanted){
    const hidden=[],lent=[]
    for(const part of scene.children){
      const skip=ghosts.has(part.name)||!wanted(moves.has(part.name))
      if(skip&&part.visible){part.visible=false;hidden.push(part)}
      if(!skip&&part.visible)part.traverse(mesh=>{
        if(!mesh.isMesh)return
        if(!mesh.castShadow){if(mesh.visible){mesh.visible=false;hidden.push(mesh)}return}
        lent.push(mesh,mesh.material)
        const own=mesh.customDepthMaterial
        if(own)own.side=T.DoubleSide
        mesh.material=own??plain
      })
    }
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene,eye)
    for(let i=0;i<lent.length;i+=2)lent[i].material=lent[i+1]
    for(const object of hidden)object.visible=true
  }
  const everything=()=>true,standing=moving=>!moving,swaying=moving=>moving

  // The beam: a box around the hole seen along the light. Depths in the shaders are metres.
  const range=21
  const sight=new T.OrthographicCamera(-1,1,1,-1,1,22),sun=new T.Vector3(),moon=new T.Vector3()
  const centre=new T.Vector3(...hole.at),drawn=new T.Vector3(),north=new T.Vector3(1,0,0)
  let swayed=0,castAgain=true
  function aim(body){
    const back=8
    sight.up.copy(north)
    sight.position.copy(centre).addScaledVector(body,back)
    sight.lookAt(centre)
    // Across the light the oval is foreshortened along its short axis or its long one.
    const across=new T.Vector3().crossVectors(body,north).normalize(),along=new T.Vector3().crossVectors(across,body)
    const span=axis=>Math.hypot(hole.radius[0]*axis.x,hole.radius[1]*axis.z)*1.45+(skylight.throat*.5+.75)*Math.abs(axis.y)+.15
    const x=span(across),y=span(along)
    Object.assign(sight,{left:-x,right:x,top:y,bottom:-y,near:1,far:1+range})
    sight.updateProjectionMatrix()
    sight.updateMatrixWorld()
    const matrix=lit.bodyMatrix.value.multiplyMatrices(sight.projectionMatrix,sight.matrixWorldInverse)
    // To 0..1 across, and to metres along the light divided by the range: what the depth map holds.
    matrix.premultiply(new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1))
  }
  function depths(){
    const m=lit.bodyMatrix.value.elements
    for(const i of [2,6,10,14])m[i]*=range
  }

  // The probes, or an even glow until they are baked.
  const bounce=transfer()
  lit.probes.value=bounce.texture
  lit.probeMin.value.set(...bounce.min);lit.probeSpan.value.set(...bounce.span);lit.probeCount.value.set(...bounce.count)

  const night={value:0},exposure={value:1}
  let turn_=0,whole=true,same=true
  let begun=0                                     // strips of a whole new round that are there
  const anew=()=>{whole=true;begun=0}
  let last=null,fresh=true,clean=false,bright=0,bodyName=''
  let wanted=0
  // The light changes only between two rounds of strips, so that a picture never mixes two moments.
  function daytime(hour){
    wanted=hour
    if(last===null||turn_===0||Math.abs(hour-last)>.02)shine(hour)
  }
  function shine(hour){
    sunAt(hour,sun);moonAt(hour,moon)
    const day=sun.y>=0,body=day?sun:moon
    // Below about 12 degrees the walls of the hole stop the light; sun and moon change places unseen.
    const force=(day?sunlight(sun.y):moonlight(moon.y)).map(v=>v*smoothstep(body.y,.12,.3))
    const sky=skylightAt(sun.y),fill=sky.map((v,i)=>v*[.17,.15,.12][i])
    if(body.dot(drawn)<.99999993||bodyName!==(day?'sun':'moon')){
      drawn.copy(body);bodyName=day?'sun':'moon'
      lit.body.value.copy(body)
      aim(body);depths();castAgain=true
    }
    // How bright the cave is on average, and how far the eye opens for it.
    if(last===null||Math.abs(hour-last)>.003||bright!==settings.light){
      const mean=bounce.solve(day?hour:(hour+12)%24,force,sky,fill)
      exposure.value=.365*Math.pow(mean+.00001,-.80)*(1+1.75*smoothstep(-sun.y,0,.3))*settings.light
      bounce.spread(exposure.value,last===null||Math.abs(hour-last)>.02||bright!==settings.light)
      if(last===null||Math.abs(hour-last)>.02){fresh=true;anew()}
      last=hour;bright=settings.light
    }
    lit.bodyLight.value.set(...force).multiplyScalar(exposure.value)
    lit.skyHole.value.set(...sky).multiplyScalar(exposure.value)
    night.value=smoothstep(-sun.y,.06,.24)
    develop.uniforms.dim.value=smoothstep(-sun.y,0,.3)
  }

  let level={samples:4,shadow:2048,strips:4},width=1,height=1,sums=0,population=0,frames=0
  let stale=true,ripening=0                       // the depth is out of date; pictures until the last look is seen
  let most=Infinity
  const target=()=>Math.min(level.gather??128,most)
  const pose=new T.Matrix4(),lens=new T.Matrix4(),holeEye=new T.PerspectiveCamera(140,1,.12,14)
  holeEye.up.set(0,0,-1)
  // softW, softH: size of the soft light.
  function resize(w,h,next,softW=w,softH=h){
    // Finer objects have another depth and other nooks.
    if(next.mesh!==level.mesh||next.rock!==level.rock){stale=true;sums=0}
    level=next
    if(frame.samples!==next.samples)for(const map of [frame,strip]){map.dispose();map.samples=next.samples}
    if(w!==width||h!==height){
      width=w;height=h
      for(const map of [frame,still,...rounds])map.setSize(w,h)
      glows.forEach((map,i)=>map.setSize(Math.max(1,w>>i+1),Math.max(1,h>>i+1)))
      stale=true
    }
    if(stand.width!==softW||stand.height!==softH){
      for(const map of [stand,holeSum,nookSum])map.setSize(softW,softH)
      sums=0
    }
    lit.gathered.value.y=softW/w;lit.gathered.value.z=softH/h
    const part=(h>1600?3:2)*next.haze,wide=Math.ceil(w/part),high=Math.ceil(h/part)
    if(airs[0].width!==wide||airs[0].height!==high){for(const map of airs)map.setSize(wide,high);fresh=true}
    lit.taps.value=next.taps
    strip.setSize(w,Math.ceil(h/next.strips))
    turn_=0;anew()
    if(bodyDepth.width!==next.shadow){
      bodyDepth.setSize(next.shadow,next.shadow);movingDepth.setSize(next.shadow/2,next.shadow/2)
      castAgain=true
    }
    lit.bodySpan.value.z=lit.bodySpan.value.w=1/next.shadow
  }
  // Evenly spread points of the oval, one per sum (R2 sequence).
  const lampAt=new T.Vector3()
  function sum(){
    const i=sums+.5,u=(i*.7548776662)%1,v=(i*.5698402910)%1,r=Math.sqrt(u),a=v*2*Math.PI
    // Above the rim the oval is wider, so that the rim itself cuts out the sky.
    const wide=1.35,up=.45
    lampAt.set(hole.at[0]+hole.radius[0]*wide*r*Math.cos(a),hole.at[1]+up,hole.at[2]+hole.radius[1]*wide*r*Math.sin(a))
    if(lit.gap.value.w)lampAt.set(hole.at[0]+hole.radius[0]*r*Math.cos(a),hole.at[1],hole.at[2]+hole.radius[1]*r*Math.sin(a))
    const full=Math.PI*hole.radius[0]*hole.radius[1]*(lit.gap.value.w?1:wide*wide)
    holeEye.position.copy(lampAt)
    holeEye.lookAt(lampAt.x,lampAt.y-1,lampAt.z)
    holeEye.updateMatrixWorld()
    cast(holeEye,holeDepth,everything)
    const h=holePass.uniforms
    h.holeView.value.multiplyMatrices(holeEye.projectionMatrix,holeEye.matrixWorldInverse)
    h.lampAt.value.copy(lampAt)
    h.area.value=full
    shared.turn.value=(sums*.61803398875)%1
    run(holePass,holeSum)
    run(nookPass,nookSum)
    sums++
  }
  // Adds a few looks; true while more are to come. A look costs as much as a small picture: many at
  // once would stop the whole desktop, which is drawn by the same video card.
  function gather(some=sums?1:4){
    camera.updateMatrixWorld()
    const count=scene.children.length
    if(!pose.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix)||count!==population){
      sums=0;stale=true
      pose.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix);population=count
    }
    if(stale){
      cast(camera,still,standing)
      shared.unproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
      shared.eye.value.setFromMatrixPosition(camera.matrixWorld)
      stale=false
    }
    if(sums>=target())return false
    if(!sums){
      const cave=scene.children.some(part=>part.name==='cave'||part.name==='vault')
      lit.gap.value.set(...hole.at,cave?0:hole.radius[0]);lit.gapDepth.value=hole.radius[1]
      castAgain=fresh=true;anew()
      cast(camera,stand,standing)
      const m=camera.projectionMatrix.elements
      nookPass.uniforms.lens.value.set(1/m[0],1/m[5],1/stand.width,1/stand.height)
      nookPass.uniforms.shift.value.set(m[8],m[9])
      for(const map of [holeSum,nookSum]){renderer.setRenderTarget(map);renderer.setClearColor(0,0);renderer.clear()}
    }
    renderer.autoClear=false
    for(let i=0;i<some&&sums<target();i++)sum()
    renderer.autoClear=true
    lit.gathered.value.x=1/sums
    // Up to three rounds of strips pass until the last look is in the picture.
    ripening=3*level.strips
    return sums<target()
  }
  lit.holeMap.value=holeSum.texture
  lit.nookMap.value=nookSum.texture
  lit.bodyMap.value=bodyDepth.depthTexture
  lit.movingMap.value=movingDepth.depthTexture

  function shadows(){
    if(lit.bodyLight.value.y<=0&&!castAgain)return
    const w=sight.right-sight.left,h=sight.top-sight.bottom
    lit.bodySpan.value.x=w;lit.bodySpan.value.y=h
    if(castAgain)cast(sight,bodyDepth,standing)
    // Leaves sway: their own small map follows them.
    if(castAgain||frames-swayed>2){cast(sight,movingDepth,swaying);swayed=frames}
    castAgain=false
  }
  function atmosphere(){
    const [into,from]=airs,u=airPass.uniforms
    // Clean air has nothing to show: an empty picture stays until there is dust again.
    if(!settings.dust){
      if(!clean||fresh){
        for(const map of airs){renderer.setRenderTarget(map);renderer.setClearColor(0,0);renderer.clear()}
        develop.uniforms.air.value=into.texture
        develop.uniforms.airPixel.value.set(1/into.width,1/into.height)
        clean=true;fresh=false
      }
      return
    }
    if(clean){clean=false;fresh=true}
    u.past.value=from.texture
    u.keep.value=fresh?0:.93
    shared.turn.value=(frames*.61803398875)%1
    u.haze.value=.0065*settings.dust
    u.shaft.value=3.4+3.2*night.value
    run(airPass,into)
    develop.uniforms.air.value=into.texture
    develop.uniforms.airPixel.value.set(1/into.width,1/into.height)
    airs.reverse()
    fresh=false
  }
  function glow(){
    let from=frame
    renderer.autoClear=false
    glows.forEach((map,i)=>{
      shrink.uniforms.map.value=from.texture
      shrink.uniforms.pixel.value.set(1/from.width,1/from.height)
      shrink.uniforms.first.value=i?0:1
      run(shrink,map)
      from=map
    })
    for(let i=glows.length-1;i>0;i--){
      spread.uniforms.map.value=glows[i].texture
      spread.uniforms.pixel.value.set(1/glows[i].width,1/glows[i].height)
      spread.uniforms.share.value=.55
      run(spread,glows[i-1])
    }
    renderer.autoClear=true
  }
  // One strip of all that stands still.
  const lensNow=new T.Matrix4(),cut=new T.Matrix4()
  function part(i,into){
    const h=strip.height,from=i*h
    lensNow.copy(camera.projectionMatrix)
    trim(from/height*2-1,(from+h)/height*2-1)
    cut.set(1,0,0,0, 0,height/h,0,(height-2*from-h)/h, 0,0,1,0, 0,0,0,1)
    camera.projectionMatrix.premultiply(cut)
    lit.strip.value.set(0,from)
    show(false)
    renderer.setRenderTarget(strip)
    renderer.render(scene,camera)
    show(true)
    trim()
    camera.projectionMatrix.copy(lensNow)
    into.viewport.set(0,from,width,h)
    renderer.autoClear=false
    run(paste,into)
    renderer.autoClear=true
    into.viewport.set(0,0,width,height)
    lit.strip.value.set(0,0)
  }
  // The great skin of the cave is sorted from the bottom of the picture to its top (cave.js). A strip
  // draws only the bands that it touches. That holds for the lens of the picture alone.
  const home=camera.position.clone()
  function trim(low,high){
    const whole_=low===undefined||!camera.position.equals(home)||camera.quaternion.w!==1,m=camera.projectionMatrix.elements
    for(const part of scene.children)for(const {geometry,visible} of part.userData.banded??[]){
      if(!visible)continue
      if(whole_){geometry.setDrawRange(0,Infinity);continue}
      const {starts,lows,highs}=geometry.userData.bands,from=(low+m[9])/m[5],to=(high+m[9])/m[5]
      let first=Infinity,last=0
      lows.forEach((l,i)=>{if(l<=to&&highs[i]>=from){first=Math.min(first,starts[i]);last=Math.max(last,starts[i+1])}})
      geometry.setDrawRange(first<last?first:0,Math.max(0,last-first))
    }
  }
  // Hides the moving or the standing things until the next call with true.
  const away=[]
  function show(all,movers=false){
    if(all){for(const part of away)part.visible=true;away.length=0;return}
    for(const part of scene.children)if(part.visible&&(moves.has(part.name)||ghosts.has(part.name))!==movers){part.visible=false;away.push(part)}
  }
  function standingPicture(){
    const n=level.strips
    if(whole){
      while(begun<n)part(begun++,rounds[1])
      lay.uniforms.from.value=lay.uniforms.to.value=rounds[1].texture
      turn_=0;whole=false;same=true
    }
    part(turn_,rounds[2])
    lay.uniforms.from.value=rounds[same?1:0].texture
    lay.uniforms.to.value=rounds[1].texture
    lay.uniforms.share.value=(turn_+1)/n
    if(++turn_>=n){turn_=0;same=false;const old=rounds.shift();rounds.push(old)}
  }
  // A new round costs as much as many pictures. Before a scene is shown its strips are drawn one by
  // one, so that the desktop gets its turn between them. False when all are there. The looks come
  // first: settings that arrive while the scene is built can ask for new ones.
  function advance(){
    if(gather()){renderer.setRenderTarget(null);return true}
    shadows()
    if(!whole||begun>=level.strips){renderer.setRenderTarget(null);return false}
    part(begun++,rounds[1])
    renderer.setRenderTarget(null)
    return true
  }
  function draw(looks){
    renderer.info.reset()
    frames++
    if(!gather(looks)&&ripening)ripening--
    shadows()
    bounce.step()
    standingPicture()
    show(false,true)
    lit.moving.value=1
    // The finished picture of the standing things is the first thing drawn, then the plants.
    scene.add(backdrop)
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    scene.remove(backdrop)
    lit.moving.value=0
    show(true)
    atmosphere()
    glow()
    develop.uniforms.seed.value=(frames*.7131)%1*10
    run(develop,null)
  }
  // Gathers everything at once: for single pictures.
  function settle(){
    while(gather(16));
    for(let i=0;i<40;i++){frames++;shadows();atmosphere()}
  }
  return {night,sun,moon,exposure,sparks:lit.sparks,lit,skylight,frame,daytime,resize,draw,advance,gather,settle,
    set time(t){airPass.uniforms.hours.value=t},dispose(){},
    // A slow video card makes do with fewer looks.
    set most(looks){most=looks},
    // How much of the soft light is there, 0..1, and whether all of it is in the picture.
    get ripe(){return Math.min(1,sums/target())},get rough(){return sums<target()||ripening>0}}
}
