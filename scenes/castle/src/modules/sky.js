import screen from '../shaders/screen.vert'
import fragment from '../shaders/sky.frag'
import moonFragment from '../shaders/sky.moon.frag'
import starVertex from '../shaders/sky.star.vert'
import starFragment from '../shaders/sky.star.frag'
import copy from '../shaders/sky.pack.frag'
import cloudVertex from '../shaders/sky.cloud.vert'
import cloudFragment from '../shaders/sky.cloud.frag'
import table from '../assets/sky/clouds.json'
import left from '../assets/sky/cloud-left.webp'
import right from '../assets/sky/cloud-right.webp'
import fore from '../assets/sky/cloud-front.webp'
import back from '../assets/sky/cloud-back.webp'
import cover from '../assets/sky/cloud-cover.webp'
import dome from '../assets/sky/cloud-dome.webp'
import {view} from './layout.js'
import {picture,dice} from './stage.js'
import {smooth} from './light.js'

// The sky of 24 hours: air, moon, stars, thin ice clouds, broken cloud layers in lanes and the grey ceiling
// that brings the snow.
const bottom=500        // below this point of the painting there is only land

// Smooth noise in four channels that joins at its borders.
function grain(){
  const n=256,data=new Uint8ClampedArray(n*n*4),random=dice(41)
  for(let c=0;c<4;c++){
    const total=new Float32Array(n*n)
    for(const [cells,part] of [[8,.50],[16,.27],[32,.15],[64,.08]]){
      const grid=Float32Array.from({length:cells*cells},random),k=cells/n
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=x*k|0,j=y*k|0,a=x*k-i,b=y*k-j,u=a*a*(3-2*a),v=b*b*(3-2*b),r=(i+1)%cells,d=(j+1)%cells*cells
        total[y*n+x]+=part*((grid[j*cells+i]*(1-u)+grid[j*cells+r]*u)*(1-v)+(grid[d+i]*(1-u)+grid[d+r]*u)*v)
      }
    }
    // Every height is nearly as frequent as another.
    for(let i=0;i<n*n;i++){const x=(total[i]-.5)*3.1;data[i*4+c]=255*(.5+.5*x/Math.sqrt(1+x*x*.75))}
  }
  return new ImageData(data,n,n)
}
// Many faint stars and a few bright ones, more of them along the winter Milky Way.
function starry(){
  const random=dice(977),data=[]
  while(data.length<5600*6){
    const x=random()*(view.width+20)-10,y=random()*(bottom-60)-6,v=((x-560)*.74+(y-240)*.67)/130
    if(random()>.42+.58*Math.exp(-v*v))continue
    const light=Math.min(1.7,.020/(random()+.010)**.95)+.018
    data.push(x,y,light,.60-.5*Math.min(1,light*1.3)+random()*.12,random()**.8,random())
  }
  return new Float32Array(data)
}

// The clouds are pieces of broken layers. They move from the left to the right in lanes: far away they lie
// low, flat, small and close together and are slow, over the viewer they are large and fast. The lanes
// overlap. A lane is an endless row of places; the number of a place decides by chance which piece stands
// there. middle: its height on the painting, gap: between two places, share: of the places that have a
// cloud, for few, some, many and most, pace: points a second in a wind of 1.
const lanes=[
  {middle:[410,430],gap:165,size:[.34,.56],pace:.55,names:['lowA','lowC','lowB'],share:[.40,.70,.94,1]},
  {middle:[374,404],gap:250,size:[.48,.90],pace:.95,names:['lowB','shredB','lowA','lowC','midB'],share:[.22,.60,.90,1]},
  {middle:[318,364],gap:330,size:[.55,.92],pace:1.6,names:['midA','lowC','midB','shredC','lowB'],share:[.14,.52,.84,1]},
  {middle:[232,300],gap:400,size:[.75,1.12],pace:2.1,names:['midB','shredA','flockB','midA','shredC'],share:[.10,.52,.84,1]},
  {middle:[70,190],gap:460,size:[.75,1.15],pace:1.8,names:['flockA','shredB','flockB','shredA'],share:[.18,.54,.76,.95]},
  {middle:[40,190],gap:600,size:[.95,1.45],pace:3.1,names:['sheetA','shredC','sheetB'],share:[0,.52,.86,1]},
]
const [across,down]=table.size,most=64,seats=16
const veils={none:.0,few:.30,some:.55,many:.75,most:.4}       // thin ice clouds
// The same chance for the same place of a lane: 0..1.
function chance(lane,place,what){
  let n=Math.imul(place|0,0x27d4eb2d)^Math.imul(lane*8+what+1,0x165667b1)
  n=Math.imul(n^n>>>15,0x85ebca6b);n=Math.imul(n^n>>>13,0xc2b2ae35)
  return ((n^n>>>16)>>>0)/4294967296
}

export async function sky(world){
  const {stage,gl,settings}=world
  await stage.prepare([screen,fragment],[starVertex,starFragment],[cloudVertex,cloudFragment],[screen,moonFragment],[screen,copy])
  stage.texture('grain',grain(),{wrap:gl.REPEAT,mips:true})
  const target=gl.createFramebuffer()
  // Draws into a new texture of that size, then makes its smaller copies.
  async function drawn(name,width,height,passes){
    const {id}=stage.texture(name,null,{width,height})
    for(const [n,pass] of passes.entries()){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0)
      gl.viewport(0,0,width,height)
      if(passes.length>1)gl.colorMask(n===0,n===1,n===2,n===3)
      await pass()
      gl.colorMask(true,true,true,true)
      await stage.rest()
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindTexture(gl.TEXTURE_2D,id)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  // Upside down, as pictures are loaded: the first row of the texture is the top.
  const flipped={cut:[0,1,1,-1],pixels:1}
  const moonPaint=stage.program(screen,moonFragment),pack=stage.program(screen,copy)
  await drawn('moon',512,512,[()=>{stage.use(moonPaint,flipped);stage.cover()}])
  // Grey pictures are small files; the card gets them as channels of two textures.
  const planes=images=>images.map(source=>async()=>{
    const image=await picture(source),plane=stage.texture('plane',image,{kind:'mask'})
    gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    stage.use(pack,flipped)
    stage.cover()
    gl.deleteTexture(plane.id)
  })
  await drawn('lamps',across,down,planes([left,right,fore,back]))
  await drawn('water',across,down,planes([cover,dome]))
  gl.deleteFramebuffer(target)

  const air=stage.program(screen,fragment),heaven=stage.program(starVertex,starFragment),heaps=stage.program(cloudVertex,cloudFragment)
  const stars=stage.buffer(starry(),[4,2]),row=stage.buffer(new Float32Array(most*12),[4,4,4],1,gl.DYNAMIC_DRAW)
  const now={moony:[0,0,0,15],weather:[0,0,0,0],drift:[0,0,0,0],moonTone:[0,0,0],starlight:0,ceiling:0}
  const choice=()=>['few','some','many','most'].indexOf(settings.clouds)
  // Whether a place has a cloud. The ranks of neighbours are spread evenly: no long empty hours.
  const wanted=(l,n)=>(n*.618034+l*.37+chance(l,n,0)*.16+1e6)%1<(lanes[l].share[choice()]??0)?1:0
  // How much of a cloud is there. Only another setting changes it in the picture.
  const places=lanes.map(()=>new Float64Array(seats).fill(NaN)),grown=lanes.map(()=>new Float32Array(seats))
  // The wind may change at any moment: the way is added up in step().
  const pace=()=>.12+.88*settings.wind
  let way=0
  function fill(values){
    const {data}=row
    let count=0
    for(let l=0;l<lanes.length;l++){
      const {middle:[a,b],gap,names,size:[small,large],pace:speed}=lanes[l],moved=way*speed
      for(let n=Math.floor((-1300-moved)/gap);n<=Math.ceil((view.width+80-moved)/gap)&&count<most;n++){
        const seat=(n%seats+seats)%seats
        // A new place comes in outside of the picture, so its cloud is whole at once.
        if(places[l][seat]!==n){places[l][seat]=n;grown[l][seat]=wanted(l,n)}
        const there=grown[l][seat]
        if(there<=0)continue
        const pick=((n+Math.floor(chance(l,n,1)*2))%names.length+names.length)%names.length,[u,v,w,h]=table.clouds[names[pick]]
        const k=.5*(small+(large-small)*chance(l,n,2)),y=a+(b-a)*chance(l,n,4),x=n*gap+(chance(l,n,3)-.5)*gap*.7+moved
        if(x>view.width+10||x+w*k<-10)continue
        // The far air, by the way to a layer 1200 m high.
        const air=1-Math.exp(-values.haze*.13*view.horizon/(view.horizon-y))
        data.set([u/across,v/down,w/across,h/down,x,y-h*k/2,w*k,h*k,air,there,chance(l,n,6),chance(l,n,5)<.5?1:0],count++*12)
      }
    }
    row.fill(count)
    return count
  }
  return {order:0,
    step(t,dt){
      way+=dt*pace()
      for(let l=0;l<lanes.length;l++)for(let i=0;i<seats;i++){
        const n=places[l][i],there=grown[l]
        if(n===n)there[i]+=Math.max(-dt/5,Math.min(dt/5,wanted(l,n)-there[i]))
      }
    },
    seek(t){way=t*pace();for(const lane of places)lane.fill(NaN)},
    draw(values){
      const {skies,clouds:[high,soft],moonHigh,moonAt,moonUp,moon,sun,veil,storm,phase:[,,,night]}=values
      ;[now.top,now.high,now.low,now.rim]=skies
      now.soft=soft;now.sunHigh=high;now.moonHigh=moonHigh
      now.lampHigh=high.map((v,k)=>v+moonHigh[k])
      now.moonDir=moon;now.sunDir=sun
      now.ceiling=smooth(.28,.72,storm)
      const over=Math.max(now.ceiling,settings.clouds==='most'?.62:0)          // the last blue is gone between the clouds
      now.moony[0]=moonAt[0];now.moony[1]=moonAt[1];now.moony[2]=moonUp*(1-veil)**3*(1-over)
      // Low over the land the moon is yellow and dimmer.
      const deep=Math.exp(-(view.horizon-moonAt[1])/95)
      now.moonTone[0]=.112;now.moonTone[1]=.108*(1-.22*deep);now.moonTone[2]=.099*(1-.48*deep)
      now.weather[0]=(veils[settings.clouds]??0)*(1-over)
      now.weather[1]=over
      now.weather[2]=.5*night*(1-veil)**3*(settings.clouds==='none'?1:settings.clouds==='few'?.8:settings.clouds==='some'?.45:0)*(storm<.05?1:.3)
      now.starlight=night*(1-veil)*(1-over)
      now.weather[3]=now.starlight*(1-.55*now.moony[2])
      now.drift[0]=-way*.010;now.drift[1]=-way*.022
      // Only the part of the screen that shows the sky.
      const {width,height}=gl.canvas,[,top,,tall]=world.cut,edge=Math.round(height*Math.max(0,Math.min(1,(bottom/view.height-top)/tall)))
      gl.enable(gl.SCISSOR_TEST)
      if(edge<height){
        gl.scissor(0,0,width,height-edge)
        gl.clearColor(...values.hazeTone.map(v=>Math.min(1,v)**.45),1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      gl.scissor(0,height-edge,width,edge)
      stage.use(air,values,now)
      stage.cover()
      if(now.starlight>0){
        stage.use(heaven,values,now)
        stage.quads(stars,Math.round(stars.count*(.55+.45*world.level.detail)))
      }
      if(now.ceiling<.97){
        const count=fill(values)
        stage.use(heaps,values,now)
        stage.quads(row,count)
      }
      gl.disable(gl.SCISSOR_TEST)
    }}
}
