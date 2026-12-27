// Small helpers over WebGL 2 for the parts of the picture.
import common from '../shaders/common.glsl'
import {airflow} from './wind.js'

// One of the four corners of a quad, 0..1, in a vertex shader.
const corner='vec2 corner(){return vec2(gl_VertexID&1,gl_VertexID>>1);}\n'

export function staging(gl){
  const units=[]
  const unit=name=>{let n=units.indexOf(name);if(n<0)n=units.push(name)-1;return n}
  const sleep=ms=>new Promise(done=>setTimeout(done,ms))
  const parallel=gl.getExtension('KHR_parallel_shader_compile'),ahead=new Map()
  // outputs: names of what the vertex shader writes into a buffer (transform feedback), instead of a picture.
  function link(vertex,fragment,outputs){
    const id=gl.createProgram()
    if(outputs)gl.transformFeedbackVaryings(id,outputs,gl.INTERLEAVED_ATTRIBS)
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler3D;\n'+common+airflow+(type===gl.VERTEX_SHADER?corner:'')+source)
      gl.compileShader(shader)
      gl.attachShader(id,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(id)
    return id
  }
  // The same card draws the desktop, and whoever asks for a program that is not ready stops them both.
  // Programs that are announced here are built aside; program() then finds them ready.
  async function prepare(...pairs){
    const list=pairs.map(([vertex,fragment,outputs])=>{const id=link(vertex,fragment,outputs);ahead.set(vertex+fragment,id);return id})
    gl.flush()
    for(const id of list)while(parallel&&!gl.isContextLost()&&!gl.getProgramParameter(id,parallel.COMPLETION_STATUS_KHR))await sleep(8)
  }
  // After a large picture: the card finishes it, then others have their turn.
  function rest(){
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    return sleep(8)
  }
  // Every shader knows common.glsl and the wind. Names of samplers are names of textures.
  function program(vertex,fragment,outputs){
    const id=ahead.get(vertex+fragment)??link(vertex,fragment,outputs)
    ahead.delete(vertex+fragment)
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)&&!gl.isContextLost())
      throw new Error([gl.getProgramInfoLog(id),...gl.getAttachedShaders(id).map(shader=>gl.getShaderInfoLog(shader))].join('\n'))
    gl.useProgram(id)
    const uniforms={}
    for(let i=gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i-->0;){
      const {name,type}=gl.getActiveUniform(id,i),at=gl.getUniformLocation(id,name)
      if(type===gl.SAMPLER_2D||type===gl.SAMPLER_3D)gl.uniform1i(at,unit(name));else uniforms[name.replace('[0]','')]=at
    }
    return {id,uniforms}
  }
  // values: numbers or arrays of 2, 3 or 4 numbers; longer arrays are lists of vec4.
  function use({id,uniforms},...values){
    gl.useProgram(id)
    for(const [name,at] of Object.entries(uniforms)){
      let value
      for(const one of values)if(name in one)value=one[name]       // the last one counts
      if(value===undefined)throw new Error('No value for the uniform '+name)
      if(typeof value==='number')gl.uniform1f(at,value)
      else gl['uniform'+Math.min(4,value.length)+'fv'](at,value)
    }
  }
  // sizes: numbers of every attribute in their order, layout(location=0..). each: 1 for one value per instance.
  function buffer(data,sizes,each=1,usage=gl.STATIC_DRAW){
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
    return {array,data,count:data.length*4/stride,fill(count){
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER,id)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*stride/4)
    }}
  }
  // source: an image or canvas, or null with a size. kind: 'colour', 'mask' (one channel) or 'exact' (no smoothing).
  function texture(name,source,{kind='colour',mips=false,width,height,wrap=gl.CLAMP_TO_EDGE}={}){
    const id=gl.createTexture(),at=gl.TEXTURE0+unit(name)
    const [inside,outside]=kind==='mask'?[gl.R8,gl.RED]:[gl.RGBA8,gl.RGBA]
    const near=kind==='exact'
    function put(from){
      gl.activeTexture(at)
      gl.bindTexture(gl.TEXTURE_2D,id)
      if(from)gl.texImage2D(gl.TEXTURE_2D,0,inside,outside,gl.UNSIGNED_BYTE,from)
      else gl.texImage2D(gl.TEXTURE_2D,0,inside,width,height,0,outside,gl.UNSIGNED_BYTE,null)
      if(mips)gl.generateMipmap(gl.TEXTURE_2D)
    }
    put(source)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,near?gl.NEAREST:mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,near?gl.NEAREST:gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
    return {id,put}
  }
  const full=gl.createVertexArray()
  return {gl,prepare,rest,program,use,buffer,texture,unit,
    // The whole screen: a triangle made in screen.vert.
    cover(){gl.bindVertexArray(full);gl.drawArrays(gl.TRIANGLES,0,3)},
    // Four corners for every instance: gl_VertexID 0..3 as a strip.
    quads(one,count=one.count,first=0){
      if(count<=0)return
      gl.bindVertexArray(one.array)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,first,4,count)
    }}
}
// Unpacked by another thread, as it is stored: an <img> would be unpacked again when the card asks for it.
export async function picture(source){
  return createImageBitmap(await (await fetch(source)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
}
// The same random numbers in every run.
export function dice(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
