// Bones of the animals: joints in centimetres, [forward, up, side to the viewer, radius].
const rad=Math.PI/180,tilt=13*rad,ct=Math.cos(tilt),st=Math.sin(tilt)
// The viewer looks down on them a little. heading in degrees: 0 looks to the left, 90 at the viewer, -90 away, 180 to the right.
// Gives x to the right, y down and the depth towards the viewer.
export function facing(heading){
  const c=Math.cos(heading*rad),s=Math.sin(heading*rad)
  return (f,u,side)=>{const z=f*s+side*c;return [side*s-f*c,z*st-u*ct,z*ct+u*st]}
}
// A head turns by itself: yaw as the heading, pitch lifts the nose, roll leans it.
// "view" is another way of seeing, for heads that belong to a climbing body.
export function turned(at,yaw,pitch,roll,scale,view=facing(yaw)){
  const cp=Math.cos(pitch*rad),sp=Math.sin(pitch*rad),cr=Math.cos(roll*rad),sr=Math.sin(roll*rad)
  return (f,u,s)=>{
    const u1=u*cr-s*sr,s1=u*sr+s*cr,p=view((f*cp-u1*sp)*scale,(f*sp+u1*cp)*scale,s1*scale)
    p[0]+=at[0];p[1]+=at[1];return p
  }
}
// Limbs of ink.js between joints seen through "view".
export function chain(view,...joints){
  const out=[]
  for(let i=0;i<joints.length-1||i===0;i++){
    const a=joints[i],b=joints[Math.min(i+1,joints.length-1)],p=view(a[0],a[1],a[2]),q=view(b[0],b[1],b[2])
    out.push(p[0],p[1],a[3],q[0],q[1],b[3])
  }
  return out
}
// Poses are objects of number lists with the same keys. "share" gives the part of the way for a key.
export function between(out,a,b,share){
  for(const key in a){
    const t=typeof share==='number'?share:share(key),x=a[key],y=b[key],z=out[key]??=new Array(x.length).fill(0)
    for(let i=0;i<x.length;i++)z[i]=x[i]+(y[i]-x[i])*t
  }
  return out
}
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
// Up and down again within a..d, full from b to c.
export const hold=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))
// The same number 0..1 for the same whole numbers.
export function chance(a,b=0,c=0){
  let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,1274126177)
  h=Math.imul(h^h>>>13,1103515245);h=Math.imul(h^h>>>16,374761393)
  return ((h^h>>>15)>>>0)/4294967296
}
// Something that happens now and then: in every span of "every" seconds once, at a moment by chance.
// Gives the seconds since it began, or -1; "often" is the share of the spans in which it happens.
export function sometimes(time,every,length,seed,often=1){
  const n=Math.floor(time/every),at=chance(n,seed,1)*(every-length),t=time-n*every-at
  return t>=0&&t<length&&chance(n,seed,2)<often?t:-1
}

// A body that climbs: forward and up as unit vectors on the picture, x to the right, y up, z to the viewer.
export function climbing([ax,ay,az],[bx,by,bz]){
  const cx=ay*bz-az*by,cy=az*bx-ax*bz,cz=ax*by-ay*bx
  return (f,u,s)=>[ax*f+bx*u+cx*s,-(ay*f+by*u+cy*s),az*f+bz*u+cz*s]
}
// What the drawing of a head needs: flat(f,u,s) a point on the picture, limb(...) pairs of joints for
// ink.js, depth(f,u,s) how far a direction points to the viewer (-1..1), round(az,el) a point on the
// ball of the head, kept on its rim when it is behind.
export function skull(centre,look,scale,radius,lift=0,view){
  const to=turned(centre,look[0],look[1],look[2],scale,view),flat=(f,u,s)=>{const p=to(f,u,s);return [p[0],p[1]]}
  return {to,flat,
    limb(...j){const out=[];for(let i=0;i<j.length;i+=2){const a=j[i],c=j[i+1],m=to(a[0],a[1],a[2]),n=to(c[0],c[1],c[2]);out.push(m[0],m[1],a[3]*scale,n[0],n[1],c[3]*scale)}return out},
    depth:(f,u,s)=>to(f,u,s)[2]/scale/Math.hypot(f,u,s),
    round(az,el){
      const a=az*rad,e=el*rad,m=to(Math.cos(e)*Math.cos(a)*radius,Math.sin(e)*radius+lift,Math.cos(e)*Math.sin(a)*radius)
      if(m[2]<0){const l=Math.hypot(m[0]-centre[0],m[1]-centre[1])||1,k=radius*scale*1.35/l;return [centre[0]+(m[0]-centre[0])*k,centre[1]+(m[1]-centre[1])*k]}
      return [m[0],m[1]]
    }}
}
