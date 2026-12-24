// Values come from the wallpaper host (Lively, Plasma) or from the address in a browser.
// build/build.cjs makes the menus of the hosts from the defaults and ranges.
export const defaults=Object.freeze({wind:1,light:1,dust:1.4,quality:'ultra',fps:60,timeMode:'auto',hour:13,fireflies:24,mode:'3d'})
export const ranges=Object.freeze({wind:[0,2],light:[.5,1.5],dust:[0,2],fps:[15,120],hour:[0,24],fireflies:[0,64]})
export const choices=Object.freeze({quality:['eco','high','ultra'],timeMode:['auto','manual'],mode:['3d','2.5d']})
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
// ?hour=21.5&quality=eco&fps=30&wind=.5&light=1&dust=1&fireflies=40&mode=2.5d
export function fromQuery(query){
  assign(Object.fromEntries(query))
  if(query.has('hour'))settings.timeMode='manual'
}
export function hourOfDay(){
  if(settings.timeMode==='manual')return settings.hour
  const now=new Date()
  return now.getHours()+now.getMinutes()/60+now.getSeconds()/3600
}
