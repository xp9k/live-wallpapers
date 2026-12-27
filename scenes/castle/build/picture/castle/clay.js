// Bodies modelled like clay: a function says how far a point is from the skin (negative inside),
// the net is laid where it is zero.
import {clamp,mix,noise,smooth} from './kit.js'

// Every shape knows a round space that holds it, [middle, radius]: body() passes by what is far away.
const within=(f,x,y,z,r)=>{f.space=[x,y,z,r];return f}
export const ball=(x,y,z,rx,ry,rz)=>{ry??=rx;rz??=rx;const s=Math.min(rx,ry,rz);return within((a,b,c)=>{const u=(a-x)/rx,v=(b-y)/ry,w=(c-z)/rz,k=Math.sqrt(u*u+v*v+w*w),q=Math.sqrt(u*u/rx/rx+v*v/ry/ry+w*w/rz/rz);return q>1e-9?k*(k-1)/q:-s},x,y,z,Math.max(rx,ry,rz))}
// A limb between two points, thick p at the first, q at the second.
export const limb=(a,b,p,q)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=dx*dx+dy*dy+dz*dz
  return within((x,y,z)=>{const u=x-a[0],v=y-a[1],w=z-a[2],s=(u*dx+v*dy+w*dz)/l,t=s<0?0:s>1?1:s,e=u-dx*t,f=v-dy*t,g=w-dz*t;return Math.sqrt(e*e+f*f+g*g)-p-(q-p)*t},(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.sqrt(l)/2+Math.max(p,q))
}
export const melt=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
export const carve=(a,b,k)=>-melt(-a,b,k)
// parts: [[shape,softness],...] joined one after the other.
export const body=parts=>{
  const n=parts.length,make=parts.map(p=>p[0]),soft=Float64Array.from(parts,p=>p[1]),cut=parts.map(p=>!!p[2]),space=new Float64Array(n*4)
  make.forEach((f,i)=>space.set(f.space??[0,0,0,1e6],i*4))
  return (x,y,z)=>{
    let d=make[0](x,y,z)
    for(let i=1,o=4;i<n;i++,o+=4){
      // Farther than this a shape changes nothing.
      const u=x-space[o],v=y-space[o+1],w=z-space[o+2],k=soft[i],far=space[o+3]+k+(cut[i]?-d:d)
      if(far<=0||u*u+v*v+w*w>far*far*1.1)continue
      const e=make[i](x,y,z);d=cut[i]?carve(d,e,k):melt(d,e,k)
    }
    return d
  }
}

// Lays the net: lo, hi: corners of the space, cell: size of a mesh. hollow: the tint tells how hollow the
// place is, 1 deep in a fold, 0 even, -1 on a sharp edge.
export function clay(kit,at,lo,hi,cell,{hollow=false}={}){
  const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/cell/8)*8+1),[nx,ny,nz]=n,D=new Float32Array(nx*ny*nz),real=new Uint8Array(nx*ny*nz),id=(i,j,k)=>(k*ny+j)*nx+i
  const X=i=>lo[0]+i*cell,Y=j=>lo[1]+j*cell,Z=k=>lo[2]+k*cell,reach=cell*1.75*1.6
  // Blocks far from the skin are not looked at, the others are cut in eight and asked again.
  const look=(a,b,c,size)=>{
    const h=size/2,d=at(X(a+h),Y(b+h),Z(c+h)),far=Math.abs(d)>reach*h
    if(!far&&size>4){for(let q=0;q<8;q++)look(a+(q&1)*h,b+(q>>1&1)*h,c+(q>>2)*h,h);return}
    for(let k=c;k<=c+size;k++)for(let j=b;j<=b+size;j++)for(let i=a,o=id(a,j,k);i<=a+size;i++,o++)
      if(!real[o]){if(far)D[o]=d<0?-1:1;else{D[o]=at(X(i),Y(j),Z(k));real[o]=1}}
  }
  for(let c=0;c<nz-1;c+=8)for(let b=0;b<ny-1;b+=8)for(let a=0;a<nx-1;a+=8)look(a,b,c,8)
  const cells=new Int32Array(nx*ny*nz).fill(-1),P=[],N=[],I=[],tints=hollow?[]:undefined
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const o=id(i,j,k),v=[D[o],D[o+1],D[o+nx],D[o+nx+1],D[o+nx*ny],D[o+nx*ny+1],D[o+nx*ny+nx],D[o+nx*ny+nx+1]]
    let sign=0;for(let q=0;q<8;q++)if(v[q]<0)sign|=1<<q
    if(!sign||sign===255)continue
    let x=0,y=0,z=0,count=0
    for(let q=0;q<8;q++)for(const bit of [1,2,4]){const r=q|bit;if(r===q||(v[q]<0)===(v[r]<0))continue;const t=v[q]/(v[q]-v[r]);x+=(q&1)+(bit===1?t:0);y+=(q>>1&1)+(bit===2?t:0);z+=(q>>2)+(bit===4?t:0);count++}
    x=X(i+x/count);y=Y(j+y/count);z=Z(k+z/count)
    const e=cell*.6,gx=at(x+e,y,z)-at(x-e,y,z),gy=at(x,y+e,z)-at(x,y-e,z),gz=at(x,y,z+e)-at(x,y,z-e),l=Math.hypot(gx,gy,gz)||1
    cells[o]=P.length/3;P.push(x,y,z);N.push(gx/l,gy/l,gz/l)
    if(hollow){
      // Going out from an even skin the distance grows as fast as we go: slower in a fold, on an edge it does so inwards.
      const g=l/(2*e),step=(h)=>at(x+gx/l*h,y+gy/l*h,z+gz/l*h)/g/h
      tints.push(clamp(1.5*(1-step(.009))+1.1*(1-step(.026))-1.5*(1-step(-.009)),-1,1))
    }
  }
  const quad=(a,b,c,d,out)=>{if(a<0||b<0||c<0||d<0)return;out?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const o=id(i,j,k),d=D[o]<0
    if(d!==D[o+1]<0)quad(cells[id(i,j-1,k-1)],cells[id(i,j,k-1)],cells[o],cells[id(i,j-1,k)],d)
    if(d!==D[o+nx]<0)quad(cells[id(i-1,j,k-1)],cells[id(i-1,j,k)],cells[o],cells[id(i,j,k-1)],d)
    if(d!==D[o+nx*ny]<0)quad(cells[id(i-1,j-1,k)],cells[id(i,j-1,k)],cells[o],cells[id(i-1,j,k)],d)
  }
  kit.mesh(P,N,I,tints)
}
// Snow that lies on such a body: the same body lifted by the thickness, a little thinner, so that it shows only on top.
export const snowOn=(at,thick,hide=.006)=>(x,y,z)=>at(x,y-thick(x,z),z)+hide
