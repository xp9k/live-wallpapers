import vertex from '../shaders/animals.vert'
import fragment from '../shaders/animals.frag'
import shadowVertex from '../shaders/animals.shadow.vert'
import shadowFragment from '../shaders/animals.shadow.frag'
import thicket from '../assets/picture/thicket.webp'
import {picture} from './stage.js'
import {view,project,onLevel,scaleAt} from './layout.js'
import {hours} from './settings.js'
import {easel} from './animals/ink.js'
import {cat} from './animals/cat.js'
import {rabbit,tufts,evening} from './animals/rabbit.js'
import {squirrel,climber} from './animals/squirrel.js'
import {hedgehog} from './animals/hedgehog.js'
import {fox} from './animals/fox.js'
import {shiba} from './animals/shiba.js'

// Small animals as cel animation: every one is drawn as flat shapes into a small picture of its own,
// about twelve times a second, "on twos", and laid on the painting. The shader gives it the light of the hour.
const amounts={none:0,few:1,some:2,many:3},yaw=Math.atan(.33),c=Math.cos(yaw),s=Math.sin(yaw)

// Where the lamp stands for a flat drawing: its side on the picture and how far the light goes round.
function lamp({toLamp:[x,y,z],sunUp,moonUp}){
  const side=x*c+z*s,front=z*c-x*s,l=Math.hypot(side,y)||1
  return {x:side/l,y:-y/l,m:Math.min(1.74,Math.max(.25,1-front)),up:Math.max(sunUp,moonUp)}
}
// How a shadow runs on the ground: pixels to the right and down for one pixel of height.
const way=[0,0]
function fall({x,y,level,flat},[lx,ly,lz]){
  way[0]=way[1]=0
  if(flat)return way
  const [wx,,wz]=onLevel(x,y,level),h=.05,long=Math.min(2.4,1/Math.max(.05,ly)),scale=scaleAt(y,level)*h
  const [px,py]=project(wx-lx*long*h,level,wz-lz*long*h)
  // A body is not flat: its shadow always has some breadth towards the viewer.
  way[0]=(px-x)/scale;way[1]=(py-y)/scale
  if(Math.abs(way[1])<.24)way[1]=.24
  return way
}
// The lantern of the shelter burns by night (plates.js): its pixel, its place in metres.
const lantern=[793,270,8.2,3.95,-16.25]
const burning=hour=>{const late=hour<12?hour+24:hour;return Math.max(0,Math.min(1,Math.min(late-18.33,29.67-late)*20))}
export async function animals(world){
  const {stage,gl,settings}=world
  await stage.prepare([vertex,fragment],[shadowVertex,shadowFragment])
  stage.texture('thicket',await picture(thicket),{kind:'mask'})
  const skin=stage.program(vertex,fragment),shade=stage.program(shadowVertex,shadowFragment)
  const sampler=gl.TEXTURE0+gl.getUniform(skin.id,gl.getUniformLocation(skin.id,'beasts')),wide=20

  // One layer with its animals. What an animal gives:
  //   box: left, top, right, bottom around the foot in centimetres of the animal, size: most pixels of the
  //   painting for a centimetre, from: the setting from which it is there, draw(easel, what, sun, values),
  //   at(time, values, settings, clock): nothing while it is away, or {x, y: foot on the painting, level: its ground in
  //   metres, scale: pixels for a centimetre, lift: pixels above the ground, grass: centimetres of grass before
  //   it, deep: how deep it is in the thicket (way.js), far: 0..1, now: share of the sun, rate: drawings in a second}
  function table(order,cast,grass=[]){
    cast=cast.map(one=>({...one,easel:easel(),tick:-1,what:null}))
    const list=[...cast,...grass.map(([x,y,high,half],i)=>({ground:y,tuft:true,shown:true,what:true,data:new Float32Array(wide),x,y,high,half}))]
    list.forEach((one,i)=>{one.index=i})
    const data=new Float32Array(list.length*wide),quads=stage.buffer(data,[4,4,4,4,4],1,gl.DYNAMIC_DRAW)
    let sheet=null,width=0,height=0,drawn=0
    const clock=hours(settings)
    function allot(){
      width=height=0
      for(const one of cast){
        const [l,t,r,b]=one.box,k=one.size*world.pixels
        one.w=Math.ceil((r-l)*k)+3;one.h=Math.ceil((b-t)*k)+3;one.row=height;one.tick=one.now=-1;one.across=one.down=0
        width=Math.max(width,one.w*2);height+=one.h
      }
      if(sheet)gl.deleteTexture(sheet)
      sheet=gl.createTexture()
      gl.activeTexture(sampler)
      gl.bindTexture(gl.TEXTURE_2D,sheet)
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,++height)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      drawn=world.pixels
      // Tufts have no drawing: they show the empty last line of the texture.
      for(const one of list)if(one.tuft){
        const {x,y,high,half}=one,side=half+high
        one.data.set([x-side,y-high-2,side*2,high+6,0,1,0,0,0,1,0,0,side,high+2,0,0,high,1.05,0,half])
      }
    }
    function redraw(one,what,sun,values,left,top){
      const {pixels}=world,k=what.scale*pixels,fx=(what.x-left)*pixels,fy=(what.y-(what.lift||0)-top)*pixels
      const ox=Math.floor(fx+one.box[0]*k),oy=Math.floor(fy+one.box[1]*k)
      // Far away an animal needs only a smaller canvas; a few sizes, for a new size costs time.
      const share=Math.min(1,Math.ceil(k/one.size/pixels*6)/6),w=Math.ceil(one.w*share),h=Math.ceil(one.h*share)
      one.left=ox/pixels+left;one.top=oy/pixels+top
      one.shown=ox<gl.drawingBufferWidth&&oy<gl.drawingBufferHeight&&ox+w>0&&oy+h>0
      if(!one.shown)return
      const [px,py,x,y,z]=lantern,[ax,ay,az]=onLevel(what.x,what.y,what.level),lx=px-what.x,ly=py-what.y+20*what.scale,l=Math.hypot(lx,ly)
      sun.lantern=burning(values.hour)*Math.max(0,1.15-Math.hypot(ax-x,ay-y,az-z)/17);sun.lx=lx/l;sun.ly=ly/l
      // A smaller drawing leaves nothing of a larger one behind.
      if(w<one.across||h<one.down)gl.texSubImage2D(gl.TEXTURE_2D,0,0,one.row,one.w*2,one.h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(one.w*one.h*8))
      one.across=w;one.down=h
      one.easel.open(w,h,k,fx-ox,fy-oy)
      one.draw(one.easel,what,sun,values)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,one.row,gl.RGBA,gl.UNSIGNED_BYTE,one.easel.colours)
      gl.texSubImage2D(gl.TEXTURE_2D,0,one.w,one.row,gl.RGBA,gl.UNSIGNED_BYTE,one.easel.lights)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
      // The foot, the shadow and the grass belong to the drawing: they move with it.
      const [sx,sy]=fall(what,values.toLamp),d=one.data??=new Float32Array(wide)
      d.set([one.left,one.top,(w-1)/pixels,(h-1)/pixels,0,one.row/height,(w-1)/width,(h-1)/height,
        what.far||0,(what.now??1)*sun.up,one.w/width,what.lift||0,what.x-one.left,what.y-(what.lift||0)-one.top,sx,sy,
        (what.grass||0)*what.scale,2.5*what.scale,sun.lantern,-(what.deep||0)])
      one.ground=what.y
    }
    return {order,
      draw(values){
        const amount=amounts[settings.animals]
        if(drawn!==world.pixels)allot()
        const {time,cut}=world
        clock.set(values.hour,time)
        const sun=lamp(values),left=cut[0]*view.width,top=cut[1]*view.height
        gl.activeTexture(sampler)
        gl.bindTexture(gl.TEXTURE_2D,sheet)
        let count=0
        for(let i=0;i<cast.length;i++){
          // Drawings come 24, 12, 8 or 6 times a second, at fixed moments: the same time gives the same
          // drawing. Neighbours take turns, so that no frame has to draw them all.
          const one=cast[i]
          const now=Math.floor(time*24+1e-4),key=now+Math.floor(values.hour*20)*1e7+(amount+Math.round(settings.wind*20)*10)*1e10
          if(key===one.now)continue
          one.now=key
          let what=amount>=one.from?one.at(now/24,values,settings,clock):null,moment=now
          if(what&&what.rate<24){moment=Math.max(0,now-(now+i)%Math.round(24/what.rate));if(moment!==now)what=one.at(moment/24,values,settings,clock)}
          one.what=what
          if(what&&moment+key-now!==one.tick){one.tick=moment+key-now;redraw(one,what,sun,values,left,top)}
        }
        for(const one of cast)if(one.what&&one.shown)count++
        // The farther ones first.
        list.sort((a,b)=>(a.ground||0)-(b.ground||0)||a.index-b.index)
        count+=grass.length
        if(!count)return
        let i=0
        const high=sun.up*evening(values.hour)*.8
        for(const one of list)if(one.what&&one.shown){if(one.tuft)one.data[9]=high;data.set(one.data,wide*i++)}
        quads.fill(count)
        if(sun.up>0){
          stage.use(shade,values)
          gl.blendFunc(gl.DST_COLOR,gl.ZERO)
          stage.quads(quads,count)
          gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
        }
        stage.use(skin,values)
        stage.quads(quads,count)
      },
      resize(){drawn=0},
      dispose(){gl.deleteTexture(sheet)}}
  }
  // They stand on the plates and before the plants behind them; the grass before them is made by the shader.
  // Only the squirrel on the trunk lies deeper, behind the sign and the fence.
  return [table(26,[climber()]),table(57,[cat(),rabbit(0),rabbit(1),rabbit(2),rabbit(3),squirrel(),hedgehog(),fox(),shiba()],tufts)]
}
