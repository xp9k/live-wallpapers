import {detail} from './detail.js'
import {view} from './layout.js'
import {ranges} from './settings.js'
import {sunAt,moonAt,sunlight,moonlight,skylightAt} from './heavens.js'
import {fly,shine,smooth} from './flight.js'
import baked from '../assets/picture/scene.json'
import skyImage from '../assets/picture/sky.webp'
import beamImage from '../assets/picture/beam.webp'
import facingImage from '../assets/picture/facing.webp'
import times1Image from '../assets/picture/times-1.webp'
import times2Image from '../assets/picture/times-2.webp'
import bounceImage from '../assets/picture/bounce.webp'
import mistImage from '../assets/picture/mist.webp'
import depthImage from '../assets/picture/depth.webp'
import plantsImage from '../assets/picture/plants.webp'
import swayImage from '../assets/picture/sway.webp'
import film from '../shaders/picture.film.glsl'
import place from '../shaders/picture.place.glsl'
import screenVertex from '../shaders/picture.screen.vert'
import lightFragment from '../shaders/picture.light.frag'
import developFragment from '../shaders/picture.develop.frag'
import showFragment from '../shaders/picture.show.frag'
import leafVertex from '../shaders/picture.leaf.vert'
import leafFragment from '../shaders/picture.leaf.frag'
import dustVertex from '../shaders/picture.dust.vert'
import dustFragment from '../shaders/picture.dust.frag'
import flyVertex from '../shaders/picture.fly.vert'
import flyFragment from '../shaders/picture.fly.frag'
import sparkVertex from '../shaders/picture.spark.vert'
import sparkFragment from '../shaders/picture.spark.frag'

// The 2.5D picture: the cave as a painting that knows its light. build/picture took from the
// three-dimensional cave how every pixel answers to the sky and to the beam, and when the beam
// reaches it. The light of an hour is mixed out of that once and then only shown; in every frame
// just the haze, the plants, the dust and the fireflies move.
const {scale}=baked
const single=new Set(['facing','mist','depth'])
const images={sky:skyImage,beam:beamImage,facing:facingImage,times1:times1Image,times2:times2Image,bounce:bounceImage,mist:mistImage,depth:depthImage,plants:plantsImage,sway:swayImage}
const units=[...Object.keys(images),'cloud','light','fog','leaf','picture','drift','leaves']
const lamps=12

function daylight(hour,bright){
  const sun=sunAt(hour,vector()),day=sun.y>=0,body=day?sun:moonAt(hour,vector())
  // As shine() of light.js.
  const at=((hour%24+24)%24)*10,k=Math.floor(at),{exposures}=baked
  const exposure=Math.exp(exposures[k]+(exposures[Math.min(240,k+1)]-exposures[k])*(at-k))*bright
  const force=(day?sunlight(sun.y):moonlight(body.y)).map(v=>v*smooth(body.y,.12,.3)*exposure)
  const own=day?hour:(hour+12)%24
  return {body:[body.x,body.y,body.z],bodyLight:force,skyLight:skylightAt(sun.y).map(v=>v*exposure),
    angle:(own-12)*Math.PI/12,way:(own-baked.first)/(baked.last-baked.first),
    night:smooth(-sun.y,.06,.24),dim:smooth(-sun.y,0,.3)}
}
const vector=()=>({set(x,y,z){this.x=x;this.y=y;this.z=z;return this}})

async function* build(canvas,settings,{hour,moment,progress}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  // The light is mixed in pictures of half floats.
  if(!gl||!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return null
  function program(vertex,fragment){
    const id=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+source)
      gl.compileShader(shader)
      gl.attachShader(id,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(id)
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)&&!gl.isContextLost())
      throw new Error([gl.getProgramInfoLog(id),...gl.getAttachedShaders(id).map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
    gl.useProgram(id)
    const uniforms={}
    for(let i=gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i--;){
      const {name}=gl.getActiveUniform(id,i),at=gl.getUniformLocation(id,name),unit=units.indexOf(name)
      if(unit<0)uniforms[name]=at;else gl.uniform1i(at,unit)
    }
    return {id,uniforms}
  }
  function use({id,uniforms},values){
    gl.useProgram(id)
    for(const [name,at] of Object.entries(uniforms)){
      const value=values[name]
      if(typeof value==='number')gl.uniform1f(at,value)
      else gl['uniform'+value.length+'fv'](at,value)
    }
  }
  // sizes: numbers of every attribute in their order. each: 1 for one value per instance.
  function buffer(data,sizes,each,usage=gl.STATIC_DRAW){
    const array=gl.createVertexArray(),id=gl.createBuffer(),stride=sizes.reduce((a,b)=>a+b)*4
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER,id)
    gl.bufferData(gl.ARRAY_BUFFER,data,usage)
    sizes.reduce((offset,size,n)=>{
      gl.enableVertexAttribArray(n)
      gl.vertexAttribPointer(n,size,gl.FLOAT,false,stride,offset)
      gl.vertexAttribDivisor(n,each)
      return offset+size*4
    },0)
    return {array,data,fill(count){
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER,id)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*stride/4)
    }}
  }
  function texture(name,low,wrap=gl.CLAMP_TO_EDGE){
    const id=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+units.indexOf(name))
    gl.bindTexture(gl.TEXTURE_2D,id)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,low)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,low===gl.NEAREST?low:gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
    return id
  }
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  // The browser unpacks the pictures beside the page, all at once.
  const waiting=Object.entries(images).map(([name,source])=>{
    const image=new Image()
    image.src=source
    return [name,image,image.decode()]
  })
  for(const [n,[name,image,ready]] of waiting.entries()){
    await ready
    const mips=['sky','beam'].includes(name)
    texture(name,mips?gl.LINEAR_MIPMAP_LINEAR:name.startsWith('times')?gl.NEAREST:gl.LINEAR)
    if(single.has(name))gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,image)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    if(mips)gl.generateMipmap(gl.TEXTURE_2D)
    yield progress((n+1)/(waiting.length+1))
  }
  let seed=20261224
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  texture('cloud',gl.LINEAR,gl.REPEAT)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,64,64,0,gl.RED,gl.UNSIGNED_BYTE,Uint8Array.from({length:4096},()=>random()*256))
  // The light of the hour, straight and developed.
  const mixed=[['light',gl.LINEAR_MIPMAP_LINEAR,'RGBA16F'],['fog',gl.LINEAR_MIPMAP_LINEAR,'RGBA16F'],['leaf',gl.NEAREST,'RGBA16F']]
  const ready=[['picture',gl.NEAREST,'RGB10_A2'],['drift',gl.NEAREST,'RGBA8'],['leaves',gl.LINEAR,'RGBA8']]
  const formats={RGBA16F:[gl.RGBA,gl.HALF_FLOAT],RGB10_A2:[gl.RGBA,gl.UNSIGNED_INT_2_10_10_10_REV],RGBA8:[gl.RGBA,gl.UNSIGNED_BYTE]}
  const [mixing,developing]=[mixed,ready].map(list=>{
    const id=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,id)
    list.forEach(([name,filter],n)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+n,gl.TEXTURE_2D,texture(name,filter),0))
    gl.drawBuffers(list.map((_,n)=>gl.COLOR_ATTACHMENT0+n))
    return id
  })
  const programs={light:program(screenVertex,lightFragment),develop:program(screenVertex,film+developFragment),show:program(screenVertex,showFragment),
    leaf:program(place+leafVertex,leafFragment),dust:program(place+dustVertex,film+dustFragment),fly:program(place+flyVertex,film+flyFragment),
    spark:program(place+sparkVertex,film+place+sparkFragment)}
  const full=gl.createVertexArray(),[columns,rows]=baked.cells
  const cells=buffer(new Float32Array(baked.plants.flatMap(n=>[n%columns/columns,Math.floor(n/columns)/rows,1/columns,1/rows])),[4],1)
  const most=Math.round(detail.ultra.motes*ranges.dust[1])
  const motes=buffer(Float32Array.from({length:most*7},(_,i)=>{
    // As dust.js: most are fine, a few are fibres and flakes.
    const v=random()
    return i%7===3?.35+.65*v*v*v:i%7===4?.4+.6*v:v
  }),[3,4],0)
  const flies=buffer(new Float32Array(ranges.fireflies[1]*8),[4,4],1,gl.DYNAMIC_DRAW)
  const sparks=buffer(new Float32Array(lamps*4),[4],1,gl.DYNAMIC_DRAW)
  let time=moment,level=detail[settings.quality],cut=[0,0,1,1],light,shown=null,here={}
  function resize(w,h){
    level=detail[settings.quality]
    const ratio=Math.min(devicePixelRatio||1,2)
    const share=ratio*Math.min(1,Math.sqrt(level.pixels/(w*h*ratio*ratio)))*api.scale
    const x=Math.max(1,Math.round(w*share)),y=Math.max(1,Math.round(h*share))
    if(shown&&canvas.width===x&&canvas.height===y)return
    canvas.width=x;canvas.height=y
    for(const [name,,format] of [...mixed,...ready]){
      gl.activeTexture(gl.TEXTURE0+units.indexOf(name))
      gl.texImage2D(gl.TEXTURE_2D,0,gl[format],x,y,0,...formats[format],null)
    }
    const aspect=x/y,own=view.width/view.height,wide=Math.min(1,aspect/own),high=Math.min(1,own/aspect)
    cut=[(1-wide)*view.focus,(1-high)/2,wide,high]
    shown=''
  }
  // Mixes and develops the light when the hour, the brightness or the dust has changed visibly.
  function mix(hour){
    const now=[Math.round(hour*360),settings.light,settings.dust].join()
    if(now===shown)return
    shown=now
    light=daylight(hour,settings.light)
    gl.disable(gl.BLEND)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.bindVertexArray(full)
    gl.bindFramebuffer(gl.FRAMEBUFFER,mixing)
    use(programs.light,{cut,...light,haze:.0065*settings.dust,shaft:3.4+3.2*light.night,bounces:baked.bounces,mists:baked.mists,plantBeam:baked.plantBeam,
      skyTop:scale.sky,beamTop:scale.beam,bounceTop:scale.bounce,mistTop:scale.mist,mistSkyTop:scale.mistSky,plantsTop:scale.plants})
    gl.drawArrays(gl.TRIANGLES,0,3)
    for(const name of ['light','fog']){
      gl.activeTexture(gl.TEXTURE0+units.indexOf(name))
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,developing)
    use(programs.develop,{cut,dim:light.dim})
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  // Places and light of the flies that are awake; the brightest light their surroundings.
  function swarm(){
    const seen=[]
    let count=0
    for(const one of baked.flies.slice(0,settings.fireflies)){
      const out=smooth(light.night,one.order*.82,one.order*.82+.18)
      if(out<=0)continue
      const down=fly(one,time,here),power=out*shine(one,time,down)
      flies.data.set([here.x,here.y,here.z,one.size,power,one.number,1-smooth(down,.9,1),out],count++*8)
      seen.push([here.x,here.y,here.z,power])
    }
    // All give up what the first one left out has, so that none is switched on or off suddenly.
    seen.sort((a,b)=>b[3]-a[3])
    const rest=seen[lamps]?.[3]??0,near=seen.slice(0,lamps)
    near.forEach(([x,y,z,power],i)=>sparks.data.set([x,y,z,(power-rest)*.5],i*4))
    return [count,near.length]
  }
  function draw(hour){
    mix(hour)
    const {body,bodyLight}=light
    // Whole turns: the clouds repeat after 6400 seconds, everything else after 600 or 1200.
    const values={cut,body,bodyLight,time:time%6400,seed:Math.random()*10,swayTop:scale.sway,pixels:view.focal/view.height*canvas.height/cut[3]}
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.disable(gl.BLEND)
    use(programs.show,values)
    gl.bindVertexArray(full)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.BLEND)
    const [awake,bright]=light.night>.001&&settings.fireflies?swarm():[0,0]
    if(bright){
      sparks.fill(bright)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR)
      use(programs.spark,values)
      gl.bindVertexArray(sparks.array)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,bright)
    }
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    use(programs.leaf,{...values,time:time%600})
    gl.bindVertexArray(cells.array)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,baked.plants.length)
    const some=Math.min(most,Math.round(level.motes*settings.dust))
    if(some&&bodyLight[1]>1e-4){
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR)
      use(programs.dust,{...values,time:time%1200})
      gl.bindVertexArray(motes.array)
      gl.drawArrays(gl.POINTS,0,some)
    }
    if(awake){
      flies.fill(awake)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      use(programs.fly,values)
      gl.bindVertexArray(flies.array)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,awake)
    }
  }
  const api={gl,scale:1,resize,draw,
    get time(){return time},
    step(dt){time+=dt},
    seek(t){time=t},
    // The page gives the whole context back.
    dispose(){}}
  return api
}
globalThis.caveVersions={...globalThis.caveVersions,'2.5d':build}
