import * as T from '../../../../build/libs/three/three.module.min.js'
import baked from '../assets/light/transfer.bin'

const half=T.DataUtils.toHalfFloat
function volume(data,x,y,z){
  const texture=new T.Data3DTexture(data,x,y,z)
  Object.assign(texture,{format:T.RGBAFormat,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,unpackAlignment:1})
  return texture
}
// Without baked data: an even glow by the size of the hole.
function plain(){
  const data=new Uint16Array(2*2*6*4),texture=volume(data,2,2,6)
  let glow=[0,0,0]
  return {texture,min:[-6,-.3,-12.5],span:[12,6.5,15.5],count:[2,2,2],
    solve(hour,force,sky,fill){
      glow=[.95,.78,.6].map((c,i)=>c*(.035*force[i]+.10*sky[i])+.25*fill[i])
      return glow[1]*.06
    },
    spread(exposure){
      for(let c=0;c<3;c++)for(let i=0;i<8;i++)data.set([glow[c],0,glow[c]*.25,0].map(v=>half(v*exposure)),(c*8+i)*4)
      texture.needsUpdate=true
    },
    step(){}}
}
// How light goes from the beam and the sky to every place, from build/bake/bake.cjs.
//   solve    light that every patch of the surfaces gives off, all bounces included
//   spread   starts to carry it to the probes, step does it in small pieces, a few per frame
export function transfer(){
  if(baked.length<64)return plain()
  const bytes=baked.slice().buffer,length=new DataView(bytes).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)))
  const kinds={Int8Array,Uint16Array,Float32Array},b={}
  for(const [name,[kind,offset,count]] of Object.entries(head.blocks))b[name]=new kinds[kind](bytes,4+length+offset,count)
  const {patches:P,rank:K,hours:H,count}=head,cells=count[0]*count[1]*count[2]
  const share=new Float32Array(P*P)
  for(let r=0;r<P;r++)for(let c=0;c<P;c++)share[r*P+c]=b.share[r*P+c]*b.shareScale[r]
  const direct=new Float32Array(P*3),given=new Float32Array(P*3),mix=new Float32Array(K*3),next=new Float32Array(K*3)
  const data=new Uint16Array(cells*12),texture=volume(data,count[0],count[1],count[2]*3)
  let begun=false,mouth=[0,0,0],at=cells
  function solve(hour,force,sky,fill){
    const h=Math.max(0,Math.min(H-1.001,(hour-6)/12*(H-1))),i=Math.floor(h),f=h-i
    mouth=fill
    for(let p=0;p<P;p++){
      const beam=(b.beam[p*H+i]*(1-f)+b.beam[p*H+i+1]*f)*b.beamScale[p]
      for(let c=0;c<3;c++)direct[p*3+c]=force[c]*beam+Math.PI*(sky[c]*b.sky[p]+fill[c]*b.mouth[p])
    }
    // The answer of the last time is a good start.
    for(let round=begun?4:24;round--;)for(let p=0;p<P;p++){
      let r=0,g=0,l=0
      for(let q=0,o=p*P;q<P;q++){const s=share[o+q];r+=s*given[q*3];g+=s*given[q*3+1];l+=s*given[q*3+2]}
      given[p*3]=b.albedo[p*3]*(direct[p*3]+r)
      given[p*3+1]=b.albedo[p*3+1]*(direct[p*3+1]+g)
      given[p*3+2]=b.albedo[p*3+2]*(direct[p*3+2]+l)
    }
    begun=true
    // The brightness the eye gets used to: a mean of logarithms over the picture.
    let sum=0,all=0
    for(let p=0;p<P;p++){sum+=b.look[p]*Math.log(given[p*3+1]/Math.PI+1e-7);all+=b.look[p]}
    return Math.exp(sum/all)
  }
  function spread(exposure,now){
    for(let k=0;k<K;k++)for(let c=0;c<3;c++){
      let s=b.V[k*(P+1)+P]*mouth[c]
      for(let p=0;p<P;p++)s+=b.V[k*(P+1)+p]*given[p*3+c]/Math.PI
      next[k*3+c]=s*exposure
    }
    if(now){mix.set(next);at=0;step(cells);return}
    // A walk through the grid that has begun is finished first.
    if(at>=cells){mix.set(next);at=0}
  }
  function step(some=900){
    if(at>=cells)return
    const end=Math.min(cells,at+some)
    for(let i=at;i<end;i++)for(let n=0;n<4;n++){
      const o=(i*4+n)*K
      let x=0,y=0,z=0
      for(let k=0;k<K;k++){const u=b.U[o+k];x+=u*mix[k*3];y+=u*mix[k*3+1];z+=u*mix[k*3+2]}
      if(!n){x=Math.max(0,x);y=Math.max(0,y);z=Math.max(0,z)}
      data[i*4+n]=half(x);data[(cells+i)*4+n]=half(y);data[(cells*2+i)*4+n]=half(z)
    }
    at=end
    if(at===cells)texture.needsUpdate=true
  }
  return {texture,min:head.min,span:head.span,count,solve,spread,step}
}
