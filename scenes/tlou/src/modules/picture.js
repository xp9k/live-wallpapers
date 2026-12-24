import {detail} from './detail.js'
import {view} from './layout.js'
import {ranges} from './settings.js'
import motion from '../assets/picture/motion.json'
import roomImage from '../assets/picture/room.webp'
import leftImage from '../assets/picture/curtain-left.webp'
import rightImage from '../assets/picture/curtain-right.webp'
import leavesImage from '../assets/picture/leaves.webp'
import lightImage from '../assets/picture/light.webp'
import panesImage from '../assets/picture/panes.webp'
import place from '../shaders/picture.glsl'
import tone from '../shaders/picture.tone.glsl'
import roomVertex from '../shaders/picture.room.vert'
import roomFragment from '../shaders/picture.room.frag'
import leafVertex from '../shaders/picture.leaf.vert'
import leafFragment from '../shaders/picture.leaf.frag'
import clothVertex from '../shaders/picture.cloth.vert'
import clothFragment from '../shaders/picture.cloth.frag'
import dustVertex from '../shaders/picture.dust.vert'
import dustFragment from '../shaders/picture.dust.frag'
import flyVertex from '../shaders/picture.firefly.vert'
import flyFragment from '../shaders/picture.firefly.frag'

// The 2.5D picture: a painted room with see-through curtains and leaves that hang in front of it
// as layers of their own. Nothing is simulated here. The motion of the cloth was recorded from the
// three-dimensional room by build/picture and comes as a few shapes, mixed anew for every frame.
const {width,height}=view, {count,rate,frames}=motion
const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
const bytes=text=>Uint8Array.from(atob(text),sign=>sign.charCodeAt(0)).buffer
// The gusts of wind.js.
const gust=t=>smooth(-1.2,1.6,Math.sin(t*.23)+.6*Math.sin(t*.41+1.7)+.35*Math.sin(t*.97+.4))
// Four neighbours of a curve and their shares at a place between the middle two.
const between=f=>[f*(-1+f*(2-f))/2,1+f*f*(3*f-5)/2,f*(1+f*(4-3*f))/2,f*f*(f-1)/2]

// Daylight and the golden hour, each 0..1: sunrise at 6, sunset at 20.
function daylight(hour){
  const past=hour-6,sun=past>=0&&past<=14?Math.sin(past/14*Math.PI):-Math.sin((past+10)%24/10*Math.PI)
  return [smooth(-.35,.2,sun),smooth(-.3,.02,sun)*(1-smooth(.04,.5,sun))]
}
// Points of the cloth four times as dense as the recorded ones: place, then its share in every shape.
function weave({area:[left,top,wide,high],modes}){
  const [columns,rows]=motion.grid,shape=new Int8Array(bytes(modes)),fine=4,size=2+3*count
  const across=(columns-1)*fine+1,down=(rows-1)*fine+1,points=new Float32Array(across*down*size),index=[]
  const clamp=(k,most)=>Math.max(0,Math.min(most,k))
  for(let j=0,n=0;j<down;j++)for(let i=0;i<across;i++,n+=size){
    points[n]=left+wide*i/(across-1);points[n+1]=top+high*j/(down-1)
    const a=Math.min(columns-2,Math.floor(i/fine)),b=Math.min(rows-2,Math.floor(j/fine))
    const kx=between(i/fine-a),ky=between(j/fine-b)
    for(let q=0;q<4;q++)for(let p=0;p<4;p++){
      const share=kx[p]*ky[q]/127,from=(clamp(b+q-1,rows-1)*columns+clamp(a+p-1,columns-1))*3
      for(let m=0;m<count;m++)for(let c=0;c<3;c++)points[n+2+3*m+c]+=share*shape[m*columns*rows*3+from+c]
    }
    if(i&&j){const k=j*across+i;index.push(k-across-1,k-across,k-1,k-1,k-across,k)}
  }
  return {points,index:new Uint16Array(index)}
}
// How much of every shape the moment holds.
function mix({scale,curves},t,wind,out){
  const at=t*rate,first=Math.floor(at),share=between(at-first)
  for(let m=0;m<count;m++){
    out[m]=0
    for(let k=0;k<4;k++)out[m]+=share[k]*curves[((first+k-1)%frames+frames)%frames*count+m]
    out[m]*=scale/32767*wind
  }
  return out
}

async function* build(canvas,settings,{moment,progress}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl)return null
  function program(vertex,fragment){
    const id=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,place+vertex],[gl.FRAGMENT_SHADER,fragment]]){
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
      const {name}=gl.getActiveUniform(id,i)
      uniforms[name.replace('[0]','')]=gl.getUniformLocation(id,name)
    }
    for(const [unit,name] of ['room','light','leftCloth','rightCloth','cards','panes'].entries())if(uniforms[name])gl.uniform1i(uniforms[name],unit)
    return {id,uniforms}
  }
  // sizes: numbers of every attribute in their order. each: 1 for one value per instance.
  function buffers(data,sizes,index,each=0){
    const array=gl.createVertexArray(),stride=sizes.reduce((a,b)=>a+b)*4
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    sizes.reduce((offset,size,n)=>{
      gl.enableVertexAttribArray(n)
      gl.vertexAttribPointer(n,size,gl.FLOAT,false,stride,offset)
      gl.vertexAttribDivisor(n,each)
      return offset+size*4
    },0)
    if(index){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
    }
    return {array,count:index?.length}
  }
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  const sharp=gl.getExtension('EXT_texture_filter_anisotropic'),images=[roomImage,lightImage,leftImage,rightImage,leavesImage,panesImage]
  for(const [unit,source] of images.entries()){
    const image=new Image()
    image.src=source
    await image.decode()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    if(sharp)gl.texParameteri(gl.TEXTURE_2D,sharp.TEXTURE_MAX_ANISOTROPY_EXT,2)
    yield progress((unit+1)/(images.length+1))
  }
  const cloth=clothVertex.replaceAll('COUNT',count)
    .replace('SHAPES',Array.from({length:count},(_,m)=>`layout(location=${m+1}) in vec3 shape${m};`).join(''))
    .replace('MIXED',Array.from({length:count},(_,m)=>`shares[${m}]*shape${m}`).join('+'))
  const programs={room:program(roomVertex,tone+roomFragment),leaf:program(leafVertex,tone+leafFragment),cloth:program(cloth,tone+clothFragment),
    dust:program(dustVertex,dustFragment),fly:program(flyVertex,flyFragment)}
  const full=gl.createVertexArray()
  const leaves=buffers(new Float32Array(motion.leaves.flat()),[4,2,2],null,1)
  const curtains=[motion.right,motion.left].map((one,n)=>{
    const {points,index}=weave(one)
    return {...one,curves:new Int16Array(bytes(one.curves)),mesh:buffers(points,[2,...Array(count).fill(3)],index),
      side:n?0:1,shares:new Float32Array(count)}
  })
  let seed=42017
  const most=Math.max(ranges.fireflies[1],Math.round(detail.ultra.motes*4))
  const motes=buffers(Float32Array.from({length:most*4},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }),[4])
  let time=moment,level=detail[settings.quality],values
  function use({id,uniforms}){
    gl.useProgram(id)
    for(const [name,value] of Object.entries(values)){
      const at=uniforms[name]
      if(!at)continue
      if(typeof value==='number')gl.uniform1f(at,value)
      else gl['uniform'+value.length+'fv'](at,value)
    }
    return uniforms
  }
  function resize(w,h){
    level=detail[settings.quality]
    const ratio=Math.min(devicePixelRatio||1,2)
    const scale=ratio*Math.min(1,Math.sqrt(level.pixels/(w*h*ratio*ratio)))*api.scale
    const x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale))
    if(canvas.width!==x||canvas.height!==y){canvas.width=x;canvas.height=y}
    gl.viewport(0,0,x,y)
  }
  function draw(hour){
    const aspect=canvas.width/canvas.height,own=width/height,w=Math.min(1,aspect/own),h=Math.min(1,own/aspect)
    const [day,gold]=daylight(hour)
    // The wind of the record: its end melts into its beginning in the same way.
    const loop=frames/rate,t=time%loop,tail=12
    const blow=.12+.88*(t<tail?gust(20+t+loop)+(gust(20+t)-gust(20+t+loop))*smooth(0,tail,t):gust(20+t))
    // Clocks that run for days would be too coarse for the video card: all rates are whole hundredths.
    values={cut:[(1-w)*view.focus,(1-h)/2,w,h],time:time%(200*Math.PI),blow:blow*settings.wind,wind:settings.wind,
      day,gold,bright:settings.light,dust:settings.dust,pixel:canvas.height/h/1080}
    gl.disable(gl.BLEND)
    use(programs.room)
    gl.bindVertexArray(full)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.BLEND)
    if(day<1&&settings.fireflies){
      use(programs.fly)
      gl.blendFunc(gl.ONE,gl.ONE)
      gl.bindVertexArray(motes.array)
      gl.drawArrays(gl.POINTS,0,settings.fireflies)
    }
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    use(programs.leaf)
    gl.bindVertexArray(leaves.array)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,motion.leaves.length)
    const uniforms=use(programs.cloth)
    for(const one of curtains){
      gl.bindVertexArray(one.mesh.array)
      // In a storm the folds of a flat picture must not turn over.
      gl.uniform1fv(uniforms.shares,mix(one,t,Math.min(settings.wind,.5+settings.wind/2),one.shares))
      gl.uniform4fv(uniforms.area,one.area)
      // The right curtain lets its shadow fall on the wall first.
      for(let layer=one.side;layer>=0;layer--){
        gl.uniform1i(uniforms.layer,one.side+layer)
        gl.drawElements(gl.TRIANGLES,one.mesh.count,gl.UNSIGNED_SHORT,0)
      }
    }
    if(settings.dust){
      use(programs.dust)
      gl.bindVertexArray(motes.array)
      gl.drawArrays(gl.POINTS,0,level.motes*4)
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
globalThis.tlouVersions={...globalThis.tlouVersions,'2.5d':build}
