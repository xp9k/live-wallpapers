// Random numbers from whole numbers: the same in every run and at every return to a moment.
export function chance(a,b=0,c=0){
  let h=Math.imul(a|0,374761393)^Math.imul((b|0)+7919,668265263)^Math.imul((c|0)+104729,1274126177)
  h=Math.imul(h^h>>>13,1274126177)
  h=Math.imul(h^h>>>15,2246822519)
  return ((h^h>>>16)>>>0)/4294967296
}
export const between=(a,b,x)=>a+(b-a)*x
export const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// 1 while the hour is inside, softly down to 0 within "soft" hours at the ends; goes over midnight.
export function during(hour,from,to,soft=.25){
  const middle=from+(to>from?to-from:to+24-from)/2,half=(to>from?to-from:to+24-from)/2
  const away=Math.abs(((hour-middle)%24+36)%24-12)
  return 1-ease(half-soft,half,away)
}
export const often=(settings,few,some,many)=>({none:0,few,some,many})[settings.animals]??some
