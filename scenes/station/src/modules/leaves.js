import vertex from '../shaders/leaves.vert'
import fragment from '../shaders/leaves.frag'
import bladeVertex from '../shaders/leaves.blade.vert'
import bladeFragment from '../shaders/leaves.blade.frag'
import toneVertex from '../shaders/leaves.tone.vert'
import toneFragment from '../shaders/leaves.tone.frag'
import plate from '../shaders/plates.frag'
import map from '../assets/picture/leaves.webp'
import table from '../assets/picture/leaves.bin'
import {picture,dice} from './stage.js'

// The painting comes alive: thousands of its own leaves, blades and flowers move one by one. Every one
// is a piece of the plate, cut out along its painted edge by build/picture/leaves.py. First the shade
// below it is painted over its place, then the leaf itself is drawn where the wind has it.
// Tall blades and foxtails grow between them, in the colours of the grass they stand in.

// Leaves have the light of their plate at every hour: its own shader paints them. For the shade below a leaf
// and for the blades that grow it does so once a frame, for one place each: the table "tones". The macro
// sway keeps the place where it is painted.
const lit=(name,fragment)=>`#define ${name.toUpperCase()}\n#define PLATE ${name}\n#define sway(p,soft,turn) vec2(0.)\n#define main plate\n`
  +plate.replace('in vec2 at;','vec2 at;')+'\n#undef main\n'+fragment
// plates.js tells them; without its layers there is neither lamp nor shadow of clouds.
const calm={veil:0,lantern:[793,270,0,0]}

export async function leaves(world){
  const {stage,gl,settings}=world
  const names=['back','front']
  await stage.prepare(...names.flatMap(name=>[[vertex,lit(name,fragment)],[toneVertex,lit(name,toneFragment)]]),[bladeVertex,bladeFragment])
  stage.texture('leafMap',await picture(map),{kind:'exact'})
  await stage.rest()
  const programs=names.map(name=>stage.program(vertex,lit(name,fragment))),grass=stage.program(bladeVertex,bladeFragment)
  const numbers=new Int16Array(table.slice().buffer),counts=numbers.subarray(0,3),random=dice(5),places=[[],[]]
  // Lengths are kept in eighths of a pixel of the 4K plate.
  const unit=1/24
  let at=3,items=0
  const place=(near,...xy)=>{places[near].push(xy[0]*unit,xy[1]*unit,items);return items++}
  // Every share of the rows from their start is an even choice.
  const rows=(count,wide,most,row)=>{
    const data=new Float32Array(count*most)
    for(let i=0;i<count;i++,at+=wide)data.set(row(numbers.subarray(at,at+wide),i),i*most)
    return data
  }
  const own=[0,1].map(near=>stage.buffer(rows(counts[near],10,11,([x,y,wx,wy,half,outline,sx,sy,kind,free],i)=>
    [x*unit,y*unit,wx*unit,wy*unit,half*unit,free/100,kind,random(),near*counts[0]+i+1,place(near,sx,sy),outline]),[4,4,3]))
  const blades=stage.buffer(rows(counts[2],9,9,([x,y,tall,wide,lean,curl,kind,tx,ty])=>{
    const item=place(1,x,y)
    place(1,tx,ty)
    return [x*unit,y*unit,tall*unit,wide*unit,lean/1000,curl/1000,kind,random(),item]
  }),[4,4,1])

  const size=[256,Math.ceil(items/256)],tones=stage.texture('tones',null,{kind:'exact',width:size[0],height:size[1]}),target=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tones.id,0)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  const lights=names.map((name,near)=>[stage.program(toneVertex,lit(name,toneFragment)),stage.buffer(new Float32Array(places[near]),[3],0)])

  const strip=(one,corners)=>{
    gl.bindVertexArray(one.array)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,corners,Math.round(one.count*world.level.detail))
  }
  return [{order:20.5,draw(values){
    gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    gl.viewport(0,0,...size)
    gl.disable(gl.BLEND)
    for(const [program,one] of lights){
      stage.use(program,calm,values,{table:size})
      gl.bindVertexArray(one.array)
      gl.drawArrays(gl.POINTS,0,one.count)
    }
    gl.enable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height)
  }},...own.map((one,near)=>({order:near?55:25,draw(values){
    // Without wind the plate itself shows them.
    if(settings.wind)for(const under of [1,0]){
      stage.use(programs[near],calm,values,{under,near})
      strip(one,10)
    }
  }})),{order:55.5,draw(values){
    stage.use(grass,values)
    strip(blades,18)
  }}]
}
