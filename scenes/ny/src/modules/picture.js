import {light} from './light.js'
import vertex from '../shaders/screen.vert'
import fragment from '../shaders/room.frag'
import evening from '../assets/picture/evening.jpg'
import day from '../assets/picture/day.jpg'
import off from '../assets/picture/off.jpg'
import masks from '../assets/picture/masks.png'
import masks2 from '../assets/picture/masks2.png'
import glow from '../assets/picture/glow.png'
import shade from '../assets/picture/shade.png'
import glyphs from '../assets/picture/glyphs.png'

// The whole room is one shader over two paintings and their masks, made by build/picture.
const images={uPlate:evening,uDayPlate:day,uOff:off,uMasks:masks,uMasks2:masks2,uGlow:glow,uShade:shade,uGlyphs:glyphs}
const own=2752/1536
// Most pixels of the picture for the quality levels.
const pixels={eco:1.44e6,high:4.2e6,ultra:8.3e6}

async function* build(canvas,settings,{moment,today,progress}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl)return null
  const names=Object.keys(images)
  for(const [unit,name] of names.entries()){
    const image=new Image()
    image.src=images[name]
    await image.decode()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    yield progress((unit+1)/(names.length+1))
  }
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)&&!gl.isContextLost())
    throw new Error([gl.getProgramInfoLog(program),...gl.getAttachedShaders(program).map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
  gl.useProgram(program)
  // Corners in a buffer: without one, OpenGL of the desktop complains about every picture.
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  const uniforms={}
  for(let i=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i-->0;){
    const {name}=gl.getActiveUniform(program,i)
    uniforms[name]=gl.getUniformLocation(program,name)
  }
  for(const [unit,name] of names.entries())gl.uniform1i(uniforms[name],unit)
  yield progress(1)

  let time=moment
  const api={gl,scale:1,
    get time(){return time},
    step(dt){time+=dt},
    seek(t){time=t},
    resize(width,height){
      const ratio=Math.min(devicePixelRatio||1,2)
      const scale=ratio*Math.min(1,Math.sqrt(pixels[settings.quality]/(width*height*ratio*ratio)))*api.scale
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h)
    },
    draw(hour){
      const {width,height}=canvas,x=Math.min(1,width/height/own),y=Math.min(1,own*height/width)
      const values={...light(hour,time,today(),settings),uCover:[x,y],uOffset:[(1-x)/2,(1-y)/2],uResolution:[width,height]}
      for(const [name,value] of Object.entries(values)){
        if(typeof value==='number')gl.uniform1f(uniforms[name],value)
        else gl.uniform2fv(uniforms[name],value)
      }
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    // The page gives the whole context back.
    dispose(){}}
  return api
}
globalThis.nyScene=build
