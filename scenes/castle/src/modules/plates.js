import vertex from '../shaders/plates.vert'
import fragment from '../shaders/plates.frag'
import tools from '../shaders/plates.tools.glsl'
import screen from '../shaders/screen.vert'
import unpack from '../shaders/plates.unpack.frag'
import data from '../assets/picture/picture.json'
import farTone from '../assets/picture/far-tone.webp'
import farForm from '../assets/picture/far-form.webp'
import farGlow from '../assets/picture/far-glow.webp'
import farFar from '../assets/picture/far-far.webp'
import farSunA from '../assets/picture/far-sun-a.webp'
import farSunB from '../assets/picture/far-sun-b.webp'
import farSunC from '../assets/picture/far-sun-c.webp'
import farSunD from '../assets/picture/far-sun-d.webp'
import middleTone from '../assets/picture/middle-tone.webp'
import middleForm from '../assets/picture/middle-form.webp'
import middleGlow from '../assets/picture/middle-glow.webp'
import middleFar from '../assets/picture/middle-far.webp'
import middleLight from '../assets/picture/middle-light.webp'
import middleSunA from '../assets/picture/middle-sun-a.webp'
import middleSunB from '../assets/picture/middle-sun-b.webp'
import middleSunC from '../assets/picture/middle-sun-c.webp'
import middleSunD from '../assets/picture/middle-sun-d.webp'
import frontTone from '../assets/picture/front-tone.webp'
import frontForm from '../assets/picture/front-form.webp'
import frontGlow from '../assets/picture/front-glow.webp'
import frontFar from '../assets/picture/front-far.webp'
import frontLight from '../assets/picture/front-light.webp'
import frontSunA from '../assets/picture/front-sun-a.webp'
import frontSunB from '../assets/picture/front-sun-b.webp'
import frontSunC from '../assets/picture/front-sun-c.webp'
import frontSunD from '../assets/picture/front-sun-d.webp'
import {picture} from './stage.js'
import {crop,view} from './layout.js'
import {fir} from './fir.js'

// What build/picture/render.cjs has drawn, in the light of the hour: plates that stand still. A plate
// knows the colour of its things, which way they look, how much of the sky they see, where sun and moon reach them at sixteen moments, how the lamps light them,
// how each of the four strings of the fir does, and how far they are.
const sheets={
  far:{order:10,maps:[farTone,farForm,farGlow,farFar,null,farSunA,farSunB,farSunC,farSunD]},
  middle:{order:20,maps:[middleTone,middleForm,middleGlow,middleFar,middleLight,middleSunA,middleSunB,middleSunC,middleSunD]},
  front:{order:40,maps:[frontTone,frontForm,frontGlow,frontFar,frontLight,frontSunA,frontSunB,frontSunC,frontSunD]}
}
const finest=data.width/view.width           // points of the stored plates for one point of the picture
// The maps are kept in the very points of the screen, so that nothing is smoothed twice: how fine they are and where
// the screen begins, in points of the picture. A lower rate of a slow computer keeps them.
function screenNow(level){
  const ratio=Math.min(devicePixelRatio||1,2),wide=innerWidth||1,tall=innerHeight||1
  const scale=ratio*Math.min(1,Math.sqrt(level.pixels/(wide*tall*ratio*ratio))),w=Math.max(1,Math.round(wide*scale)),h=Math.max(1,Math.round(tall*scale))
  const [left,top,part]=crop(w,h),fine=w/(part*view.width)
  return fine<finest?[fine,left*view.width,top*view.height]:[finest,0,0]
}
// The whole points of the screen that a plate covers, in points of the picture, and those of its gap.
function frameOf({rect:[x,y,w,h],fold:gap},[fine,left,top]){
  const low=v=>Math.floor(v*fine+.01),high=v=>Math.ceil(v*fine-.01),x0=low(x-left),y0=low(y-top),wide=high(x+w-left)-x0,tall=high(y+h-top)-y0
  const from=gap?high(x+gap[0]-left)-x0:wide,off=gap?low(x+gap[1]-left)-x0-from:0
  return {held:[left+x0/fine,top+y0/fine,wide/fine,tall/fine],wide,tall,off,fold:[from/wide,off/wide,wide/(wide-off),0]}
}
// A plate with an empty middle is stored without it: where it begins, how wide it is, both in shares of the plate,
// and how much wider everything is for that.
const foldOf=({rect:[,,w],fold:[a,b]=[w,w]})=>[a/w,(b-a)/w,w/(w-b+a),0],none=[1,0,1,0]
const picks=[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]

// Lanterns that swing, on all strings together.
const LANTERNS=Math.max(1,data.strings.reduce((sum,one)=>sum+one.count,0))

export async function plates(world){
  const {stage,gl}=world
  // Other parts shine on the snow with the same lamps.
  world.lamps=data.lamps
  const kinds=[0,1,2].map(kind=>`#define KIND ${kind}\n`+unpack),shines=name=>data.plates[name]?.light?'#define TREE\n':''
  const sources={far:tools+fragment,middle:`#define LANTERNS ${LANTERNS}\n`+shines('middle')+tools+fragment,front:shines('front')+tools+fragment}
  await stage.prepare(...Object.values(sources).map(source=>[vertex,source]),...kinds.map(source=>[screen,source]))
  const packers=kinds.map(source=>stage.program(screen,source)),programs=Object.fromEntries(Object.entries(sources).map(([name,source])=>[name,stage.program(vertex,source)]))
  const unitOf=(program,name)=>gl.getUniform(program.id,gl.getUniformLocation(program.id,name))
  const units=Object.fromEntries(['plateTone','plateForm','plateGlow','plateSunA','plateSunB','plateLight'].map(name=>[name,stage.unit(name)]))
  const stored=unitOf(packers[1],'stored'),storedFar=unitOf(packers[1],'storedFar')
  const bind=(unit,id)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,id)}
  const smooth=()=>{
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  }
  // Another thread unpacks the pictures: the next ones begin while one is worked on.
  const queue=Object.values(sheets).flatMap(one=>one.maps).filter(Boolean),coming=new Map()
  function take(source){
    const n=queue.indexOf(source)
    for(const one of queue.slice(n,n+4))if(!coming.has(one))coming.set(one,picture(one))
    const image=coming.get(source)
    coming.set(source,null)
    return image
  }
  // A stored map on the card, for a moment.
  async function upload(source,unit,colour){
    const image=await take(source),id=gl.createTexture()
    bind(unit,id)
    if(colour)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,image)
    smooth()
    await stage.rest()
    return id
  }
  // ratio: points of the stored map for one point of the texture. fold: columns that are left out, in shares.
  async function unpacked(kind,source,width,height,ratio,far,places){
    const from=await upload(source,stored,kind===0),aside=far&&await upload(far,storedFar,false)
    const id=gl.createTexture(),frame=gl.createFramebuffer()
    bind(units.plateTone,id)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height)
    smooth()
    bind(stored,from)
    if(aside)bind(storedFar,aside)
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0)
    gl.viewport(0,0,width,height)
    gl.disable(gl.BLEND)
    stage.use(packers[kind],blank,{goal:[width,height,ratio,0],...places})
    stage.cover()
    await stage.rest()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.deleteFramebuffer(frame)
    gl.deleteTexture(from)
    if(aside)gl.deleteTexture(aside)
    return id
  }
  const blank={cut:[0,0,1,1],pixels:1,breeze:[0,0,0,0],phase:[1,0,0,0],toLamp:[0,1,0],lampTone:[0,0,0],domeTone:[0,0,0],snowTone:[0,0,0],sideTone:[0,0,0],toSide:[0,0,1],hazeTone:[0,0,0],haze:0,warm:0,storm:0,bright:1}
  // The light of the lamps is stored half as fine as the plate, suns says how fine the shade is.
  async function sheet(plate,grid,maps){
    const {held,wide,tall,off,fold}=frameOf(plate,grid),{rect,fine:most=finest,suns=.5}=plate,own={suns:[],held,fold}
    const places={rect,held},folded={...places,fold,gap:foldOf(plate)}
    for(const [key,kind,source,aside] of maps){
      if(!source)continue
      const stored=key==='sun'?most*suns:key==='light'?most/2:most,share=Math.min(1,stored/grid[0]),whole=key==='tone'
      const id=await unpacked(kind,source,Math.round((whole?wide:wide-off)*share),Math.round(tall*share),stored/grid[0]/share,aside,whole?{...places,fold:none,gap:none}:folded)
      if(key==='sun')own.suns.push(id);else own[key]=id
    }
    return own
  }
  async function load(grid){
    const all={}
    coming.clear()
    for(const [name,{maps:[tone,form,glow,far,light,...suns]}] of Object.entries(sheets)){
      const plate=data.plates[name]
      if(plate)all[name]=await sheet(plate,grid,[['tone',0,tone],['form',1,form,far],['glow',0,glow],['light',2,plate.light&&light],...suns.map(one=>['sun',2,one])])
    }
    return all
  }
  const drop=all=>{for(const one of Object.values(all))for(const id of [one.tone,one.form,one.glow,one.light,...one.suns])if(id)gl.deleteTexture(id)}
  // The size of the screen is known before the scene is drawn for the first time, as in picture.js.
  let grid=screenNow(world.level),wanted=grid,busy=false,closed=false,ready=await load(grid)
  const other=()=>wanted.some((v,n)=>Math.abs(v-grid[n])>1e-4)
  // Another window gets its own maps. They are made aside, until then the old ones stay.
  async function renew(){
    if(busy)return
    busy=true
    try{
      while(!closed&&!gl.isContextLost()&&other()){
        const next=wanted
        // While somebody pulls at the window its size changes all the time.
        await new Promise(done=>setTimeout(done,250))
        if(next!==wanted)continue
        const made=await load(next)
        drop(ready)
        ready=made
        grid=next
      }
    }catch(error){if(!closed&&!gl.isContextLost())console.error('Wallpaper:',error)}
    finally{busy=false}
  }
  // The lanterns of the strings swing: lights.js says where they are now, their light falls on the courtyard.
  world.lanterns??=new Float32Array(LANTERNS*4)
  world.lanternsRest??=new Float32Array(LANTERNS*4)
  const dark={circuits:new Float32Array(16)}         // until garland.js has set them
  const show=(maps,a,b)=>{
    bind(units.plateTone,maps.tone);bind(units.plateForm,maps.form);bind(units.plateGlow,maps.glow)
    bind(units.plateSunA,maps.suns[a>>2]);bind(units.plateSunB,maps.suns[b>>2])
    if(maps.light)bind(units.plateLight,maps.light)
  }
  const layers=[]
  for(const [name,{order}] of Object.entries(sheets)){
    const plate=data.plates[name]
    if(!plate)continue
    const program=programs[name],cells=stage.buffer(new Float32Array(plate.pieces.flat()),[4])
    const [near,far]=plate.span,own={rect:plate.rect,fold:none,lanterns:world.lanterns,rests:world.lanternsRest,pickA:picks[0],pickB:picks[0],glint:[0,near,Math.log(far/near),0]}
    const draw=values=>{
      const [a,b]=values.masks
      own.pickA=picks[a&3];own.pickB=picks[b&3];own.glint[0]=values.solar?1:0;own.glint[3]=values.breeze[0]
      own.rect=ready[name].held;own.fold=ready[name].fold
      show(ready[name],a,b)
      stage.use(program,dark,values,own)
      stage.quads(cells)
    }
    layers.push({order,draw,
      resize:layers.length?undefined:()=>{
        const now=screenNow(world.level)
        if(now.some((v,n)=>v!==wanted[n]))wanted=now
        if(other())renew()
      },
      dispose(){closed=true}})
  }
  return [...layers,...await fir(world)]
}
