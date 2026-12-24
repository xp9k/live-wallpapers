// The way and the light of the fireflies, shared by the three-dimensional cave and the 2.5D picture.
// Everything follows from the time alone, so any moment can be shown at once.
const {sin,exp,min,max,PI}=Math
// The flies drift through the air: 1 would be the pace of a hunting firefly.
const pace=.42
export const smooth=(x,a,b)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)}

// Puts the place into out {x,y,z} and tells how far the fly has settled down, 0..1.
export function fly({home,free,turns,pause,perch,rest},time,out){
  const t=time*pace
  // Hovering: the way is flown quickly and slowly in turn, but never by a jerk.
  const s=t+.85/pause[0]*sin(pause[0]*t+pause[1])
  const a=turns.map(([size,speed,at])=>size*sin(speed*s+at))
  out.x=(a[0]+a[1]+a[2])*free+home.x
  out.y=(a[3]+a[4]+a[5])*free+.012*min(1,free*4)*sin(t*3.1+pause[1])+home.y
  out.z=(a[6]+a[7]+a[8])*free+home.z
  let down=0
  if(perch){
    const p=(t+rest[1])%rest[0]
    down=smooth(p,rest[0]*.5,rest[0]*.5+8)*(1-smooth(p,rest[0]-6,rest[0]))
    for(const axis of ['x','y','z'])out[axis]+=(perch[axis]-out[axis])*down
    out.y+=.05*sin(PI*down)
  }
  return down
}
export function shine({flash,beat,start,power},t,down){
  const p=(t+start)%beat
  if(flash&&down<.5){
    // Quick rise, slower fall, now and then a second weaker flash.
    const one=smooth(p,0,.14)*exp(-max(0,p-.16)*3.6)
    const two=smooth(p,1.1,1.25)*exp(-max(0,p-1.27)*4)*(sin(Math.floor((t+start)/beat)*2.4)>.3?.55:0)
    return power*(1.5*(one+two)+.02)
  }
  const wave=.5+.5*sin(p/beat*2*PI),slow=.75+.25*sin((t+start)*.37)
  return power*(.24+.76*smooth(wave,.02,.55))*slow*(1-.35*down)
}
