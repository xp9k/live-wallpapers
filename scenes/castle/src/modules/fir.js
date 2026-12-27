import moveVertex from '../shaders/fir.move.vert'
import none from '../shaders/fir.none.frag'
import sway from '../shaders/fir.sway.glsl'
import stand from '../shaders/fir.stand.glsl'
import lights from '../shaders/fir.light.glsl'
import tools from '../shaders/plates.tools.glsl'
import shootVertex from '../shaders/fir.shoot.vert'
import shootFragment from '../shaders/fir.shoot.frag'
import meshVertex from '../shaders/fir.mesh.vert'
import meshFragment from '../shaders/fir.mesh.frag'
import shadeFragment from '../shaders/fir.shade.frag'
import litVertex from '../shaders/fir.lit.vert'
import screen from '../shaders/screen.vert'
import join from '../shaders/fir.join.frag'
import bytes from '../assets/fir/fir.bin'
import plan from '../assets/fir/fir.json'
import air from '../assets/fir/air.bin'
import {view,lens,eye} from './layout.js'
import {living} from './fir-sim.js'

// The fir, a model of wood, snow and some ten thousand shoots with needles, drawn anew in every frame into the
// painting of the courtyard. First every shoot and every corner is moved as fir-sim.js wants it, once, into
// buffers. Then sun or moon look at the moved tree (firShade), then we do, with soft edges.
const {min,max,floor,ceil,hypot}=Math
// share: of the shoots, the first half of them is a thinner tree. samples: soft edges, fine points need fewer.
// shade: size of the map that sun and moon draw. large: how many shoots, the most important first, have twenty
// needles instead of ten, on a screen that shows them.
const LARGE=.4
const ways={eco:{share:.5,samples:2,shade:768,large:0},high:{share:1,samples:4,shade:1024,large:LARGE},ultra:{share:1,samples:4,shade:1024,large:LARGE}}
const wayFor=(quality,pixels)=>{const way=ways[quality]??ways.high,fine=pixels>2.2;return {...way,samples:fine?2:way.samples,shade:fine&&quality!=='eco'?1536:way.shade,large:fine?way.large:0}}

export async function fir(world){
  const {stage,gl,settings}=world,{box,blocks,kinds}=plan,low=box[0],large=box[1].map((v,k)=>v-low[k])
  const moved=['spot','spin'],body=tools+lights+stand
  const sources={
    meshMove:[sway+moveVertex,none,moved],lit:[lights+litVertex,none,['reach']],shootMove:['#define SHOOT\n'+sway+moveVertex,none,moved],
    shootShade:['#define SHADE\n'+stand+shootVertex,none],meshShade:['#define SHADE\n'+meshVertex,shadeFragment],
    shoot:[body+shootVertex,shootFragment],wood:[stand+meshVertex,body+meshFragment],snow:[stand+meshVertex,'#define SNOW\n'+body+meshFragment],star:[stand+meshVertex,'#define STAR\n'+body+meshFragment],join:[screen,join]
  }
  await stage.prepare(...Object.values(sources))
  const programs=Object.fromEntries(Object.entries(sources).map(([name,one])=>[name,stage.program(...one)]))

  // ---- The model on the card, piece by piece
  const part=name=>{const {offset,count,stride}=blocks[name];return bytes.subarray(offset,offset+count*stride)}
  async function buffer(kind,data,usage=gl.STATIC_DRAW){
    const id=gl.createBuffer()
    gl.bindVertexArray(null)
    gl.bindBuffer(kind,id)
    if(typeof data==='number'){gl.bufferData(kind,data,usage);return id}
    gl.bufferData(kind,data.byteLength,usage)
    for(let at=0;at<data.byteLength;at+=524288){gl.bufferSubData(kind,at,data.subarray(at,min(at+524288,data.byteLength)));await stage.rest()}
    return id
  }
  // What is drawn one after the other should lie side by side on the screen: that halves the work of the card. The
  // shoots are sorted into rows of the picture, each of the groups of `ways` for itself.
  function inRows(){
    const {count,stride}=blocks.shoots,from=part('shoots'),dust=part('powder'),places=new DataView(from.buffer,from.byteOffset),rows=new Float64Array(count)
    const at=(i,k)=>low[k]+places.getUint16(i*stride+k*2,true)/65535*large[k]
    for(let i=0;i<count;i++){const d=-at(i,2);rows[i]=(floor((lens*(eye-at(i,1))/d+500)/16)*1e4+floor(lens*at(i,0)/d+1000))*32768+i}
    ;[0,LARGE,ways.eco.share,1].forEach((end,n,all)=>{if(n)rows.subarray(floor(count*all[n-1]),floor(count*end)).sort()})
    const shoots=new Uint8Array(from.length),powder=new Uint8Array(count)
    rows.forEach((row,to)=>{const i=row%32768;shoots.set(from.subarray(i*stride,(i+1)*stride),to*stride);powder[to]=dust[i]})
    return {shoots,powder}
  }
  // list: [buffer, numbers, type, normalized, stride, offset, once for an instance]
  function array(list,index){
    const id=gl.createVertexArray()
    gl.bindVertexArray(id)
    list.forEach(([from,size,type,share,stride,offset,each=0],n)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,from)
      gl.enableVertexAttribArray(n)
      if(share===null)gl.vertexAttribIPointer(n,size,type,stride,offset);else gl.vertexAttribPointer(n,size,type,share,stride,offset)
      gl.vertexAttribDivisor(n,each)
    })
    if(index)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index)
    gl.bindVertexArray(null)
    return id
  }
  const {FLOAT,UNSIGNED_SHORT:short,UNSIGNED_BYTE:byte,BYTE:signed}=gl
  async function mesh(name){
    const still=await buffer(gl.ARRAY_BUFFER,part(name)),index=await buffer(gl.ELEMENT_ARRAY_BUFFER,part(name+'Index')),{count,stride}=blocks[name],now=await buffer(gl.ARRAY_BUFFER,count*32,gl.DYNAMIC_COPY)
    return {count,now,corners:blocks[name+'Index'].count,
      from:array([[still,3,short,true,stride,0],[still,2,short,null,stride,6],[still,2,byte,true,stride,10],[still,3,signed,true,stride,12]]),
      to:array([[now,4,FLOAT,false,32,0],[now,4,FLOAT,false,32,16],[still,3,short,true,stride,0],[still,4,byte,true,stride,16],[still,1,byte,true,stride,15],[still,1,byte,true,stride,20]],index)}
  }
  const wood=await mesh('wood'),snow=await mesh('snow'),star=await mesh('star'),shoots=await (async()=>{
    const {count,stride}=blocks.shoots,rows=inRows(),still=await buffer(gl.ARRAY_BUFFER,rows.shoots),powder=await buffer(gl.ARRAY_BUFFER,rows.powder),now=await buffer(gl.ARRAY_BUFFER,count*32,gl.DYNAMIC_COPY)
    const lit=await buffer(gl.ARRAY_BUFFER,count*16,gl.DYNAMIC_COPY)
    // The shoots from one of them on: WebGL cannot begin with another instance than the first.
    const made=new Map(),to=first=>{
      if(!made.has(first))made.set(first,array([[now,4,FLOAT,false,32,first*32,1],[now,4,FLOAT,false,32,first*32+16,1],[still,4,byte,true,stride,first*stride+20,1],[still,4,byte,true,stride,first*stride+16,1],[still,1,byte,false,stride,first*stride+15,1],[lit,4,FLOAT,false,16,first*16,1],[powder,1,byte,true,1,first,1]]))
      return made.get(first)
    }
    return {count,now,lit,to,again:array([[now,4,FLOAT,false,32,0],[now,4,FLOAT,false,32,16]]),
      from:array([[still,3,short,true,stride,0],[still,2,short,null,stride,6],[still,2,byte,true,stride,10],[still,3,signed,true,stride,12],[still,2,byte,true,stride,16]])}
  })()
  const settle=(kind,filter)=>{
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(kind,key,filter)
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(kind,key,gl.CLAMP_TO_EDGE)
  }
  const bind=(name,id,kind=gl.TEXTURE_2D)=>{gl.activeTexture(gl.TEXTURE0+stage.unit(name));gl.bindTexture(kind,id)}
  // Kinds of shoots: a row for each, all levels one behind the other, three points for a corner.
  const levels=[0,1,2].map(level=>kinds.map(one=>one[level])),starts=[]
  {
    const {offset,stride}=blocks.kinds,at=new DataView(bytes.buffer,bytes.byteOffset+offset),row=levels.reduce((sum,list)=>{starts.push(sum);return sum+list[0].count},0),high=levels[0].length,data=new Float32Array(row*3*high*4)
    levels.forEach((list,level)=>list.forEach(({first,count},kind)=>{
      for(let i=0;i<count;i++){
        const o=(first+i)*stride,to=(kind*row+starts[level]+i)*12
        for(let k=0;k<3;k++){data[to+k]=at.getInt16(o+k*2,true)/16384*.2;data[to+4+k]=at.getInt8(o+6+k)/127;data[to+8+k]=at.getInt8(o+10+k)/127*.004}
        data[to+3]=at.getUint8(o+9)/255
      }
    }))
    bind('firKinds',gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,row*3,high,0,gl.RGBA,gl.FLOAT,data);settle(gl.TEXTURE_2D,gl.NEAREST)
  }
  // Light in the air round the fir, from build/picture/render.cjs --air: what the castle lets through of sun and
  // moon at their stations, and what its lamps give. The two stations of the hour are mixed into one map.
  const airHead=new DataView(air.buffer,air.byteOffset,40),[nx,ny,nz,maps]=[0,1,2,3].map(k=>airHead.getInt32(k*4,true)),room6=[0,1,2,3,4,5].map(k=>airHead.getFloat32(16+k*4,true))
  const roomLow=room6.slice(0,3),roomSize=room6.slice(3),cells=nx*ny*nz,airNow=new Uint8Array(cells*2)
  let airKey=''
  bind('firRoom',gl.createTexture(),gl.TEXTURE_3D)
  gl.texStorage3D(gl.TEXTURE_3D,1,gl.RG8,nx,ny,nz);settle(gl.TEXTURE_3D,gl.LINEAR)
  function airAt([a,b,share]){
    const part=Math.round(share*128),key=a+' '+b+' '+part
    if(key===airKey)return
    airKey=key
    // In the file x and z run along a row and y goes up: z*nx+x, y.
    const A=40+a*cells,B=40+b*cells,L=40+(maps-1)*cells
    for(let z=0,to=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,to+=2){
      const from=y*nx*nz+z*nx+x
      airNow[to]=air[A+from]+(air[B+from]-air[A+from])*part/128
      airNow[to+1]=air[L+from]
    }
    gl.activeTexture(gl.TEXTURE0+stage.unit('firRoom'))
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,nx,ny,nz,gl.RG,gl.UNSIGNED_BYTE,airNow)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  }

  // ---- Frames
  // The part of the picture that the fir can reach.
  const room=[249,4,576,576],firSpan=[13,33,0,0]
  const dark={circuits:new Float32Array(16)}         // until garland.js has set them
  const own={onFrame:[1,1,0,0],firCorner:[0,0,0,0],firRect:[0,0,1,1],firSpan,boxLow:[...low,0],boxSize:[...large,0],roomLow:[...roomLow,0],roomSize:[...roomSize,0],
    shadeRows:new Float32Array(12),shadeHow:[1,0,9,0],shadeSide:[0,0,0,0],pick:[0,.36,0,0]}
  const drawn=gl.createFramebuffer(),result=gl.createFramebuffer(),sunny=gl.createFramebuffer(),feedback=gl.createTransformFeedback()
  let place=null,made=[],shadeMap=null,shadeSize=0,shadeAge=1e9
  const texture=(name,format,width,height)=>{const id=gl.createTexture();bind(name,id);gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);settle(gl.TEXTURE_2D,gl.NEAREST);return id}
  function measure(){
    const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,[left,top,wide,high]=world.cut
    const on=(v,all,from,part,most)=>max(0,min(most,(v/all-from)/part*most))
    const x=floor(on(room[0],view.width,left,wide,W)),x1=ceil(on(room[2],view.width,left,wide,W)),y=floor(on(room[1],view.height,top,high,H)),y1=ceil(on(room[3],view.height,top,high,H)),w=x1-x,h=y1-y,down=H-y1
    place=[x,down,w,h]
    for(const id of made)if(id instanceof WebGLTexture)gl.deleteTexture(id);else gl.deleteRenderbuffer(id)
    made=[]
    if(w<1||h<1)return
    const store=(point,format)=>{const id=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,id);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,min(gl.getParameter(gl.MAX_SAMPLES),wayFor(settings.quality,world.pixels).samples),format,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,point,gl.RENDERBUFFER,id);made.push(id)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,drawn)
    store(gl.COLOR_ATTACHMENT0,gl.RGBA8);store(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24)
    gl.bindFramebuffer(gl.FRAMEBUFFER,result)
    const colour=texture('firColour',gl.RGBA8,w,h),depth=texture('firDepth',gl.DEPTH_COMPONENT24,w,h)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colour,0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    made.push(colour,depth)
    own.onFrame=[W/w,H/h,(W-2*x)/w-1,(H-2*down)/h-1]
    own.firCorner=[x,down,0,0]
    own.firRect=[(x/W*wide+left)*view.width,(y/H*high+top)*view.height,w/W*wide*view.width,h/H*high*view.height]
  }
  // The box of the fir as sun or moon see it.
  function towards([x,y,z]){
    const across=hypot(x,z)||1,u=[z/across,0,-x/across],v=[y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]],rows=own.shadeRows
    ;[u,v,[-x,-y,-z]].forEach((axis,n)=>{
      // The box, a little larger: the tree leans.
      let a=1e9,b=-1e9
      for(let i=0;i<8;i++){const d=[0,1,2].reduce((sum,k)=>sum+axis[k]*(i>>k&1?box[1][k]+.4:box[0][k]-.4),0);a=min(a,d);b=max(b,d)}
      for(let k=0;k<3;k++)rows[n*4+k]=axis[k]*2/(b-a)
      rows[n*4+3]=-(a+b)/(b-a)
      if(n===2)own.shadeHow[0]=b-a
      if(n===1){own.shadeSide[0]=(b-a)/shadeSize*.55;own.shadeHow[1]=.022/(b-a)*2}
    })
  }
  function shaded(size){
    if(size===shadeSize)return
    shadeAge=1e9
    shadeSize=size
    if(shadeMap)gl.deleteTexture(shadeMap)
    shadeMap=texture('firShade',gl.DEPTH_COMPONENT16,size,size)
    gl.bindFramebuffer(gl.FRAMEBUFFER,sunny)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadeMap,0)
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  // Points into a buffer instead of a picture.
  const write=(program,values,from,to,count)=>{
    stage.use(program,dark,values,own)
    gl.bindVertexArray(from)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,to)
    gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,count);gl.endTransformFeedback()
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
  }
  const solid=(program,values,one)=>{stage.use(program,dark,values,own);gl.bindVertexArray(one.to);gl.drawElements(gl.TRIANGLES,one.corners,short,0)}
  const needles=(program,values,corners,count,from=0)=>{stage.use(program,dark,values,own);gl.bindVertexArray(shoots.to(from));gl.drawArraysInstanced(gl.TRIANGLES,0,corners,count)}
  const aside=work=>{
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback)
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)
    work()
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null)
    gl.disable(gl.RASTERIZER_DISCARD)
  }
  const twigs=new Float32Array(part('twigs').slice().buffer)
  return [
    living(world,{...plan,twigs},.4),
    {order:.45,
      resize(){place=null},
      seek(){shadeAge=1e9},
      draw(values){if(!place)measure();values.firRect=own.firRect;values.firSpan=firSpan}},
    {order:30,draw(values){
      const [x,y,w,h]=place,way=wayFor(settings.quality,world.pixels),count=floor(shoots.count*way.share)
      if(w<1||h<1)return
      gl.disable(gl.BLEND)
      airAt(values.masks)
      // Everything goes to its place.
      aside(()=>{
        for(const one of [wood,snow,star])write(programs.meshMove,values,one.from,one.now,one.count)
        write(programs.shootMove,values,shoots.from,shoots.now,count)
      })
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1)
      // What sun or moon see.
      shaded(way.shade)
      // At the lowest quality every second time: the crown moves little from one picture to the next.
      if(values.lampTone[1]<=.002)shadeAge=1e9
      else if(++shadeAge>=(settings.quality==='eco'?2:1)){
        shadeAge=0
        towards(values.toLamp)
        gl.bindFramebuffer(gl.FRAMEBUFFER,sunny);gl.viewport(0,0,shadeSize,shadeSize)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        solid(programs.meshShade,values,snow);solid(programs.meshShade,values,wood);needles(programs.shootShade,values,12,count)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)          // nobody may read a map that is still being drawn on
      aside(()=>write(programs.lit,values,shoots.again,shoots.lit,count))
      // What we see.
      gl.bindFramebuffer(gl.FRAMEBUFFER,drawn);gl.viewport(0,0,w,h)
      // Alpha is what shows through, 0 behind everything that is drawn: so the loose rim of the snow can say with
      // its own alpha how many of the points it covers.
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ZERO,gl.ZERO,gl.ZERO);gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
      solid(programs.snow,values,snow)
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.disable(gl.BLEND)
      solid(programs.wood,values,wood);solid(programs.star,values,star)
      // Twenty needles for the first shoots, ten for the others.
      const first=floor(count*way.large)
      if(first){own.pick[0]=starts[1];needles(programs.shoot,values,levels[1][0].count,first)}
      own.pick[0]=starts[2]
      needles(programs.shoot,values,levels[2][0].count,count-first,first)
      gl.disable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,drawn);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,result)
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      gl.viewport(x,y,w,h)
      stage.use(programs.join,values,own)
      stage.cover()
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    }}
  ]
}
