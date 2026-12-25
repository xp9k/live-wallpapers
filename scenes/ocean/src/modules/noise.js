// Repeatable numbers and smooth noise for shapes that are made at the start.
export function random(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6d2b79f5>>>0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const hash=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
// -1..1
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10)
  const p=hash(i,j),q=hash(i+1,j),r=hash(i,j+1),s=hash(i+1,j+1)
  return 2*(p+(q-p)*u+(r-p)*v+(p-q-r+s)*u*v)-1
}
export function fbm(x,y,octaves=4){
  let sum=0,a=.5
  for(let k=0;k<octaves;k++){sum+=a*noise(x,y);[x,y]=[x*1.6+y*1.2+7.3,y*1.6-x*1.2+3.1];a*=.5}
  return sum
}
export const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
