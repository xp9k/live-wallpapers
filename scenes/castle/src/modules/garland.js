import hold from '../shaders/garland.hold.glsl'
import sway from '../shaders/fir.sway.glsl'
import away from '../shaders/plates.away.glsl'
import glow from '../shaders/garland.light.glsl'
import bulbVertex from '../shaders/garland.bulb.vert'
import bulbFragment from '../shaders/garland.bulb.frag'
import poolVertex from '../shaders/garland.pool.vert'
import poolFragment from '../shaders/garland.pool.frag'
import ballVertex from '../shaders/garland.ball.vert'
import ballFragment from '../shaders/garland.ball.frag'
import wireVertex from '../shaders/garland.wire.vert'
import wireFragment from '../shaders/garland.wire.frag'
import starVertex from '../shaders/garland.star.vert'
import starFragment from '../shaders/garland.star.frag'
import plan from '../assets/fir/fir.json'
import {smooth} from './light.js'
import {dice} from './stage.js'

// The lights of the fir: four strings wind round it one beside the other, fairy lights and glass bulbs,
// and a star of brass and frosted glass on top. Four ways to burn: 'warm', 'colour', 'chase', and 'show',
// where these and a finale take turns.
const {sin,exp,floor,PI}=Math
const turn=40,change=4                 // seconds of one way in the show, and of the change to the next
// A place among the four ways: calm warm white, colours, running light, finale.
const ways={warm:[1,0,0,0],colour:[0,1,0,0],chase:[0,0,1,0]}
function way(mode,time){
  if(ways[mode])return ways[mode]
  // First the colours, then the running light, warm white, the finale.
  const x=((time/turn)%4+4)%4,n=floor(x),next=smooth(1-change/turn,1,x-n)
  return [2,0,1,3].map(k=>(k===n?1-next:0)+(k===(n+1)%4?next:0))
}
const fract=x=>x-floor(x),mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
// The same as in garland.light.glsl. own does not matter for the mean of a string.
const glasses=[[1,.475,.165],[.92,.115,.060],[.150,.560,.200],[.170,.310,.900],[1,.430,.085]],white=glasses[0]
const glass=p=>{const i=floor(p);return mix(glasses[(i%5+5)%5],glasses[((i+1)%5+5)%5],smooth(.55,1,p-i))}
function light(modes,paces,circuit,u){
  const c=[0,0,0],add=(tone,share)=>{for(let k=0;k<3;k++)c[k]+=tone[k]*share}
  if(modes[0])add(white,modes[0]*.93)
  if(modes[1])add(glass(paces[0]+circuit*1.25+u*.7),modes[1]*.95)
  if(modes[2]){
    const x=paces[1]-u*6+circuit*.25+20,f=fract(x)
    add(white,modes[2]*.38)
    add(mix(white,glass(floor(x)*2+circuit),.97),modes[2]*2.45*exp(-f*3.6)*smooth(0,.07,f))
  }
  if(modes[3]){
    const x=paces[2]-u*.85+circuit*.04+20,f=(fract(x)-.5)*5.5
    add(white,modes[3]*.30)
    add(mix(white,glass(floor(x)*2+circuit*.5),.95),modes[3]*1.6*exp(-f*f))
    add([1,.66,.36],modes[3]*2.6*.036)         // mean of the sparks
  }
  return c
}
// How the lights burn at a moment. The colours change every 14 s, the light runs past a bulb every 3 s, a
// wave of the finale climbs the tree in 7 s: nothing larger than one bulb is quicker.
function state(time,settings,values){
  const [before,after,share]=values?.show??[settings.garland,settings.garland,1]
  return {modes:mix(way(before,time),way(after,time),share),paces:[(time/14)%5,(time/3)%50,(time/7)%50,0]}
}
// Mean light of the four strings, straight light: a pure function of time, settings and values of the hour.
// By day it is a quarter (values.festive is already in it). The fir and the ground take their light from it,
// snow.js colours the flakes near the fir.
const steps=96                       // enough for the short lights that run along a string
export function circuits(time,settings,values){
  const {modes,paces}=state(time,settings,values),part=(values?.festive??1)/steps
  return [0,1,2,3].map(circuit=>{
    const sum=[0,0,0]
    for(let i=0;i<steps;i++)light(modes,paces,circuit,(i+.5)/steps).forEach((v,k)=>{sum[k]+=v*part})
    return sum
  })
}

const skins=['teal','berry','silver','gold']
export async function garland(world){
  const {stage,settings,gl}=world,random=dice(5501),{star,wires,wireFields}=plan
  // world.tree is the fir of fir-sim.js, its state moves everything here; firAway() says which needles stand before it.
  const holds=sway+away+hold,body=holds+glow
  await stage.prepare([body+bulbVertex,bulbFragment],[body+starVertex,starFragment],[body+wireVertex,away+wireFragment],[body+ballVertex,holds+ballFragment],[body+poolVertex,away+poolFragment])
  const light_=stage.program(body+bulbVertex,bulbFragment),crown=stage.program(body+starVertex,starFragment)
  const wire=stage.program(body+wireVertex,away+wireFragment),globe=stage.program(body+ballVertex,holds+ballFragment)
  const pool=stage.program(body+poolVertex,away+poolFragment)
  const named=(fields,row)=>Object.fromEntries(fields.map((name,n)=>[name,row[n]])),read=({fields,rows})=>rows.map(row=>{const one=named(fields,row);return {...one,at:[one.x,one.y,one.z]}})
  const bulbs=read(plan.bulbs),balls=read(plan.balls),holds2=one=>[one.branch,one.s,one.twig,one.along,one.branch2,one.s2,one.twig2,one.along2]
  for(const one of bulbs)one.own=random()

  // ---- Bulbs: the small ones first. Those behind a ball are drawn before it.
  const screen=([x,y,z])=>[640-820*x/z,492+820*(y-2.3)/z,-820/z]
  const shown=[...balls],discs=shown.map(one=>[...screen(one.at),one.at[2],one.size])
  const behind=({at})=>{const [x,y,k]=screen(at);return discs.some(([a,b,,z,size])=>z>at[2]&&Math.hypot(x-a,y-b)<size*k*1.05)}
  const list=some=>stage.buffer(new Float32Array(some.sort((a,b)=>a.glass-b.glass).flatMap(one=>
    [...one.at,one.size,...holds2(one),one.circuit,one.u,one.own,one.glass,one.share])),[4,4,4,4,1])
  const hidden=bulbs.filter(behind),lights=[list(hidden),list(bulbs.filter(one=>!hidden.includes(one)))]

  // ---- Wires
  const pieces=wires.flatMap(({points})=>{
    const ends=points.map(row=>{const one=named(wireFields,row);return [one.x,one.y,one.z,one.share,...holds2(one)]})
    return ends.slice(1).flatMap((b,i)=>[...ends[i],...b])
  })
  const lines=stage.buffer(new Float32Array(pieces),[4,4,4,4,4,4])

  // ---- Balls: each knows the four bulbs that shine on it most.
  shown.sort((a,b)=>a.at[2]-b.at[2])
  const globes=stage.buffer(new Float32Array(shown.flatMap(one=>{
    const {at,size}=one,four=bulbs.map(b=>[b,(b.size/.008)**1.2/Math.hypot(...b.at.map((v,k)=>v-at[k]))**2]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([b])=>b)
    return [...at,size,0,1,0,0,Math.max(0,skins.indexOf(one.skin)),one.ribbed,random(),one.hang,
      ...four.flatMap(b=>[...b.at.map((v,k)=>(v-at[k])/size),b.size/size]),...['circuit','u','own'].flatMap(key=>four.map(b=>b[key]))]
  })),[4,4,4,4,4,4,4,4,4,4],1,gl.DYNAMIC_DRAW)
  // The simulation says where they swing: middle, radius, way to the hook, turn.
  const numbers=shown.map(one=>balls.indexOf(one))
  function swing(from){
    for(let i=0;i<numbers.length;i++)for(let k=0;k<8;k++)globes.data[i*40+k]=from[numbers[i]*8+k]
    globes.fill()
  }

  // ---- The star: its panes, the heart, the shine round it.
  const parts={arm:0,petal:1},plain=[]
  const {at}=star,heart=star.panes.find(([part])=>part==='heart')?.[1]
  plain.push([...at,3,...at,...at,...at])
  for(const [part,points] of star.panes)if(part in parts)plain.push([...points[0],parts[part],...points[1],...points[2],...points[3]])
  // Two radii of the heart: a corner of it and the one a quarter further.
  if(heart){const m=[0,1,2].map(k=>heart.reduce((sum,p)=>sum+p[k]/8,0)),half=n=>m.map((v,k)=>(heart[n][k]+heart[(n+1)%8][k])/2),long=p=>p.map((v,k)=>m[k]+(v-m[k])/.924);plain.push([...m,2,...long(half(1)),...long(half(7)),...m])}
  const glass_=stage.buffer(new Float32Array(plain.flat()),[4,3,3,3])

  const own={modes:[1,0,0,0],paces:[0,0,0,0],starTone:[1,1,1],glowTone:[1,1,1]}
  world.firLight={at:[-6.5,7.2,-24],colours:circuits(world.time,settings)}
  let time=world.time
  const four=new Float32Array(16)
  return [
    // Before everything that the fir shines on.
    {order:.5,
      step(t){time=t},
      seek(t){time=t},
      draw(values){
        Object.assign(own,state(time,settings,values))
        const colours=world.firLight.colours=circuits(time,settings,values)
        colours.forEach((one,n)=>four.set(one,n*4))
        values.circuits=four
        own.glowTone=[0,1,2].map(k=>colours.reduce((sum,one)=>sum+one[k]/4,0))
        // The star follows what arrives at the top, softly and nearer to white.
        const up=[0,0,0]
        for(let c=0;c<4;c++)for(const u of [.90,1])light(own.modes,own.paces,c,u).forEach((v,k)=>{up[k]+=v/8})
        const mean=(up[0]+up[1]+up[2])/3
        own.starTone=up.map((v,k)=>(.55*white[k]+.66*v+.36*mean*white[k])*values.festive**1.6)
      }},
    // The pools of light: more of what the fir shows there, never over white.
    {order:31,draw(values){
      if(values.festive<=.26)return
      gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE)
      stage.use(pool,values,own)
      for(const one of lights)stage.quads(one)
    }},
    {order:32,draw(values){
      stage.use(wire,values,own);stage.quads(lines)
      stage.use(light_,values,own);stage.quads(lights[0])
      swing(world.tree.balls);stage.use(globe,values,own);stage.quads(globes)
      stage.use(light_,values,own);stage.quads(lights[1])
    }},
    {order:32.5,draw(values){
      stage.use(crown,values,own)
      stage.quads(glass_)
    }}]
}
