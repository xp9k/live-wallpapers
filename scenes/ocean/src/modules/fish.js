import {view} from './layout.js'
import {bodies} from './fish-bodies.js'
import {swimming,crowd} from './fish-swim.js'

// Length of a fish in pixels from which on it is drawn with all details, and with some.
const grades={low:[190,46],medium:[150,36],high:[125,30],ultra:[100,24]}

// The fish of the reef. Their life is in fish-swim.js, their bodies in fish-bodies.js.
export async function fish(world){
  const {settings,frame,camera,shadow}=world,body=await bodies(world),swim=swimming(world),order=[]
  // hour: of the last picture, null: they have to be placed anew.
  let amount,drawn,hour=null,fine=grades.high,tall=1080
  // The menu may ask for another amount at any time, also while the picture stands still.
  function recount(){
    if(amount===settings.fish)return false
    amount=settings.fish
    body.reserve(crowd(amount))
    hour=null
    return true
  }
  return {object:body.object,
    // The bodies are taken away for a moment: the light around the reef is worked out without them.
    refine({name}){fine=grades[name];body.hide()},
    resize(w,h){tall=h/(view.height*frame.height)},
    step(t,dt){if(!recount()&&hour!==null)swim.step(dt)},
    seek(){hour=null},
    draw(){
      recount()
      const other=drawn!==amount
      // At another time of the day they are elsewhere. Only here the hour of the picture is known.
      if(hour===null||Math.abs((world.hour-hour+36)%24-12)>.3)swim.seek(world.time,amount)
      hour=world.hour
      const {x,y,z,size,kind,count}=swim,eye=camera.position
      // Far ones first: near fins let them through.
      order.length=count
      for(let i=0;i<count;i++)order[i]=i
      order.sort((a,b)=>z[a]-z[b])
      body.begin()
      for(const i of order){
        const s=eye.z-z[i]
        // Out of the picture, with some room for its shadow.
        if(s<.15||Math.abs(x[i]-eye.x)>view.width*.5*s+.7)continue
        const pixels=size[i]/Math.hypot(x[i]-eye.x,y[i]-eye.y,s)*tall,to=body.next(kind[i],pixels>fine[0]?0:pixels>fine[1]?1:2)
        swim.read(i,to.data,to.at)
      }
      body.end()
      // Shadows are not drawn for every picture: those of the fish before must not stay behind.
      if(other){drawn=amount;shadow.draw(true)}
    },
    dispose:body.dispose}
}
