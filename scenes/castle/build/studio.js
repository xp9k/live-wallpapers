// Entry for pictures and measurements only: the same scene, moved by a script.
import {build} from '../src/modules/picture.js'
import {defaults,assign} from '../src/modules/settings.js'
window.studio={async open(values,only){
  const canvas=document.getElementById('scene'),settings={...defaults,timeMode:'manual'}
  assign(settings,values)
  const works=build(canvas,settings,{moment:Number(values.time??20),progress:()=>{},only})
  let piece
  while(!(piece=await works.next()).done);
  if(!piece.value)throw new Error('WebGL 2 is missing')
  studio.scene=piece.value
  studio.settings=settings
  studio.scene.resize(innerWidth,innerHeight)
},
// lead: seconds that are played before the moment, for animals and other things with a memory.
paint(hour,time,lead=0){
  const {scene,settings}=studio
  settings.hour=hour
  scene.seek(time-lead)
  for(let t=0;t<lead-1e-6;t+=1/30)scene.step(1/30)
  scene.draw(hour)
},
// Median time of a frame in ms, waiting for the video card.
cost(n=30){
  const {scene,settings}=studio,{gl}=scene,p=new Uint8Array(4),t=[]
  for(let i=0;i<n;i++){const a=performance.now();scene.step(1/30);scene.draw(settings.hour);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);t.push(performance.now()-a)}
  return t.sort((a,b)=>a-b)[n>>1]
}}
