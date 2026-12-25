// Values come from the wallpaper host (Lively, Wallpaper Engine, Plasma). The page has no controls.
import schema from '../settings.json'

export const qualities=Object.keys(schema.quality.options)
export const settings=Object.fromEntries(Object.entries(schema).map(([key,item])=>[key,item.default]))

// Share of the full resolution of the 3D version. Below 720 lines the picture would fall apart.
const parts={full:1,medium:.75,low:.5}
export const sharpness=({resolution},lines)=>Math.min(1,Math.max(parts[resolution],720/lines))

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
  for(const [key,value] of Object.entries(values)){
    const next=Object.keys(schema).includes(key)?accept(schema[key],value):undefined
    if(next!==undefined)settings[key]=next
  }
}
// Preview in a browser: ?time=17:20&quality=high&fps=60&parallax=0&mode=2.5d or, for the 3D version,
// ?resolution=medium&edges=plain&water=simple
export function fromQuery(query){
  const time=query.get('time')?.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if(time)assign({timeMode:'manual',hour:Number(time[1]),minute:Number(time[2])})
  for(const key of ['resolution','edges','water'])assign({[key]:query.get(key)})
  assign({mode:query.get('mode'),quality:query.get('quality'),fps:parseInt(query.get('fps')),parallax:query.get('parallax')!=='0'})
}
