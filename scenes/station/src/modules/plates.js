import vertex from '../shaders/plates.vert'
import fragment from '../shaders/plates.frag'
import halo from '../shaders/plates.lamp.frag'
import back from '../assets/picture/back.webp'
import conifers from '../assets/picture/conifers.webp'
import middle from '../assets/picture/middle.webp'
import front from '../assets/picture/front.webp'
import cover from '../assets/picture/cover.webp'
import sway from '../assets/picture/sway.webp'
import plan from '../assets/picture/plan.webp'
import lit from '../assets/picture/lit.webp'
import heads from '../assets/picture/heads.webp'
import cells from '../assets/picture/cells.json'
import {picture,dice} from './stage.js'

// The distant wood, the land and near trees, what people have built, and the plants in front.
const sheets=[['conifers',19,conifers],['back',20,back],['middle',30,middle],['front',50,front]]
const wood=[144,232,128,128] // sway.py, WOOD
const lamp=[793,270]        // pixel of the painting, see lamp in plates.frag
const veils={none:0,few:.35,some:.6,many:.8,most:.9}

// Runs of cells that hold anything of a plate, as pieces of the painting. The back plate leaves out
// what lies deep behind the middle one, which hides it all and never moves.
const holds=(row,x)=>!row||x<0||x>=cells.columns||parseInt(row[x>>2],16)>>(3-(x&3))&1
const deep=(x,y)=>[-1,0,1].every(j=>[-1,0,1].every(i=>holds(cells.hidden[y+j],x+i)))
function pieces(name){
  if(name==='conifers')return new Float32Array(wood)
  const side=cells.cell/3,list=[]
  cells[name].forEach((row,y)=>{
    let from=-1
    for(let x=0;x<=cells.columns;x++){
      const full=x<cells.columns&&holds(row,x)&&!(name==='back'&&deep(x,y))
      if(full&&from<0)from=x
      if(!full&&from>=0){list.push(from*side,y*side,(x-from)*side,side);from=-1}
    }
  })
  return new Float32Array(list)
}
// red: relief of leaf shapes, cut at a height it gives clear patches of shade. green: slow blots for
// clouds and for the crowns of a wood. Both go on without a seam.
function relief(){
  const side=512,data=new Uint8ClampedArray(side*side*4).fill(255),leaves=new Float32Array(side*side),random=dice(41)
  for(let n=0;n<330;n++){
    const x0=random()*side,y0=random()*side,turn=random()*Math.PI*2,long=22+random()*30,wide=long*(.42+.2*random()),c=Math.cos(turn),s=Math.sin(turn),top=.35+.65*random()
    for(let y=-long|0;y<=long;y++)for(let x=-long|0;x<=long;x++){
      const u=(x*c+y*s)/long,v=(y*c-x*s)/wide,body=1-Math.abs(u)**1.5-Math.abs(v)*(1.15+.35*u)
      if(body<=0)continue
      const at=(y0+y&side-1)*side+(x0+x&side-1)
      leaves[at]=Math.max(leaves[at],top*Math.min(1,body*2.2))
    }
  }
  const blots=new Float32Array(side*side)
  let least=9,most=-9
  for(const [count,share] of [[4,1],[8,.5],[16,.25],[32,.1]]){
    const grid=Float32Array.from({length:count*count},random),step=side/count
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const i=x/step|0,j=y/step|0,ease=t=>t*t*(3-2*t),u=ease(x/step-i),v=ease(y/step-j),at=(a,b)=>grid[(b%count)*count+a%count]
      blots[y*side+x]+=share*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v)
    }
  }
  for(const v of blots){least=Math.min(least,v);most=Math.max(most,v)}
  for(let i=0;i<side*side;i++){data[i*4]=leaves[i]*255;data[i*4+1]=(blots[i]-least)/(most-least)*255}
  return new ImageData(data,side,side)
}
// Three grey pictures one below the other -> red, green and blue of one.
function pile(image){
  const canvas=document.createElement('canvas'),{width}=image,height=image.height/3,count=width*height*4
  Object.assign(canvas,{width,height:image.height})
  const pen=canvas.getContext('2d')
  pen.drawImage(image,0,0)
  const {data}=pen.getImageData(0,0,width,image.height),out=new ImageData(width,height)
  for(let i=0;i<count;i+=4){out.data[i]=data[i];out.data[i+1]=data[i+count];out.data[i+2]=data[i+2*count];out.data[i+3]=255}
  return out
}
// The lamp burns from 18:20 to 5:40. It starts and dies with a few blinks and stumbles now and then.
function burning(hour,time){
  const late=hour<12?hour+24:hour,on=(late-18.33)*60,off=(29.67-late)*60,edge=Math.min(on,off)
  if(edge<=0)return 0
  let light=edge<3?(Math.sin(edge*21)+Math.sin(edge*47)>-.2?.55+edge*.15:.08):1
  const beat=time%47                       // seconds: once in three quarters of a minute
  if(beat>31&&beat<31.9)light*=Math.sin(beat*44)>-.1?.95:.3
  return light*(.97+.03*Math.sin(time*9.1)*Math.sin(time*3.7))
}

export async function plates({stage,settings}){
  const {gl}=stage
  const [covers,wind,planes,light,rails,...pictures]=await Promise.all([cover,sway,plan,lit,heads,...sheets.map(sheet=>sheet[2])].map(picture))
  const shader=name=>{
    const layer=name==='conifers'?'BACK\n#define CONIFERS':name==='back'?'BACK\n#define CANOPY':name.toUpperCase()
    return '#define '+layer+'\n#define PLATE '+name+'\n'+fragment
  }
  await stage.prepare(...sheets.map(([name])=>[vertex,shader(name)]),[vertex,halo])
  for(const [n,[name]] of sheets.entries()){
    stage.texture(name,pictures[n],{mips:true})
    await stage.rest()
  }
  const layers=sheets.map(([name,order])=>{
    const program=stage.program(vertex,shader(name)),buffer=stage.buffer(pieces(name),[4])
    // Leaves have the light of their plate: they find the lamp and the clouds in the same values.
    return {order,draw(values){stage.use(program,Object.assign(values,extra(values)));stage.quads(buffer)}}
  })
  stage.texture('cover',covers,{mips:true})
  await stage.rest()
  stage.texture('soften',wind)
  stage.texture('plan',planes,{kind:'exact'})
  await stage.rest()
  stage.texture('lit',pile(light))
  stage.texture('heads',rails,{kind:'mask',mips:true})
  stage.texture('crown',relief(),{mips:true,wrap:gl.REPEAT})
  const own={wood,veil:0,lantern:[lamp[0],lamp[1],0,0]}
  let time=0
  function extra(values){
    own.veil=veils[settings.clouds]*Math.min(1,values.sunUp)*values.phase[0]
    own.lantern[2]=burning(values.hour,time)
    return own
  }
  const shine=stage.program(vertex,halo),around=stage.buffer(new Float32Array([lamp[0]-150,lamp[1]-130,300,260]),[4])
  layers.push({order:31,step(t){time=t},seek(t){time=t},draw(values){stage.use(shine,values,extra(values));stage.quads(around)}})
  return layers
}
