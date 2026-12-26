import vertex from '../../shaders/air.beam.vert'
import fragment from '../../shaders/air.beam.frag'
import dotVertex from '../../shaders/air.pollen.vert'
import dotFragment from '../../shaders/air.pollen.frag'
import {dice} from '../stage.js'
import {during} from '../birds/chance.js'

// Shafts of light, flat as paint. In the morning they fall through the crown of the right tree onto the
// platform, before sunset they fan out from the sun itself, behind the railcar and the shelter. A few
// sparks float in them.
// Every shaft: place across the bundle, width, length, strength.
const morning=[[-.95,.10,.92,.8],[-.62,.22,1,1],[-.2,.08,.84,.7],[.12,.3,.97,1],[.52,.1,.8,.75],[.78,.17,.9,.9]]
const evening=[[.02,.07,.95,.55],[.13,.045,.8,.8],[.24,.1,1,1],[.4,.05,.85,.7],[.52,.085,.95,.8],[.66,.045,.9,.9],[.76,.1,1,1],[.9,.06,.85,.7]]
export function beams({stage}){
  const program=stage.program(vertex,fragment),roll=dice(99),sparks=[]
  const [early,late]=[morning,evening].map(list=>stage.buffer(new Float32Array(list.flat()),[4]))
  for(let i=0;i<44;i++)sparks.push(roll(),roll(),roll(),roll())
  const dots=stage.buffer(new Float32Array(sparks),[4]),dot=stage.program(dotVertex,dotFragment)
  const own={beam:[0,0,0,0]},measure=values=>{
    own.beam[0]=during(values.hour,6.7,10.6,.9)*values.sunUp
    own.beam[1]=during(values.hour,16.2,18,.55)*values.sunUp
    // How far the bundle of the morning has turned with the sun.
    own.beam[2]=(values.hour-8.6)/2
    return own.beam[0]+own.beam[1]>.01
  }
  const shine=(list,n)=>values=>{
    if(!measure(values)||own.beam[n]<.01)return
    own.beam[3]=n
    stage.use(program,values,own)
    stage.quads(list)
  }
  return [
    {order:29,draw:shine(late,1)},{order:56,draw:shine(early,0)},
    {order:71,draw(values){if(measure(values)){stage.use(dot,values,own);stage.quads(dots)}}}
  ]
}
