import * as T from '../../../../build/libs/three/three.module.min.js'
import {random} from './noise.js'

// Fine structure of soft skin, repeats without a seam. Red: polyps and pores as small domes, green: white
// needles that lie in the flesh, blue: soft blotches, alpha: fine roughness.
export function grains(size=256){
  const rand=random(77),data=new Uint8Array(size*size*4),cells=22,px=Array.from({length:cells*cells},()=>[.5+.7*(rand()-.5),.5+.7*(rand()-.5),.6+.4*rand()])
  const lattice=n=>{
    const v=Float32Array.from({length:n*n},rand)
    return (x,y)=>{
      const a=x*n,b=y*n,i=Math.floor(a),j=Math.floor(b),f=(a-i)**2*(3-2*(a-i)),g=(b-j)**2*(3-2*(b-j)),at=(p,q)=>v[(q%n)*n+p%n]
      return (at(i,j)*(1-f)+at(i+1,j)*f)*(1-g)+(at(i,j+1)*(1-f)+at(i+1,j+1)*f)*g
    }
  }
  const [a,b,c,d,e]=[4,9,21,64,128].map(lattice)
  const needles=new Float32Array(size*size)
  for(let k=0;k<520;k++){
    let x=rand()*size,y=rand()*size
    const w=(rand()-.5)*1.5+1.57,long=7+rand()*13,bright=.5+.5*rand()
    for(let i=0;i<long;i+=.5){
      const u=((Math.round(x+Math.cos(w)*i)%size)+size)%size,v=((Math.round(y+Math.sin(w)*i)%size)+size)%size
      needles[v*size+u]=Math.max(needles[v*size+u],bright)
    }
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size,u=x*cells,v=y*cells,p=Math.floor(u),q=Math.floor(v),k=(j*size+i)*4
    let near=9
    for(let t=-1;t<=1;t++)for(let s=-1;s<=1;s++){
      const [ox,oy,r]=px[((q+t+cells)%cells)*cells+(p+s+cells)%cells],l=Math.hypot(p+s+ox-u,q+t+oy-v)/r
      if(l<near)near=l
    }
    data[k]=255*Math.max(0,1-near*near*1.5)
    data[k+1]=255*needles[j*size+i]
    data[k+2]=255*(.5*a(x,y)+.3*b(x,y)+.2*c(x,y))
    data[k+3]=255*(.5*d(x,y)+.5*e(x,y))
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=2
  map.needsUpdate=true
  return map
}
