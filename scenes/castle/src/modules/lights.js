import dotVertex from '../shaders/lights.dot.vert'
import dotFragment from '../shaders/lights.dot.frag'
import lanternVertex from '../shaders/lights.lantern.vert'
import lanternFragment from '../shaders/lights.lantern.frag'
import ropeVertex from '../shaders/lights.rope.vert'
import ropeFragment from '../shaders/lights.rope.frag'
import clockVertex from '../shaders/lights.clock.vert'
import clockFragment from '../shaders/lights.clock.frag'
import data from '../assets/picture/picture.json'
import {project} from './layout.js'
import {gust,period} from './wind.js'
import {dice} from './stage.js'

// Everything that shines by itself and is not in the plates: the lanterns on their strings, the small
// shine round the lamps of the walls, and the hands of the tower clock. The lights of the fir: garland.js.
const {sin,cos,tanh,PI}=Math
const parts=16                     // straight pieces of a rope
const strength=2.3                 // light of a swinging lantern in one metre, as in build/picture/render.js

export async function lights(world){
  const {stage}=world,random=dice(2207)
  await stage.prepare([dotVertex,dotFragment],[lanternVertex,lanternFragment],[ropeVertex,ropeFragment],[clockVertex,clockFragment])
  const halo=stage.program(dotVertex,dotFragment),lantern=stage.program(lanternVertex,lanternFragment)
  const rope=stage.program(ropeVertex,ropeFragment),clock=stage.program(clockVertex,clockFragment)
  const layers=[]

  // ---- The strings. Those behind the fir are drawn before it.
  const strings=data.strings.map((one,n)=>({...one,before:(one.from[2]+one.to[2])/2>-28,number:n,
    lanterns:Array.from({length:one.count},(_,i)=>({at:(i+.5)/one.count,seed:random(),rate:(310+Math.floor(random()*90))/100}))}))
  const total=strings.reduce((sum,one)=>sum+one.count,0),lamps=world.lanterns??=new Float32Array(total*4)
  // A point of a rope, at: 0..1 from one end to the other.
  function hang({from,to,sag,number},at,wind,time){
    const belly=4*at*(1-at),p=[0,1,2].map(k=>from[k]+(to[k]-from[k])*at),[x,y]=project(...p),g=gust(x,y,time)
    const push=wind*belly*(.10*(g-.35)+.045*g*sin(time*1.37+number*2+at*2.2))
    p[0]+=push
    p[2]+=push*.4
    p[1]-=sag*belly-Math.abs(push)*.25+wind*belly*.018*sin(time*2.11+number+at*5)
    return [p,g]
  }
  const groups=[26,34].map(order=>{
    const own=strings.filter(one=>one.before===(order===34)),count=own.reduce((sum,one)=>sum+one.count,0)
    return {order,strings:own,ropes:stage.buffer(new Float32Array(own.length*parts*6),[4,2],1,world.gl.DYNAMIC_DRAW),marks:stage.buffer(new Float32Array(count*6),[4,2],1,world.gl.DYNAMIC_DRAW)}
  }).filter(one=>one.strings.length)
  function swing(values){
    const [wind,time]=values.breeze
    let lamp=0
    for(const {strings,ropes,marks} of groups){
      let r=0,m=0
      for(const one of strings){
        let last=null
        for(let i=0;i<=parts;i++){
          const [p]=hang(one,i/parts,wind,time),[x,y,d]=project(...p)
          if(last){ropes.data.set([last[0],last[1],x,y,.022*820/d,d],r);r+=6}
          last=[x,y]
        }
        for(const {at,seed,rate} of one.lanterns){
          const [p,g]=hang(one,at,wind,time),[x,y,d]=project(...p)
          // It leans with the gust and swings like the weight that it is.
          const angle=.8*tanh(wind*(.15*(g-.35)+.11*g*sin(time*rate+seed*6.283)+.03*sin(time*rate*2+seed*20))/.8)
          marks.data.set([x,y,820/d,d,angle,seed],m);m+=6
          lamps.set([p[0]+.4*sin(angle),p[1]-.4*cos(angle),p[2],strength],lamp*4);lamp++
        }
      }
      ropes.fill()
      marks.fill()
    }
  }
  // How they hang without wind: so they are in the map of the warm light.
  swing({breeze:[0,0]})
  world.lanternsRest??=new Float32Array(total*4)
  world.lanternsRest.set(lamps)
  // The plates need to know where the lanterns are before the first of them is lit.
  layers.push({order:9.5,draw:swing})
  for(const {order,ropes,marks} of groups)layers.push({order,draw(values){
    stage.use(rope,values)
    stage.quads(ropes)
    stage.use(lantern,values)
    stage.quads(marks)
  }})

  // ---- A small shine round the lanterns on the walls, just behind the next plate
  const near=data.halos.map(([x,y,scale,metres,power,...tone])=>[x,y,.10*scale,Math.min(1,power/3),...tone,0,metres])
  for(const [order,from,to] of [[11.5,60,1e9],[21,14,60],[41,0,14]]){
    const own=near.filter(one=>one[8]>=from&&one[8]<to)
    if(!own.length)continue
    const list=stage.buffer(new Float32Array(own.flat()),[4,4,1]),look={shape:[9,0,0,0],glare:[0,.30,.085,.22]}
    layers.push({order,draw(values){
      if(values.warm<=0)return
      stage.use(halo,values,look)
      stage.quads(list)
    }})
  }

  // ---- The hands of the clock show the hour of the scene
  if(data.clock){
    const {at,radius,normal:[nx,,nz]}=data.clock,l=Math.hypot(nx,nz),out=.10
    const own={middle:[at[0]+nx/l*out,at[1],at[2]+nz/l*out],right:[nz/l*radius,0,-nx/l*radius],radius,hands:[0,1,0,1]}
    layers.push({order:11,draw(values){
      const a=values.hour/12*2*PI,b=values.hour%1*2*PI
      own.hands[0]=sin(a);own.hands[1]=cos(a);own.hands[2]=sin(b);own.hands[3]=cos(b)
      stage.use(clock,values,own)
      stage.quads(face)
    }})
  }
  const face=stage.buffer(new Float32Array(1),[1])
  return layers
}
