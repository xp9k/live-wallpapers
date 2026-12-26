import vertex from '../shaders/screen.vert'
import fragment from '../shaders/sky.frag'
import starVertex from '../shaders/sky.star.vert'
import starFragment from '../shaders/sky.star.frag'
import galaxy from '../assets/picture/galaxy.webp'
import moon from '../assets/picture/moon.webp'
import {picture,dice} from './stage.js'
import {clouds} from './sky-clouds.js'
import {smooth} from './light.js'

// The sky of 24 hours: broad strokes of colour, sun, stars, the Milky Way, the moon, and clouds.
const bottom=362    // below this pixel of the painting there is always land
// Smooth noise in four channels that joins at its borders: the brush of the sky and of the clouds.
function grain(){
  const n=256,data=new Uint8ClampedArray(n*n*4),random=dice(41)
  for(let c=0;c<4;c++){
    const total=new Float32Array(n*n)
    for(const [cells,part] of [[8,.56],[16,.29],[32,.15]]){
      const grid=Float32Array.from({length:cells*cells},random),k=cells/n
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=x*k|0,j=y*k|0,a=x*k-i,b=y*k-j,u=a*a*(3-2*a),v=b*b*(3-2*b),r=(i+1)%cells,d=(j+1)%cells*cells
        total[y*n+x]+=part*((grid[j*cells+i]*(1-u)+grid[j*cells+r]*u)*(1-v)+(grid[d+i]*(1-u)+grid[d+r]*u)*v)
      }
    }
    // Every height is as frequent as another, nearly: borders of dabs are spread evenly.
    for(let i=0;i<n*n;i++){const x=(total[i]-.5)*3.1;data[i*4+c]=255*(.5+.5*x/Math.sqrt(1+x*x*.75))}
  }
  return new ImageData(data,n,n)
}
// Stars: many small, few large ones, crowded along the Milky Way (its line: sky.night.py).
function starry(){
  const random=dice(977),data=[]
  while(data.length<3900*6){
    const x=random()*1010-5,y=random()*340-4,v=((x-286)*.694+(y-330)*.72)/66
    const crowd=.09+.91*Math.exp(-v*v*1.6)
    if(random()>crowd)continue
    const size=random(),r=size>.9935?.98+random()*.45:size>.972?.62+random()*.25:.17+.34*size*random()+.05
    data.push(x,y,r,.62-Math.min(.55,r*.42)+random()*.12,random()*random()*.55+random()*.45,random())
  }
  return new Float32Array(data)
}

export async function sky(world){
  const {stage,gl}=world
  await stage.prepare([vertex,fragment],[starVertex,starFragment])
  stage.texture('grain',grain(),{wrap:gl.REPEAT,mips:true})
  stage.texture('galaxy',await picture(galaxy),{mips:true})
  stage.texture('moon',await picture(moon),{kind:'mask',mips:true})
  const program=stage.program(vertex,fragment),heaven=stage.program(starVertex,starFragment)
  const stars=stage.buffer(starry(),[4,2]),heaps=await clouds(world)
  const now={sunny:[0,0,0,0],moony:[0,0,0,0],lampAt:[0,0,0,0],streak:[0,0,0,0],glare:[0,0,0],streaking:0,starlight:0}
  let time=0
  // Once in about 40 seconds a shooting star, for half a second, somewhere in the open sky.
  function shooting(){
    const turn=Math.floor(time/40),random=dice(turn*7919+13)
    random();random()
    const start=turn*40+3+random()*34,t=(time-start)/(.42+random()*.2)
    now.streaking=0
    if(t<0||t>1.15)return
    const x=300+random()*420,y=8+random()*85,angle=(random()<.6?2.45:.62)+random()*.25,long=105+random()*80,cx=Math.cos(angle),cy=Math.sin(angle)
    const tail=long*.55*Math.min(1,t*2.2)
    now.streak[0]=x+cx*long*t;now.streak[1]=y+cy*long*t;now.streak[2]=-cx*tail;now.streak[3]=-cy*tail
    now.streaking=smooth(0,.12,t)*(1-smooth(.62,1.15,t))
  }
  return {order:0,
    step(t,dt){time=t;heaps.step(dt)},
    seek(t){time=t;heaps.seek(t)},
    draw(values){
      const {skies,clouds:tones,sunAt,sunUp,moonAt,moonUp,phase:[,gold,,night],hour,toLamp,solar}=values
      ;[now.zenith,now.high,now.low,now.rim]=skies;[now.lit,now.body,now.shade]=tones
      const evening=hour>14,seen=evening?smooth(16.3,16.7,hour)*sunUp:0
      const glowing=evening?smooth(15.2,17,hour)*(1-smooth(18.3,19.2,hour)):0
      now.sunny[0]=sunAt[0];now.sunny[1]=sunAt[1];now.sunny[2]=seen;now.sunny[3]=glowing
      now.moony[0]=moonAt[0];now.moony[1]=moonAt[1];now.moony[2]=moonUp;now.moony[3]=16
      const back=smooth(.3,.92,-toLamp[2])
      const lampAt=solar?sunAt:moonAt
      now.lampAt[0]=lampAt[0];now.lampAt[1]=lampAt[1];now.lampAt[2]=back*(solar?1:moonUp);now.lampAt[3]=solar?gold:0
      for(let i=0;i<3;i++)now.glare[i]=now.lit[i]*1.05+(i===0?.22:i===1?.10:0)*glowing
      now.starlight=night
      if(night>.5)shooting();else now.streaking=0
      // Only the part of the screen that shows the sky.
      const {width,height}=gl.canvas,[,top,,tall]=world.cut,edge=Math.round(height*Math.max(0,Math.min(1,(bottom/720-top)/tall)))
      gl.enable(gl.SCISSOR_TEST)
      if(edge<height){
        const [r,g,b]=values.hazeTone
        gl.scissor(0,0,width,height-edge)
        gl.clearColor(r**.45,g**.45,b**.45,1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      gl.scissor(0,height-edge,width,edge)
      stage.use(program,values,now)
      stage.cover()
      if(night>0){
        stage.use(heaven,values,now)
        stage.quads(stars,Math.round(stars.count*(.6+.4*world.level.detail)))
      }
      heaps.draw(values,now)
      gl.disable(gl.SCISSOR_TEST)
    }}
}
