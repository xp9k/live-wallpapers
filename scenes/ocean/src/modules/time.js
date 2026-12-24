// Fixed tropical equinox. Local solar noon is 12:00. No location access.
export function timeOfDay(settings){
  if(settings.timeMode==='manual')return settings.hour+settings.minute/60
  const now=new Date()
  return now.getHours()+now.getMinutes()/60+(now.getSeconds()+now.getMilliseconds()/1000)/3600
}
