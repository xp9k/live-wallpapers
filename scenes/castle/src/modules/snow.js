import common from '../shaders/common.glsl'
import nature from '../shaders/snow.nature.glsl'
import moveVertex from '../shaders/snow.move.vert'
import shineVertex from '../shaders/snow.shine.vert'
import dustNature from '../shaders/snow.dust.glsl'
import dustMove from '../shaders/snow.dust.move.vert'
import none from '../shaders/snow.none.frag'
import flakeVertex from '../shaders/snow.flake.vert'
import flakeFragment from '../shaders/snow.flake.frag'
import dustVertex from '../shaders/snow.dust.vert'
import dustFragment from '../shaders/snow.dust.frag'
import veilVertex from '../shaders/snow.veil.vert'
import veilFragment from '../shaders/snow.veil.frag'
import driftVertex from '../shaders/snow.drift.vert'
import driftFragment from '../shaders/snow.drift.frag'
import smokeVertex from '../shaders/snow.smoke.vert'
import smokeFragment from '../shaders/snow.smoke.frag'
import snowlight from '../shaders/snow.light.glsl'
import away from '../shaders/plates.away.glsl'
import farTone from '../assets/picture/far-tone.webp'
import farFar from '../assets/picture/far-far.webp'
import middleTone from '../assets/picture/middle-tone.webp'
import middleFar from '../assets/picture/middle-far.webp'
import frontTone from '../assets/picture/front-tone.webp'
import frontFar from '../assets/picture/front-far.webp'
import data from '../assets/picture/picture.json'
import {air,airflow,calm,period} from './wind.js'
import {falls} from './light.js'
import {project,view} from './layout.js'
import {dice,picture} from './stage.js'

// Everything that the snow does in the air. The flakes live on the video card: every one has a place
// and a speed in metres and follows airAt of wind.js by its own weight and drag, see snow.move.vert.
// Before and behind the plates they are drawn in four depths. Loose snow that the wind takes up again
// follows the same air. White air, driven snow and the smoke of the edges are sheets over it.

// The weather between the settings, at the thickness that falls of light.js gives them.
const stops=Object.values(falls)
const weather={
  // Flakes behind the courtyard, in it, before the fir, near. In a storm the far ones are lost in the white air.
  flakes:[[0,0,0,0],[160,420,480,240],[1100,2900,3600,1400],[3200,6800,8600,3400],[3400,8800,12000,5000],[2200,9500,14500,7000]],
  width:[[.0040],[.0048],[.0044],[.0046],[.0037],[.0032]],     // mean width of a flake in metres
  veil:[[0],[0],[0],[.10],[.34],[.62]],                        // white air
  loose:[[.55],[.55],[.7],[.85],[1],[1]]                       // how much new snow there is to blow
}
function at(list,storm){
  let i=1
  while(i<stops.length-1&&stops[i]<storm)i++
  const s=Math.max(0,Math.min(1,(storm-stops[i-1])/(stops[i]-stops[i-1])))
  return list[i-1].map((v,k)=>v+(list[i][k]-v)*s)
}
// Order, nearest and farthest distance. The gargoyles stand at 11 m, the fir at 24 m, the gallery at 46 m.
const depths=[[14,52,150],[24,23.7,54],[36,9.9,24.3],[44,2.1,10.3]]
// How much of them a lower quality leaves out: most of the far ones, which are smaller than a pixel there.
const spare=[1.8,1.5,1.25,1]
// White air between the plates: order, distance, size of its shreds, strength, share of the picture from
// the top where it can be seen: what stands before it, or nearer ground, hides the rest.
const veils=[[24.5,42,.9,.95,.78],[38.5,17,1.4,.62,.90]]
// Strips of the ground: order, nearest and farthest distance, strength.
const strips=[[25,24,48,1],[37,11,24.6,1],[48.5,7.6,11.3,.5]]
// Edges where loose snow lies: order, two ends in metres, length and height of the flag, strength,
// speed of the air that begins to lift it. The wind comes from the left. The places follow
// build/picture/castle/plan.js: the two towers and the bridge, the gallery, the ridge of the hall. The fir shakes off its own, see shaken().
const ledges=[
  [14.2,[8.9,51.4,-111],[16.9,51.4,-111],15,2,.7,2.5],[14.2,[6.6,45.9,-109],[19.3,45.9,-109],13,1.5,.6,2.8],
  [14.2,[-12,33.6,-101],[-3.2,33.6,-101],12,1.8,.7,3],[14.2,[-2.6,32,-105],[7.4,30.8,-105],9,1.4,.6,3],
  [24.2,[-22.4,7.8,-31],[-26.2,7.8,-46],5,.75,.55,2.6],
  [24.2,[-24.2,7.7,-48.4],[-9,7.7,-48.4],6,.75,.55,2.6],[24.2,[-9,7.7,-48.4],[8,7.7,-48.4],6,.75,.6,2.6],
  [24.2,[12.5,14.8,-50.6],[15.9,14.8,-40.8],7,1.1,.75,2.6],[24.2,[15.9,14.8,-40.8],[19.3,14.8,-31.1],6,1,.75,2.6]
]
// Lanterns and windows that shine on the snow, as build/picture/castle.js names them. world.lamps
// takes their place: these stand where the plan has them, until the page brings the true ones.
const gold=[1,.62,.27]
const lanterns=[
  ...[[11.2,4.6,-35.7],[9.7,4.6,-39.9],[7.8,4.6,-45.1],[18,4.6,-28.6]].map(at=>({at,colour:gold,power:3.4,kind:'window'})),
  ...[[-18,2.2,-45],[-9,2.2,-45],[0,2.2,-45],[6,2.2,-45]].map(at=>({at,colour:gold,power:3.2,kind:'inside'})),
  {at:[12.9,2.5,-32],colour:gold,power:2.6,kind:'lantern'},{at:[-6.3,3.1,-9.4],colour:gold,power:2.4,kind:'lantern'},
  {at:[-6.5,6,-21.4],colour:gold,power:3.4,kind:'inside'},{at:[12.9,46.6,-111],colour:gold,power:40,radius:4,kind:'inside'}
]
const most=12
// The lamps that light most of the picture. Neighbours of one kind count as one. reach: metres
// at which a quarter of the light is left, a large source reaches farther.
const reaches={lantern:1.15,window:2.3,inside:2.8}
function brightest(lamps){
  const groups=[]
  for(const {at,colour,power,kind,radius=0} of [...lamps].sort((a,b)=>b.power-a.power)){
    const reach=Math.max(reaches[kind]??1.5,radius)
    if(groups.some(one=>one.kind===kind&&Math.hypot(...one.at.map((v,k)=>v-at[k]))<reach*1.5))continue
    groups.push({kind,at,reach,light:colour.map(v=>v*power/(reach*reach)),seen:Math.sqrt(power)*reach/-at[2]})
  }
  return groups.sort((a,b)=>b.seen-a.seen).slice(0,most)
}

// A square of noise that fits its own edges. r, g, a: clouds of four sizes, b: grains.
async function noise(stage,size=256){
  const random=dice(77),data=new Uint8ClampedArray(size*size*4)
  const layer=cells=>{
    const grid=Float32Array.from({length:cells*cells},random),step=cells/size
    return (x,y)=>{
      const u=x*step,v=y*step,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j
      const a=f*f*(3-2*f),b=g*g*(3-2*g),k=(i+1)%cells,l=(j+1)%cells
      const top=grid[j*cells+i]*(1-a)+grid[j*cells+k]*a,low=grid[l*cells+i]*(1-a)+grid[l*cells+k]*a
      return top*(1-b)+low*b
    }
  }
  const cloud=()=>{const parts=[8,16,32,64].map(layer);return (x,y)=>parts.reduce((sum,part,n)=>sum+part(x,y)*[.5,.27,.15,.08][n],0)}
  const channels=[cloud(),cloud(),layer(128),cloud()]
  for(let y=0,at=0;y<size;y++){
    if(y%64===63)await stage.rest()
    for(let x=0;x<size;x++)for(const one of channels)data[at++]=255*Math.max(0,Math.min(1,one===channels[2]?one(x,y):.5+1.35*(one(x,y)-.5)))
  }
  return new ImageData(data,size,size)
}
// Sixteen forms of snow crystals, drawn anew for this scene: stars with branches, plates, broken stars,
// needles and rimed ones. Red: ice, green: its ribs.
function crystals(size=128){
  // Drawn in memory: on the card the first canvas stops the page for .2 s.
  const random=dice(9103),canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true}),between=(a,b)=>a+(b-a)*random()
  canvas.width=canvas.height=size*4
  g.fillStyle='#000';g.fillRect(0,0,size*4,size*4)
  g.lineCap=g.lineJoin='round';g.globalCompositeOperation='lighten'
  const line=(a,b,c,d,width,colour)=>{g.strokeStyle=colour;g.lineWidth=width;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}
  for(let n=0;n<16;n++){
    const kind=n<8?'star':n<10?'plate':n<13?'broken':n<14?'needles':'rime',long=size*.42
    g.save();g.translate((n%4+.5)*size,(Math.floor(n/4)+.5)*size);g.rotate(random()*6.283)
    if(kind==='needles'){
      for(let i=0;i<9;i++){const a=between(-.5,.5)+(i%3)*1.05,l=long*between(.55,1),x=between(-.12,.12)*size,y=between(-.12,.12)*size,c=Math.cos(a)*l,s=Math.sin(a)*l;line(x-c,y-s,x+c,y+s,size*.055,'#f00');line(x-c*.9,y-s*.9,x+c*.9,y+s*.9,size*.016,'#fd0')}
      g.restore();continue
    }
    const branches=Array.from({length:Math.floor(between(3,6))},(_,i,all)=>({at:.24+.68*(i+between(0,.7))/5,long:between(.20,.50)})),core=between(.10,.24)
    const hexagon=(r,colour)=>{g.fillStyle=colour;g.beginPath();for(let k=0;k<6;k++)g.lineTo(Math.cos(k*Math.PI/3)*r,Math.sin(k*Math.PI/3)*r);g.closePath();g.fill()}
    if(kind==='plate')hexagon(long*.86,'#c00')
    hexagon(long*core,'#e30')
    for(let arm=0;arm<6;arm++){
      g.save();g.rotate(arm*Math.PI/3)
      const whole=kind==='broken'&&random()<.45?between(.15,.6):between(.93,1),l=long*whole
      line(0,0,l,0,size*.052,'#f00');line(0,0,l*.96,0,size*.016,'#fe0')
      for(const one of branches){
        const x=long*one.at;if(x>l)continue
        const b=long*one.long*(1.12-one.at)*between(.85,1.1)
        for(const side of [-1,1]){const c=x+b*.5,s=side*b*.866;line(x,0,c,s,size*.040,'#e00');line(x,0,c,s,size*.012,'#eb0');if(b>size*.09)line(x+b*.28,s*.56,x+b*.28+b*.3,s*.56,size*.03,'#d00')}
      }
      if(kind==='plate')line(long*.3,0,long*.7,0,size*.10,'#e40')
      g.restore()
    }
    if(kind==='rime')for(let i=0;i<70;i++){const a=random()*6.283,r=long*Math.sqrt(random())*.95;g.fillStyle=random()<.4?'#fb0':'#f30';g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,size*between(.012,.035),0,7);g.fill()}
    g.restore()
  }
  return canvas
}
// Logarithm of the distance of the stone that is seen at every point of the picture. The fir is not in
// it: it moves, and holds the flakes that touch it by itself, see snow.move.vert.
const open=9
async function distances(stage,width=1600,height=900){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true}),all=new Float32Array(width*height).fill(open),s=width/view.width
  // In narrow bands, with a pause after every short piece of work: a long one stops the desktop too.
  const band=40
  let since=performance.now()
  const pause=async()=>{if(performance.now()-since>12){await stage.rest();since=performance.now()}}
  for(const [name,tone,far] of [['far',farTone,farFar],['middle',middleTone,middleFar],['front',frontTone,frontFar]]){
    const plate=data.plates[name]
    if(!plate)continue
    const x0=Math.max(0,Math.floor(plate.rect[0]*s)),y0=Math.max(0,Math.floor(plate.rect[1]*s))
    const w=Math.min(width-x0,Math.ceil(plate.rect[2]*s)),h=Math.min(height-y0,Math.ceil(plate.rect[3]*s)),near=Math.log(plate.span[0]),long=Math.log(plate.span[1])-near
    // Made small aside from the page.
    const small=async source=>createImageBitmap(await (await fetch(source)).blob(),{resizeWidth:w,resizeHeight:h,resizeQuality:'medium'})
    const cover=await small(tone),deep=await small(far)
    since=performance.now()
    canvas.width=w;canvas.height=band
    for(let top=0;top<h;top+=band){
      const rows=Math.min(band,h-top),read=image=>{g.globalCompositeOperation='copy';g.drawImage(image,0,-top);return g.getImageData(0,0,w,rows).data}
      const seen=read(cover),depth=read(deep)
      for(let y=0,i=0;y<rows;y++)for(let x=0,k=(y+top+y0)*width+x0;x<w;x++,i+=4,k++)if(seen[i+3]>127)all[k]=Math.min(all[k],near+long*depth[i]/255)
      await pause()
    }
    cover.close();deep.close()
  }
  return {all,width,height,pause,band}
}

// Cells of a net, for the corners of a smooth light.
function net(stage,columns,rows){
  const cells=Array.from({length:columns*rows},(_,n)=>[n%columns/columns,Math.floor(n/columns)/rows]).flat()
  return {...stage.buffer(new Float32Array(cells),[2]),step:[1/columns,1/rows]}
}
// A program that writes the next state of every grain into a buffer instead of a picture.
function mover(gl,results,...parts){
  const id=gl.createProgram(),head='#version 300 es\nprecision highp float;\nprecision highp int;\n'
  for(const [type,source] of [[gl.VERTEX_SHADER,head+common+airflow+parts.join('')],[gl.FRAGMENT_SHADER,head+none]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(id,shader);gl.deleteShader(shader)
  }
  gl.transformFeedbackVaryings(id,results,gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(id)
  const aside=gl.getExtension('KHR_parallel_shader_compile')
  // Whoever asks for a program that is not ready stops the page.
  return async()=>{
    while(aside&&!gl.isContextLost()&&!gl.getProgramParameter(id,aside.COMPLETION_STATUS_KHR))await new Promise(done=>setTimeout(done,8))
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error([gl.getProgramInfoLog(id),...gl.getAttachedShaders(id).map(one=>gl.getShaderInfoLog(one))].join('\n'))
    const uniforms={}
    for(let i=gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i-->0;){const {name}=gl.getActiveUniform(id,i);uniforms[name.replace('[0]','')]=gl.getUniformLocation(id,name)}
    return {id,uniforms}
  }
}
// Grains with a place and a speed, in two buffers: one is read while the other is written.
function swarm(gl,fixed){
  const count=fixed.length/8,rest=gl.createBuffer(),states=[gl.createBuffer(),gl.createBuffer()],shine=gl.createBuffer(),way=gl.createTransformFeedback()
  gl.bindBuffer(gl.ARRAY_BUFFER,rest);gl.bufferData(gl.ARRAY_BUFFER,fixed,gl.STATIC_DRAW)
  for(const id of states){gl.bindBuffer(gl.ARRAY_BUFFER,id);gl.bufferData(gl.ARRAY_BUFFER,count*32,gl.DYNAMIC_COPY)}
  gl.bindBuffer(gl.ARRAY_BUFFER,shine);gl.bufferData(gl.ARRAY_BUFFER,count*16,gl.DYNAMIC_COPY)
  // For a step one grain after the other, for a picture four corners for every grain.
  const arrays=states.map(state=>[0,1].map(each=>{
    const array=gl.createVertexArray()
    gl.bindVertexArray(array)
    for(let n=0;n<4;n++){
      gl.bindBuffer(gl.ARRAY_BUFFER,n<2?state:rest)
      gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,4,gl.FLOAT,false,32,n%2*16);gl.vertexAttribDivisor(n,each)
    }
    if(each){gl.bindBuffer(gl.ARRAY_BUFFER,shine);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(4,1)}
    return array
  }))
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)
  let now=0
  return {count,states,get now(){return now},get array(){return arrays[now][1]},
    move(some=count){
      if(some<=0)return
      write(states[1-now],32,0,Math.min(some,count))
      now=1-now
    },
    // The light of some of them, with the program that is in use.
    light(first,some){if(some>0)write(shine,16,first,some)}}
  function write(into,wide,first,some){
    gl.bindVertexArray(arrays[now][0])
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,way)
    gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER,0,into,first*wide,some*wide)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,first,some);gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null)
    gl.bindVertexArray(null)
  }
}
const powder=1400                    // grains for the snow that falls from the boughs of the fir

export async function snow(world){
  const {stage,gl,lamps}=world,strings=world.lanterns?.length/4||1
  const head=`const float period=${period.toFixed(6)},calm=${calm.toFixed(3)};\n`
  const light=head+snowlight.replaceAll('LAMPS',most).replaceAll('STRINGS',strings)
  const far='#define FAR\n',sources=[[away+nature+flakeVertex,flakeFragment],[far+away+nature+flakeVertex,far+flakeFragment],[light+away+dustNature+dustVertex,dustFragment],[light+veilVertex,veilFragment],[light+driftVertex,driftFragment],[light+smokeVertex,smokeFragment]]
  // One program after the other goes to the card, they are made there side by side.
  const state=['nextHere','nextPace'],movers=[],coming=[],breath=()=>new Promise(done=>setTimeout(done,4))
  for(const parts of [[state,nature,moveVertex],[state,dustNature,dustMove],[['shine'],light,shineVertex]]){movers.push(mover(gl,...parts));await breath()}
  for(const pair of sources){coming.push(stage.prepare(pair));await breath()}
  await Promise.all(coming)
  const [flake,dot,dusty,veil,drift,smoke]=sources.map(pair=>stage.program(...pair))
  const [fall,blow,lit]=await Promise.all(movers.map(ready=>ready()))
  stage.texture('snowNoise',await noise(stage),{mips:true,wrap:gl.REPEAT})
  await stage.rest()
  stage.texture('snowCrystals',crystals(),{mips:true})
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LOD,4)
  const map=await distances(stage)
  const farMap=stage.texture('snowFar',null,{width:1,height:1})
  const {id:mapped}=farMap,own=gl.getParameter(gl.ACTIVE_TEXTURE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,map.width,map.height,0,gl.RED,gl.FLOAT,null)
  for(let y=0;y<map.height;y+=map.band*3){
    gl.activeTexture(own);gl.bindTexture(gl.TEXTURE_2D,mapped)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,map.width,Math.min(map.band*3,map.height-y),gl.RED,gl.FLOAT,map.all,y*map.width)
    await map.pause()
  }
  await stage.rest()

  const shared={lampAt:Array(most*4).fill(1),lampOf:Array(most*4).fill(0),lanterns:world.lanterns??[0,0,0,0],firTone:Array(16).fill(0),blow:[0,0,0,0],flow:[0,0,0,0]}
  brightest(lamps??lanterns).forEach(({at,reach,light},n)=>{
    shared.lampAt.splice(n*4,4,...at,reach)
    shared.lampOf.splice(n*4,3,...light)
  })

  // ---- The flakes
  const swarms=depths.map(([,near,far],n)=>{
    const random=dice(4001+n*97),count=Math.max(...weather.flakes.map(one=>one[n])),fixed=new Float32Array(count*8)
    for(let i=0;i<count;i++)fixed.set([Math.sqrt(near*near+(far*far-near*near)*random()),(i+.5),random(),random(),random(),random(),random(),random()],i*8)
    return {...swarmOf(fixed),range:[near,far,.003,0],late:0,lit:0}
  })
  function swarmOf(fixed){const one=swarm(gl,fixed);return {one,count:one.count}}
  // ---- What lies loose: on the edges, on the ground, on the fir
  const random=dice(6011),grains=[]
  for(const [,a,b,length,height,power,least] of ledges)for(let i=0,n=Math.round(60+26*Math.hypot(...a.map((v,k)=>v-b[k])));i<n;i++){
    const s=random();grains.push([...a.map((v,k)=>v+(b[k]-v)*s+(k===1?.05:0)),least*(.8+.5*random())])
  }
  for(let i=0;i<2600;i++){
    const d=5+38*random()**1.3;grains.push([(random()*2-1)*(d*.8+1),.03,-d,2.3+1.6*random()])
  }
  // In any order, so that a part of them is a thinner whole. The powder of the fir comes first.
  for(let i=grains.length;i-->1;){const j=Math.floor(random()*(i+1));[grains[i],grains[j]]=[grains[j],grains[i]]}
  grains.unshift(...Array.from({length:powder},()=>[-6.5,6,-24,-1]))
  const dust=swarm(gl,new Float32Array(grains.flatMap(one=>[...one,random(),random(),random(),random()]))),lying=grains.length-powder

  let shown=world.now.storm,travel=0,number=0,frame=0,next=0,time=world.time
  const burst=new Float32Array(32),burstGo=new Float32Array(32)
  let stirred=-1e9
  const loose=()=>powder+Math.ceil(lying*Math.min(1,world.level.detail<.7?.45:1))
  const many=n=>at(weather.flakes,shown)[n]*Math.max(.1,1-(1-world.level.detail)*spare[n])
  // whole: every flake makes this step. Else the far ones make every second one, and at a high rate all of them.
  function move(dt,anew=0,whole=true){
    const breeze=[world.now.wind,time%period,0,0],tick=[dt,number++%65536,anew,at(weather.loose,shown)[0]],common_={breeze,storm:world.now.storm,tick}
    const width=at(weather.width,shown)[0]
    swarms.forEach((one,n)=>{
      one.range[2]=width;one.range[3]=many(n)
      one.late+=dt
      if(!anew&&one.range[3]<1||!whole&&(n<2||dt<.022)&&(number+n)%2)return
      tick[0]=one.late;one.late=0
      stage.use(fall,common_,{range:one.range})
      one.one.move(anew?one.count:Math.min(one.count,Math.ceil(one.range[3])+8))
    })
    tick[0]=dt
    stage.use(blow,common_,{burst,burstGo})
    // Nothing lies loose or flies: a weak wind and no snow from the fir for some seconds.
    if(air(world.now)>1.2)stirred=time
    if(anew||time-stirred<6)dust.move(anew?dust.count:loose())
  }
  // Snow that left the boughs of the fir in this step.
  function shaken(from,to){
    burst.fill(0);burstGo.fill(0)
    const events=world.tree?.events?.filter(one=>one.time>from&&one.time<=to+1e-6)
    if(!events?.length)return
    stirred=to
    events.sort((a,b)=>b.mass-a.mass).slice(0,8).forEach(({at:place,speed,mass,wide},n)=>{
      const count=Math.max(12,Math.min(220,Math.round(24+mass*150)))
      if(next+count>powder)next=0
      // Behind the point: how wide the snow lay, in quarters of a metre.
      burst.set([...place,next+Math.min(.99,(wide??1)/4)],n*4);burstGo.set([...speed,next+count],n*4)
      next+=count
    })
  }
  // As long as nobody has drawn the fir.
  const nowhere={firRect:[-9,-9,1,1],firSpan:[1,2,0,0]},layers=[]
  depths.forEach(([order],n)=>{
    const one=swarms[n]
    layers.push({order,swarm:one,draw(values){
      if(one.range[3]<1)return
      ready(values)
      const some=Math.min(one.count,Math.ceil(one.range[3])),part=Math.ceil(some/4)
      // A quarter of them gets new light, all of them when the hour or their number has changed at once.
      const all=some>one.lit*1.05+16||Math.abs(values.hour-one.hour)>.004,first=all?0:frame%4*part
      stage.use(lit,values,shared)
      one.one.light(first,all?some:Math.min(part,some-first))
      if(all||frame%4===3)one.lit=some
      one.hour=values.hour
      // Fewer flakes are a little larger.
      const large=1+.6*(1-world.level.detail)
      stage.use(order>30?flake:dot,nowhere,values,{range:one.range,look:[1.15*large,.24*large,order>30?1:0,one.late]})
      stage.quads(one.one,some)
    }})
  })
  // The flakes move after the fir has moved: its loose snow is known then.
  Object.assign(layers[3],{
    step(t,dt){
      time=t
      shown+=(world.now.storm-shown)*(1-Math.exp(-dt/2.2))
      travel+=air(world.now)*dt
      shaken(t-dt-.01,t)
      frame++
      move(dt,0,false)
    },
    // Snow that has fallen for long, and its last fourteen seconds: the same for the same moment.
    seek(t){
      shown=world.now.storm;travel=air(world.now)*t;number=0;frame=0;next=0;stirred=-1e9
      for(const one of swarms){one.late=0;one.lit=0}
      burst.fill(0);burstGo.fill(0)
      const last=t
      time=last-14;move(1/30,1)
      for(const [end,dt] of [[last-2,.2],[last,1/20]])while(time<end-1e-6){time+=dt;shaken(time-dt,time);move(dt)}
      time=last
    }
  })
  layers.push({order:44.5,swarm:dust,draw(values){
    if(time-stirred>=6)return
    ready(values)
    stage.use(dusty,nowhere,values,shared)
    stage.quads(dust,loose())
  }})

  // ---- Sheets. How far each has gone, in its own lengths: the way of the air so far, so that nothing jumps when the wind changes.
  const gone=(share,length)=>(travel*share/length)%1
  function ready(values){
    const fir=world.firLight
    if(fir)fir.colours.forEach((one,n)=>shared.firTone.splice(n*4,3,...one))
    return values
  }
  const strength=(...values)=>{shared.blow=values}
  const cells=net(stage,24,12)
  for(const [order,far,shreds,part,seen] of veils)layers.push({order,draw(values){
    const low=world.level.detail<.7,thick=at(weather.veil,shown)[0]*(low?1.4:1),speed=air(world.now)
    // A low quality has one sheet, but a thicker one.
    if(thick<.002||low&&order===38.5)return
    ready(values)
    // White air is seen through its whole depth, it goes slower than the flakes.
    const way=[speed*calm,1.2],fast=Math.hypot(...way),pointed=calm*820/far*Math.min(1,far/30)/shreds
    strength(speed,1,0,thick*part*Math.min(1,.25+speed/7))
    stage.use(veil,values,shared,{net:[...cells.step,far,seen],course:[way[0]/fast,way[1]/fast,shreds,0],
      flow:[gone(pointed*.8,2300),gone(pointed,1500),gone(pointed*1.7,2900),0]})
    stage.quads(cells)
  }})
  const strip=net(stage,24,4)
  for(const [order,near,far,part] of strips)layers.push({order,draw(values){
    const speed=air(world.now)
    if(speed<1.5||order!==37&&world.level.detail<.7)return
    ready(values)
    const bottom=Math.min(720,492+820*2.3/near+4),top=492+820*2.06/far-2
    strength(speed,0,0,at(weather.loose,shown)[0]*part*Math.min(1,(speed-1.5)*2))
    stage.use(drift,values,shared,{net:[...strip.step,top,bottom],range:[near,far,0,0],flow:[gone(.55,88),gone(.72,61),gone(.62,44),gone(.9*.17/2.3,1)]})
    stage.quads(strip)
  }})
  for(const order of new Set(ledges.map(one=>one[0]))){
    const some=ledges.filter(one=>one[0]===order),random=dice(911+order*10)
    const buffer=stage.buffer(new Float32Array(some.flatMap(([,a,b,length,height,power,least])=>
      [...project(...a).slice(0,2),...project(...b).slice(0,2),-(a[2]+b[2])/2,length,height,random(),power,least])),[4,4,2])
    layers.push({order,draw(values){
      const speed=air(world.now)
      if(speed<1.5)return
      ready(values)
      strength(speed,0,0,at(weather.loose,shown)[0]*Math.min(1,(speed-1.5)*2))
      stage.use(smoke,values,shared,{flow:[gone(.6,34),gone(.8,21),gone(.95,9),gone(1.1,14)]})
      stage.quads(buffer)
    }})
  }
  return layers
}
