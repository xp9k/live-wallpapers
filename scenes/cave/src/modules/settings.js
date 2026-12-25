// Values come from the wallpaper host (Lively, Plasma) or from the address in a browser.
export const defaults=Object.freeze({light:1,dust:1,quality:'ultra',fps:30,timeMode:'auto',hour:13,fireflies:130,mode:'3d',load:'free',resolution:'full',edges:'smooth',haze:'full',shadows:'full',refresh:'full'})
export const ranges=Object.freeze({light:[.5,1.5],dust:[0,2],fps:[15,120],hour:[0,24],fireflies:[0,160]})
export const choices=Object.freeze({quality:['eco','high','ultra'],load:['free','medium','low','least'],resolution:['full','medium','low'],edges:['smooth','plain'],haze:['full','simple'],shadows:['full','simple'],refresh:['full','simple'],timeMode:['auto','manual'],mode:['3d','2.5d']})
// From here to "sharpness" only the 3D version is meant.
// Share of the time between two pictures that the video card may work. 'free' has no limit: there
// the resolution drops only when pictures are missing.
export const shares=Object.freeze({medium:.5,low:.3,least:.15})
// Simple parts of the picture, one by one. The least load has them all: the resolution alone cannot
// go that low.
export const simple=(settings,part)=>settings[part]==='simple'||settings.load==='least'
// Share of the full resolution. Below 720 lines the picture would fall apart.
const parts={full:1,medium:.75,low:.5}
export const sharpness=({resolution},lines)=>Math.min(1,Math.max(parts[resolution],720/lines))
export const settings={...defaults}

export function assign(values){
  for(const [key,[low,high]] of Object.entries(ranges)){
    const value=values[key]
    if(value===null||value===undefined||value===''||!Number.isFinite(Number(value)))continue
    settings[key]=Math.max(low,Math.min(high,Number(value)))
  }
  settings.fireflies=Math.round(settings.fireflies)
  for(const [key,names] of Object.entries(choices))if(names.includes(values[key]))settings[key]=values[key]
}
// ?hour=21.5&quality=eco&fps=30&light=1&dust=1&fireflies=40&load=low&resolution=medium&edges=plain&haze=simple&shadows=simple&refresh=simple or &mode=2.5d
export function fromQuery(query){
  assign(Object.fromEntries(query))
  if(query.has('hour'))settings.timeMode='manual'
}
export function hourOfDay(){
  if(settings.timeMode==='manual')return settings.hour
  const now=new Date()
  return now.getHours()+now.getMinutes()/60+(now.getSeconds()+now.getMilliseconds()/1000)/3600
}
