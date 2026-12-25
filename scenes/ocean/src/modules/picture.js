import {moons} from './heavens.js'
import {daylight} from './picture-daylight.js'
import {lens,drift,turn} from './picture-lens.js'
import {shoals} from './picture-shoals.js'
import {specks} from './picture-specks.js'
import baked from '../assets/picture/scene.json'
import meshes from '../assets/picture/meshes.bin'
import reefImage from '../assets/picture/reef.webp'
import reefCover from '../assets/picture/reef-cover.webp'
import reefLight from '../assets/picture/reef-light.webp'
import floorImage from '../assets/picture/floor.webp'
import floorCover from '../assets/picture/floor-cover.webp'
import floorLight from '../assets/picture/floor-light.webp'
import waves from '../shaders/picture.waves.glsl'
import current from '../shaders/picture.current.glsl'
import column from '../shaders/picture.open-water.glsl'
import seaLight from '../shaders/picture.sea-light.glsl'
import scatter from '../shaders/picture.scatter.glsl'
import scales from '../shaders/picture.scales.glsl'
import causticsVertex from '../shaders/picture.caustics.vert'
import causticsFragment from '../shaders/picture.caustics.frag'
import surfaceVertex from '../shaders/picture.surface.vert'
import swim from '../shaders/picture.swim.vert'
import moteVertex from '../shaders/picture.particles.vert'
import moteFragment from '../shaders/picture.particles.frag'
import grade from '../shaders/picture.grade.glsl'
import finish from '../shaders/picture.finish.glsl'
import screenVertex from '../shaders/picture.screen.vert'
import joinFragment from '../shaders/picture.join.frag'
import ripplesFragment from '../shaders/picture.ripples.frag'
import fluxFragment from '../shaders/picture.flux.frag'
import beamsFragment from '../shaders/picture.beams.frag'
import seaFragment from '../shaders/picture.sea.frag'
import floorVertex from '../shaders/picture.floor.vert'
import floorFragment from '../shaders/picture.floor.frag'
import cardVertex from '../shaders/picture.card.vert'
import cardFragment from '../shaders/picture.card.frag'
import fishVertex from '../shaders/picture.fish.vert'
import fishFragment from '../shaders/picture.fish.frag'

// The 2.5D picture: the reef as flat cards that build/picture took from the three-dimensional
// one, set up one behind another in the same places. The current bends the cards of the soft
// corals. The caustics are recorded once at the start, the rays are drawn small.
const levels=[
  {pixels:1.3e6,steps:8,motes:300},
  {pixels:2.1e6,steps:8,motes:510},
  {pixels:3.8e6,steps:12,motes:710},
  {pixels:9e6,steps:16,motes:880}
]
const units=['reef','reefLight','ground','groundLight','ripples','film','flux','beams','colour','cover']
const near=.1,far=40
// How many fish.
const amounts={none:0,few:.45,some:1,many:1.8,most:2.7}
// Caustics: points of the four metre pattern, pictures of the film and its length in seconds.
const fluxSize=256,pictures=256,round=28
// The waves with whole turns in that time. They travel on when the film is shown.
const looped=waves.replace('p+=vec2(.127,-.043)*t;','')
  .replace(/,(-?[\d.]+),offset/g,(_,speed)=>','+(Math.round(speed*round/6.2831853)*6.2831853/round).toFixed(7)+',offset')

// Works in pieces with a breath after each, like the three-dimensional reef in spatial.js. Returns the same
// kind of scene, or null where the video card cannot draw it.
async function* build(canvas,settings,{hour,moment,progress,level:first=2}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'low-power'})
  if(!gl)return null
  function repeatable(){
    let seed=35739
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  }
  const smoothLight=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')

  // attributes: names by their location. The shaders are written for three.js and need its names.
  function program(attributes,vertex,fragment,defines=''){
    const id=gl.createProgram(),head='#version 300 es\nprecision highp float;\nprecision highp int;\nprecision mediump sampler2DArray;\n#define texture2D texture\n'+defines
    for(const [type,source] of [
      [gl.VERTEX_SHADER,head+'#define attribute in\n#define varying out\nuniform mat4 projectionMatrix,viewMatrix;\n'+vertex],
      [gl.FRAGMENT_SHADER,head+'#define varying in\n#define gl_FragColor painted\nout vec4 painted;\n'+fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      gl.attachShader(id,shader)
      gl.deleteShader(shader)
    }
    attributes.forEach((name,at)=>name&&gl.bindAttribLocation(id,at,name))
    gl.linkProgram(id)
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)&&!gl.isContextLost())
      throw new Error([gl.getProgramInfoLog(id),...gl.getAttachedShaders(id).map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
    gl.useProgram(id)
    const uniforms=[]
    for(let i=gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i-->0;){
      const {name,type}=gl.getActiveUniform(id,i),at=gl.getUniformLocation(id,name),unit=units.indexOf(name)
      if(unit>=0)gl.uniform1i(at,unit)
      else uniforms.push([name.replace('[0]',''),at,{[gl.FLOAT]:'1f',[gl.INT]:'1i',[gl.FLOAT_VEC2]:'2fv',[gl.FLOAT_VEC3]:'3fv',[gl.FLOAT_VEC4]:'4fv',[gl.FLOAT_MAT4]:'Matrix4fv'}[type]])
    }
    return {id,uniforms}
  }
  function use({id,uniforms},values){
    gl.useProgram(id)
    for(const [name,at,type] of uniforms){
      if(type==='Matrix4fv')gl.uniformMatrix4fv(at,false,values[name])
      else gl['uniform'+type](at,values[name])
    }
  }
  // Runs main of a shader made for the three-dimensional reef first.
  const after=(source,more)=>source.replace('void main(','void place(')+'void main(){place();'+more+'}'
  function buffer(kind,data,usage=gl.STATIC_DRAW){
    const id=gl.createBuffer()
    gl.bindBuffer(kind,id)
    gl.bufferData(kind,data,usage)
    return id
  }
  // sizes: numbers of the attributes from the given location on. each: 1 for one value per instance.
  function attributes(at,sizes,each=0){
    const stride=sizes.reduce((a,b)=>a+b)*4
    sizes.reduce((offset,size)=>{
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at,size,gl.FLOAT,false,stride,offset)
      gl.vertexAttribDivisor(at++,each)
      return offset+size*4
    },0)
  }
  function mesh(numbers,sizes,indices){
    const array=gl.createVertexArray()
    gl.bindVertexArray(array)
    buffer(gl.ARRAY_BUFFER,numbers)
    attributes(0,sizes)
    if(indices)buffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    return {array,count:indices?.length}
  }
  const store=meshes.buffer.byteLength===meshes.length&&!meshes.byteOffset?meshes.buffer:meshes.slice().buffer
  function stored(name,sizes){
    const [from,count,then,corners]=baked.parts[name]
    return mesh(new Float32Array(store,from,count),sizes,new Uint16Array(store,then,corners))
  }
  // Rows from the back to the front: near waves cover far ones.
  function grid(columns,rows){
    const points=[],corners=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      points.push(i/columns,1-j/rows)
      const a=j*(columns+1)+i
      if(i<columns&&j<rows)corners.push(a,a+columns+1,a+1,a+1,a+columns+1,a+columns+2)
    }
    return [points,corners]
  }
  function texture(name,low=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE,kind=gl.TEXTURE_2D){
    const id=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+units.indexOf(name))
    gl.bindTexture(kind,id)
    gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,low)
    gl.texParameteri(kind,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(kind,gl.TEXTURE_WRAP_S,wrap)
    gl.texParameteri(kind,gl.TEXTURE_WRAP_T,wrap)
    return id
  }
  // A texture that is drawn into.
  function canvasOf(name,width,height,format,mips,wrap){
    const id=texture(name,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR,wrap)
    gl.texStorage2D(gl.TEXTURE_2D,mips?Math.floor(Math.log2(Math.max(width,height)))+1:1,format,width,height)
    const frame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0)
    return {id,frame,width,height,name,mips}
  }
  const empty=gl.createVertexArray()
  function fill(target,shader,values={}){
    gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame)
    gl.viewport(0,0,target.width,target.height)
    use(shader,values)
    gl.bindVertexArray(empty)
    gl.drawArrays(gl.TRIANGLES,0,3)
    if(target.mips)mipmaps(target)
  }
  function mipmaps({name}){
    gl.activeTexture(gl.TEXTURE0+units.indexOf(name))
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  // The browser unpacks the pictures beside the page, all at once.
  const painted=await Promise.all([reefImage,reefCover,reefLight,floorImage,floorCover,floorLight].map(async source=>{
    const image=new Image()
    image.src=source
    await image.decode()
    return image
  }))
  // The page builds the picture again when the video card is back.
  if(gl.isContextLost())return null
  yield progress(.3)
  function upload(name,image,format,low){
    const id=texture(name,low)
    gl.texImage2D(gl.TEXTURE_2D,0,format,format===gl.R8?gl.RED:format===gl.SRGB8_ALPHA8?gl.RGBA:gl.RGB,gl.UNSIGNED_BYTE,image)
    return id
  }
  const join=program([],screenVertex,joinFragment)
  function joined(name,image,cover){
    const parts=[upload('colour',image,gl.SRGB8_ALPHA8),upload('cover',cover,gl.R8)]
    const target=canvasOf(name,image.naturalWidth,image.naturalHeight,gl.SRGB8_ALPHA8,true)
    fill(target,join)
    gl.deleteFramebuffer(target.frame)
    for(const id of parts)gl.deleteTexture(id)
  }
  const [reef,cover,light,ground,shore,groundLight]=painted
  gl.disable(gl.DITHER)
  joined('reef',reef,cover)
  joined('ground',ground,shore)
  for(const [name,image] of [['reefLight',light],['groundLight',groundLight]]){
    upload(name,image,gl.RGB8,gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  fill(canvasOf('ripples',512,512,gl.RGBA8,true,gl.REPEAT),program([],screenVertex,ripplesFragment))

  const graded=vertex=>grade+after(vertex,'grade();')
  const programs={
    film:program(['position'],looped+causticsVertex.replace('void main','attribute vec3 position;\nvoid main'),causticsFragment),
    flux:program([],screenVertex,fluxFragment),
    beams:program([],screenVertex,scatter+beamsFragment),
    sea:program(['uv'],'attribute vec2 uv;\n'+waves+graded(surfaceVertex),finish+column+seaLight+seaFragment),
    floor:program(['place'],grade+floorVertex,finish+column+floorFragment),
    cards:program(['place','uv','push','within'],grade+current+cardVertex,finish+cardFragment),
    motes:program(['position',null,null,null,'origin'],'attribute vec3 position;\n'+graded(moteVertex),finish+after(moteFragment,'gl_FragColor.rgb=finish(gl_FragColor.rgb);'))
  }
  const swimmers=[0,1,2,3].map(species=>program(['position','uv','part','normal','instanceMatrix',null,null,null,'swim'],
    grade+fishVertex+swim+`void main(){
      animateFish(position);
      gl_Position=projectionMatrix*viewMatrix*vec4(location,1.);
      // The matrix is wider than high, normals go the other way.
      mat3 m=mat3(instanceMatrix);
      facing=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      grade();
    }`,finish+scales+'uniform vec3 sunTint;\n'+fishFragment,'#define SPECIES '+species+'\n'))

  yield progress(.6)
  const [seaPoints,seaCorners]=grid(96,72)
  const sea=mesh(new Float32Array(seaPoints),[2],new Uint16Array(seaCorners))
  const [sheet,sheetCorners]=grid(180,180)
  const net=mesh(new Float32Array(sheet.map(v=>(v-.5)*5)),[2],new Uint16Array(sheetCorners))
  const floor=stored('floor',[3]),cards=stored('cards',[3,2,4,2])
  // The usual shoals come first: the specks lie in the same places for any number of fish.
  const random=repeatable()
  let life=shoals(random,baked.obstacles),kept='some'
  const fish=life.groups.map(({species},i)=>{
    const body=stored('fish'+species,[3,2,1,3]),places=gl.createBuffer(),strokes=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,places)
    attributes(4,[4,4,4,4],1)
    gl.bindBuffer(gl.ARRAY_BUFFER,strokes)
    attributes(8,[3],1)
    return {...body,species,update(){
      const {poses,swim,count}=life.groups[i]
      for(const [id,data] of [[places,poses],[strokes,swim]]){
        gl.bindBuffer(gl.ARRAY_BUFFER,id)
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
      }
      return count
    }}
  })
  const motes=mesh(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),[3])
  buffer(gl.ARRAY_BUFFER,specks(random))
  attributes(4,[4],1)

  const flux=canvasOf('flux',fluxSize,fluxSize,gl.R8,true,gl.REPEAT)
  let level,beams,begun=false
  const {eye,update,dispose}=drift(settings)
  const projection=new Float32Array(16),camera=new Float32Array(16)
  const values={projectionMatrix:projection,viewMatrix:camera,cameraPosition:[0,0,0],view:[1,1,0],pixel:[1,1],
    shadows:new Float32Array(6),fluxLod:Math.log2(fluxSize/512),drift:[0,0],moment:0,layers:pictures,fluxPixel:1,steps:8,t:0,
    sunWay:[0,1,0],sunLight:0,skyLight:[0,0,0],bright:1,rays:1,flowing:1,carried:0}

  function resize(across,down){
    level=levels[api.level]
    const scale=Math.min(devicePixelRatio,Math.sqrt(level.pixels/(across*down)))*api.scale
    const w=Math.max(1,Math.round(scale*across)),h=Math.max(1,Math.round(scale*down))
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    if(beams){gl.deleteFramebuffer(beams.frame);gl.deleteTexture(beams.id)}
    beams=canvasOf('beams',Math.ceil(w/6),Math.ceil(h/6),smoothLight?gl.R16F:gl.R8)
    const {width,height,shift}=lens()
    projection.set([2/width,0,0,0, 0,2/height,0,0, 0,shift,-(far+near)/(far-near),-1, 0,0,-2*far*near/(far-near),0])
    values.view=[width,height,shift]
    values.pixel=[1/w,1/h]
    values.steps=level.steps
    values.fluxPixel=fluxSize*.3*height/h
  }
  function step(dt){
    if(settings.fish!==kept)gather(values.t)
    values.carried+=dt*settings.current/100
    go(values.t+dt,dt)
  }
  // The fish for a moment from nothing: they swim for a while to find their ways.
  function gather(t){
    kept=settings.fish
    life=shoals(repeatable(),baked.obstacles,amounts[kept])
    let from=Math.max(0,t-10)
    for(;from<t-.05;from+=.05)life.move(from,.05)
    life.move(t,0)
  }
  function go(t,dt){
    values.t=t
    update(t,dt)
    if(dt)life.move(t,dt)
    // The camera of lens.js: moved aside and turned back a little.
    const a=eye.x*turn,b=-eye.y*turn,c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),e=Math.sin(b)
    const {x,y}=eye,rows=[[c,s*e,-s*d],[0,d,e],[s,-c*e,c*d]]
    for(let i=0;i<3;i++){
      for(let j=0;j<3;j++)camera[j*4+i]=rows[i][j]
      camera[12+i]=-(rows[i][0]*x+rows[i][1]*y)
    }
    camera[15]=1
    values.cameraPosition=[x,y,0]
    // Without fish their shadows fall far away.
    for(let i=0;i<2;i++){const p=life.shadows[i];values.shadows.set(p?[p.x,p.y,p.z]:[0,99,0],i*3)}
    values.moment=t/round%1*pictures
    // In patterns of four metres.
    values.drift=[.127*t/4%1,-.043*t/4%1]
  }
  function shine(hour){
    const {altitude,cycle,direct,sourceAngle,sunTint}=daylight(hour,moons[settings.moon])
    const way=[sourceAngle[0]*11,5+Math.abs(altitude)*4,2],length=Math.hypot(...way)
    const sky=1.36+.74*cycle[0]+.24*cycle[2]
    Object.assign(values,{cycle,direct,sourceAngle,sunTint,sunWay:way.map(v=>v/length),sunLight:2.65*direct+cycle[3]*1.04,skyLight:[sky,sky,sky],
      bright:settings.light/100,rays:settings.rays/100,flowing:settings.current/100})
  }
  function draw({array,count}){
    gl.bindVertexArray(array)
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
  }
  // What the waves throw on the ground, by caustics.vert of the three-dimensional reef.
  const film=texture('film',gl.LINEAR,gl.REPEAT,gl.TEXTURE_2D_ARRAY),frame=gl.createFramebuffer()
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.R8,fluxSize,fluxSize,pictures)
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.viewport(0,0,fluxSize,fluxSize)
  gl.clearColor(0,0,0,1)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  for(let i=0;i<pictures;i++){
    gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,film,0,i)
    gl.clear(gl.COLOR_BUFFER_BIT)
    use(programs.film,{t:i/pictures*round,sourceAngle:[0,.5]})
    draw(net)
  }
  gl.deleteFramebuffer(frame)

  yield progress(.9)

  function paint(hour){
    if(settings.fish!==kept){gather(values.t);go(values.t,0)}
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    shine(hour)
    fill(flux,programs.flux,values)
    fill(beams,programs.beams,values)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.depthMask(true)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    // The sea hides the open water behind it.
    use(programs.sea,values)
    draw(sea)
    use(programs.floor,values)
    draw(floor)
    // The cards lie in the right order already. They leave their distance for the fish.
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.depthFunc(gl.ALWAYS)
    use(programs.cards,values)
    draw(cards)
    gl.depthFunc(gl.LEQUAL)
    for(const {array,count,species,update} of fish){
      const number=update()
      if(!number)continue
      use(swimmers[species],values)
      gl.bindVertexArray(array)
      gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,number)
    }
    gl.depthMask(false)
    use(programs.motes,values)
    gl.bindVertexArray(motes.array)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(level.motes*settings.plankton/100))
  }
  // level: number of the detail, scale: share of its resolution. Call resize after a change.
  const api={gl,levels:levels.length,level:first,scale:1,resize,step,draw:paint,
    get time(){return values.t},
    // Moves to a moment. A short way ahead is played, otherwise, and at first, the fish begin anew.
    seek(t){
      if(!begun||t<values.t||t-values.t>1.5){
        begun=true
        gather(t)
        values.carried=t*settings.current/100
        go(t,0)
      }else while(values.t<t-1e-6)step(Math.min(1/60,t-values.t))
    },
    // The page gives the whole context back.
    dispose}
  resize(innerWidth,innerHeight)
  api.seek(moment)
  paint(hour())
  yield progress(1)
  return api
}
globalThis.oceanVersions={...globalThis.oceanVersions,'2.5d':build}
