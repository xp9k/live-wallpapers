// Values come from the wallpaper host (Lively, Wallpaper Engine, Plasma). The page has no controls.
import schema from '../settings.json'

export const qualities=Object.keys(schema.quality.options)
export const settings=Object.fromEntries(Object.entries(schema).map(([key,item])=>[key,item.default]))

// From here to "saved" only the 3D version is meant.
// Share of the time between two pictures that the video card may work. 'free' has no limit: there
// the resolution drops only when pictures are missing.
export const shares={medium:.5,low:.3,least:.15}
// The same for quality 'auto', which chooses the level itself: the video card rests most of the time.
export const idle={free:.4,medium:.3,low:.2,least:.12}
// Share of the full resolution. Below 720 lines the picture would fall apart.
const parts={full:1,medium:.75,low:.5}
export const sharpness=({resolution},lines)=>Math.min(1,Math.max(parts[resolution],720/lines))
// What a picture costs, roughly, against one without the lighter settings.
export const saved=({resolution,edges,water,haze,shadows,corals})=>parts[resolution]**1.2*(edges==='plain'?.7:1)
  *(water==='simple'?.9:1)*(haze==='simple'?.88:1)*(shadows==='simple'?.93:1)*(corals==='simple'?.85:1)

// Returns undefined for anything the setting cannot take.
function accept(item,value){
  if(item.options){
    const names=Object.keys(item.options)
    // Lively and Wallpaper Engine send the index of a list item.
    return names.includes(value)?value:typeof value==='number'?names[value]:undefined
  }
  if(typeof item.default==='boolean')return typeof value==='boolean'?value:undefined
  if(typeof value!=='number'||!Number.isFinite(value))return undefined
  return Math.max(item.min,Math.min(item.max,Math.round(value)))
}
export function assign(values){
  for(const [key,value] of Object.entries(values??{})){
    const next=Object.keys(schema).includes(key)?accept(schema[key],value):undefined
    if(next!==undefined)settings[key]=next
  }
}
// The page in a browser: every setting by its name, for example ?mode=2.5d&quality=high&clouds=many&fps=60.
// time=17:20 or hour=17.33 is a time of the day by hand, or the beginning of timeMode=cycle.
export function fromQuery(query){
  const values={}
  for(const [key,text] of query){
    const item=Object.keys(schema).includes(key)?schema[key]:undefined
    if(!item||text==='')continue
    values[key]=item.options?text:typeof item.default==='boolean'?{0:false,1:true,false:false,true:true}[text]:Number(text)
  }
  const time=query.get('time')?.match(/^([01]?\d|2[0-3]):([0-5]\d)$/),hour=Number(query.get('hour')||NaN)
  if(time)Object.assign(values,{hour:Number(time[1]),minute:Number(time[2])})
  else if(hour>=0&&hour<=24){
    // The minutes are in the fraction, unless they are given apart.
    const minutes=Math.round(hour*60)%1440
    values.hour=Math.floor(minutes/60)
    if(!query.has('minute'))values.minute=minutes%60
  }
  if((time||query.has('hour'))&&!query.has('timeMode'))values.timeMode='manual'
  assign(values)
}
// Fixed tropical equinox: the sun rises at 6:00 by the computer clock. No location access.
// time: seconds of the scene, for a day in two minutes.
export function hourOfDay({timeMode,hour,minute},time){
  if(timeMode==='manual')return hour+minute/60
  if(timeMode==='cycle')return (hour+minute/60+time/5)%24
  const now=new Date()
  return now.getHours()+now.getMinutes()/60+(now.getSeconds()+now.getMilliseconds()/1000)/3600
}
