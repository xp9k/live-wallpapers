import vertex from '../../shaders/air.firefly.vert'
import fragment from '../../shaders/air.firefly.frag'
import {dice} from '../stage.js'
import {during} from '../birds/chance.js'

// Fireflies wander in slow curves and breathe light. All of it runs on the video card from the time.
// Near ones float over the grass and the rails, far ones between the trees. Every one: home x and y,
// pixels per metre, y of the ground under it; four numbers of its own.
const most=160,share=.62
export function fireflies({stage,settings,gl}){
  const roll=dice(4711),near=[],far=[]
  const between=(a,b)=>a+(b-a)*roll()
  for(let i=0;i<most;i++){
    if(i<most*share){
      const bed=roll()
      let x,deep,level=2.15
      if(bed<.42){deep=between(455,735);x=between(-10,330-(735-deep)*.1)}
      else if(bed<.72){deep=between(450,690);x=between(250,330+(deep-397)*1.05)}
      else{deep=between(478,585);x=between(900,1285);level=1.105}
      const s=(deep-397)/level
      near.push(x,deep-between(.12,1.15)*s,s,deep,roll(),roll(),roll(),roll())
    }else{
      const x=between(-10,1290),s=between(16,44)
      far.push(x,between(x<230||x>840?300:352,x>420?424:408),s,440,roll(),roll(),roll(),roll())
    }
  }
  const lists=[far,near].map(list=>stage.buffer(new Float32Array(list),[4,4])),program=stage.program(vertex,fragment)
  // They come one after another at dusk and go before dawn.
  const out=hour=>during(hour,18.85,4.1,1.1)
  const own={swarm:[0,0,0,0]}
  const draw=(list,part)=>values=>{
    const amount=out(values.hour),count=Math.min(lists[list].count,Math.round(Math.min(most,settings.fireflies)*part))
    if(!count||amount<=0)return
    own.swarm[0]=amount*1.1;own.swarm[1]=count;own.swarm[2]=0
    if(list){
      // First the light that they give to what is near: it makes the painting itself brighter.
      gl.blendFunc(gl.DST_COLOR,gl.ONE)
      own.swarm[2]=1
      stage.use(program,values,own)
      stage.quads(lists[list],count)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      own.swarm[2]=0
    }
    stage.use(program,values,own)
    stage.quads(lists[list],count)
  }
  return [{order:27,draw:draw(0,1-share)},{order:70,draw:draw(1,share)}]
}
