// The part of the reef that a screen shows and the drift of the eye in the 2.5D version.
// width, height: of the view one metre away. shift: how far it looks upwards.
export function lens(){
  const aspect=innerWidth/innerHeight
  const height=Math.max(.76,Math.min(.975,1.61/aspect))
  return {width:Math.min(1.468,height*aspect),height,shift:(.97-height)*.83/height}
}
const moods={none:0,slight:1,strong:3.2}
export function drift(settings){
  const target={x:0,y:0},cursor={x:0,y:0},eye={x:0,y:0}
  const follow=e=>{target.x=e.clientX/innerWidth-.5;target.y=.5-e.clientY/innerHeight}
  const rest=()=>{target.x=target.y=0}
  addEventListener('pointermove',follow)
  document.addEventListener('pointerleave',rest)
  return {
    eye,
    update(t,dt){
      if(!settings.parallax)rest()
      const near=1-Math.exp(-dt*2),k=moods[settings.sway]??1
      cursor.x+=(target.x-cursor.x)*near
      cursor.y+=(target.y-cursor.y)*near
      eye.x=.051*cursor.x+k*.009*Math.sin(.28*t)
      eye.y=.031*cursor.y+k*.006*Math.sin(.39*t)
    },
    dispose(){
      removeEventListener('pointermove',follow)
      document.removeEventListener('pointerleave',rest)
    }
  }
}
// The camera turns back a little when it moves aside.
export const turn=.048
