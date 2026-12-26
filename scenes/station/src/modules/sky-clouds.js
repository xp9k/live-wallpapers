import table from '../assets/picture/clouds.json'
import edge from '../assets/picture/cloud-edge.webp'
import dense from '../assets/picture/cloud-dense.webp'
import tone from '../assets/picture/cloud-tone.webp'
import side from '../assets/picture/cloud-side.webp'
import fall from '../assets/picture/cloud-fall.webp'
import screen from '../shaders/screen.vert'
import copy from '../shaders/sky.pack.frag'
import vertex from '../shaders/sky.cloud.vert'
import fragment from '../shaders/sky.cloud.frag'
import {picture} from './stage.js'

// Clouds move from the left to the right in lanes, as the air carries them: the near ones stand high
// on the picture, are large and fast, the far ones low, small and slow. A lane is an endless row of
// places; the number of a place decides by chance which cloud stands there, so nothing repeats.
// At the time 20 the clouds of the painting stand where they are painted.
//   gap: pixels between the places, speed: pixels a second in a breeze, base: height of their
//   undersides, far: air in front of them, share: of the places that have a cloud, for few, some,
//   many, most, cast: the painted clouds and where they stand
const own=(name,place,rank=0)=>({name,place,rank})
const lanes=[
  {gap:430,speed:2,base:[52,112],far:.10,size:[.8,1.15],names:['mare','brush','wisps','crumbs'],share:[.35,.7,.85,.9],cast:[own('wisps',0),own('crumbs',0),own('brush',[770,46],.4)]},
  {gap:480,speed:.8,base:[318,328],far:.34,size:[.85,1.1],names:['veil','layers','row'],share:[.6,1,1,1],cast:[own('veil',[96,258]),own('layers',[560,270])]},
  {gap:235,speed:1.3,base:[280,294],far:.40,size:[.42,.75],names:['row','cluster','bank','puff','low','dome'],share:[.3,.72,.95,1],cast:[own('low',0),own('row',[500,234],.4),own('cluster',[668,232],.4)]},
  {gap:320,speed:2.1,base:[256,270],far:.20,size:[.62,.95],names:['dome','ragged','bank','heap','cluster','low'],share:[.22,.68,.95,1],cast:[own('heap',0),own('ragged',[700,130],.4)]},
  {gap:420,speed:3.5,base:[205,238],far:.04,size:[.82,1.12],names:['giant','pair','dome','tower','ragged','bank'],share:[.12,.70,.92,1],cast:[own('tower',0,.4),own('flat',0),own('pair',[640,10],.4)]},
  {gap:340,speed:3,base:[190,262],far:.10,size:[.8,1.2],names:['bank','pair','ragged','dome','heap'],share:[0,0,.66,1]},
  {gap:270,speed:4.2,base:[110,215],far:0,size:[.9,1.3],names:['giant','bank','pair','dome','tower'],share:[0,0,.25,1]},
]
const [across,down]=table.size,most=72
// The same chance for the same place of a lane: 0..1.
function chance(lane,place,what){
  let n=Math.imul(place|0,0x27d4eb2d)^Math.imul(lane*8+what+1,0x165667b1)
  n=Math.imul(n^n>>>15,0x85ebca6b);n=Math.imul(n^n>>>13,0xc2b2ae35)
  return ((n^n>>>16)>>>0)/4294967296
}

export async function clouds({stage,settings}){
  await stage.prepare([screen,copy],[vertex,fragment])
  const {gl}=stage,pack=stage.program(screen,copy),target=gl.createFramebuffer()
  // Grey pictures are small files; the card gets them as channels of one texture.
  async function sheet(name,width,height,planes){
    const {id}=stage.texture(name,null,{width,height}),images=[]
    for(const plane of planes)images.push(await picture(plane))
    gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0)
    gl.viewport(0,0,width,height)
    for(const [n,image] of images.entries()){
      const plane=stage.texture('plane',image,{kind:'mask'})
      gl.colorMask(n===0,n===1,n===2,n===3)
      // Upside down, as pictures are loaded: the first row of the sheet is its top.
      stage.use(pack,{cut:[0,1,1,-1]})
      stage.cover()
      gl.deleteTexture(plane.id)
      await stage.rest()
      gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    }
    gl.colorMask(true,true,true,true)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindTexture(gl.TEXTURE_2D,id)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D,null)
  }
  await sheet('heaps',across,down,[edge,dense,tone])
  await sheet('sides',across/2,down/2,[side,fall])
  gl.deleteFramebuffer(target)

  const program=stage.program(vertex,fragment),row=stage.buffer(new Float32Array(most*12),[4,4,4],1,gl.DYNAMIC_DRAW)
  const choice=()=>['few','some','many','most'].indexOf(settings.clouds)
  // Whether a place has a cloud. The ranks of neighbours are spread evenly: no long empty hours.
  // After the painted clouds the next one is never far away.
  const rank=(l,n)=>lanes[l].cast?.[n]?.rank??(n===-1?.5:(n*.618034+l*.37+chance(l,n,0)*.16+1e6)%1)
  const wanted=(l,n)=>rank(l,n)<(lanes[l].share[choice()]??0)?1:0
  const pick=(l,n)=>Math.floor(chance(l,n,1)*lanes[l].names.length)
  // How much of a cloud is there. Only another setting changes it in the picture, dab by dab.
  const seats=16,places=lanes.map(()=>new Float64Array(seats).fill(NaN)),grown=lanes.map(()=>new Float32Array(seats))
  // The wind may change at any moment: the way is added up, not computed from the hour.
  const pace=()=>.22+.78*settings.wind
  let way=0
  const extra={across:table.across}
  return {
    seek(time){way=time*pace()-20;for(const lane of places)lane.fill(NaN)},
    step(dt){
      way+=dt*pace()
      for(let l=0;l<lanes.length;l++)for(let i=0;i<seats;i++){
        const n=places[l][i],there=grown[l]
        if(n===n)there[i]+=Math.max(-dt/5,Math.min(dt/5,wanted(l,n)-there[i]))
      }
    },
    draw(values,now){
      const {data}=row
      let count=0
      for(let l=0;l<lanes.length;l++){
        const lane=lanes[l],moved=way*lane.speed,{gap,cast}=lane
        for(let n=Math.floor((-600-moved)/gap);n<=Math.ceil((1290-moved)/gap)&&count<most;n++){
          const painted=cast?.[n],seat=(n%seats+seats)%seats
          // A new place comes in outside of the picture, so its cloud is whole at once.
          if(places[l][seat]!==n){places[l][seat]=n;grown[l][seat]=wanted(l,n)}
          const there=grown[l][seat]
          if(there<=0)continue
          const {names}=lane,kind=pick(l,n),same=kind===pick(l,n-1)||names[kind]===cast?.[n+1]?.name
          const name=painted?painted.name:names[(kind+(same?1:0))%names.length],[u,v,w,h,left,top]=table.clouds[name]
          const size=painted?1:lane.size[0]+(lane.size[1]-lane.size[0])*chance(l,n,2),k=size/table.dense
          const x=(painted?painted.place?painted.place[0]:left:n*gap+(chance(l,n,3)-.5)*gap*.55)+moved
          const y=painted?painted.place?painted.place[1]:top:lane.base[0]+(lane.base[1]-lane.base[0])*chance(l,n,4)-h*k
          if(x>1285||x+w*k<-5)continue
          let i=count++*12
          data[i++]=x;data[i++]=y;data[i++]=w*k;data[i++]=h*k
          data[i++]=u/across;data[i++]=v/down;data[i++]=w/across;data[i++]=h/down
          data[i++]=lane.far;data[i++]=there;data[i++]=painted?.13+.21*n:chance(l,n,5);data[i++]=size
        }
      }
      if(!count)return
      row.fill(count)
      stage.use(program,values,now,extra)
      stage.quads(row,count)
    }}
}
