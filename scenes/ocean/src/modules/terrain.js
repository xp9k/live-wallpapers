import * as T from '../../../../build/libs/three/three.module.min.js'
import packed from '../assets/models/ground.bin'
import {area} from './layout.js'
import {mix} from './noise.js'
import {net,wide,place,weave,triangles} from './ground-net.js'

// The bottom: a sandy channel that winds away between two banks of old reef rock, made by
// build/models/ground.cjs. Everything that stands on it asks here, nobody keeps heights of his own.
const {columns,rows,levels}=net,C=columns+1,R=rows+1
// The other way round, from a distance to its row: a table over the logarithm.
const steps=2048,span=net.near+net.far,back=new Float32Array(steps+2)
for(let k=0,t=0;k<=steps+1;k++){
  const l=Math.min(k,steps)/steps*span
  for(let i=0;i<4;i++)t-=(net.near*t+net.far*t**5-l)/(net.near+5*net.far*t**4)
  back[k]=t*rows
}
function row(s){
  const l=Math.max(0,Math.min(steps,Math.log(Math.max(s,net.first)/net.first)/span*steps)),k=Math.floor(l)
  return back[k]+(back[k+1]-back[k])*(l-k)
}
const column=(x,s)=>Math.max(0,Math.min(columns,(x/wide(Math.max(s,net.first))+1)*columns/2))

let made
// position: xyz of every point that the camera can see, shade: light in the crevices 0..1, stone: 0 on the sand, 1 on
// the rock, index: its triangles, cast: position and index of a coarser net over everything, for shadows,
// top and hard: height and rock as seen from above, over the even net: under a ledge the ledge counts.
function build(){
  const starts=new Uint32Array(C*R+1),runs=new Uint8Array(C*R*6)
  let at=0,n=0
  for(let k=0;k<C*R;k++){
    const old=k%C?starts[k-1]:k?starts[k-C]:0,v=packed[at++]
    if(v===255)for(let m=packed[at++];m>0;m--)runs[n++]=packed[at++]
    else runs[n++]=runs[old]+v-120
    starts[k+1]=n
  }
  const {cells,quads}=weave(starts,runs),all=cells.length,own=new Int32Array(all).fill(-1),every=new Float32Array(all*3),rough=new Float32Array(all)
  let count=0
  for(let v=0,on=1;v<all;on^=1){
    let length=0,part
    do length+=part=packed[at++];while(part===255)
    if(on)for(let k=0;k<length;k++)own[v+k]=count++
    v+=length
  }
  const position=new Float32Array(count*3),shade=new Float32Array(count),stone=new Float32Array(count),joined=new Int32Array(columns*rows*levels/8).fill(-1)
  for(let v=0;v<all;v++){
    const w=cells[v]%levels,k=(cells[v]-w)/levels,i=k%columns,j=(k-i)/columns,m=own[v],c=((j>>1)*columns/2+(i>>1))*levels/2+(w>>1)
    if(m<0){
      // Out of sight: the middle of its cell will do.
      place(i+.5,j+.5,w+.5,every,v*3);rough[v]=1
      if(joined[c]<0)joined[c]=v
      continue
    }
    place(i+(packed[at+m]+.5)/256,j+(packed[at+count+m]+.5)/256,w+(packed[at+count*2+m]+.5)/256,every,v*3)
    for(let a=0;a<3;a++)position[m*3+a]=every[v*3+a]
    const look=packed[at+count*3+m]
    shade[m]=(look>>3)/31;rough[v]=stone[m]=(look&7)/7
    joined[c]=v
  }
  const index=triangles(quads,every),wide2=weave(starts,runs,2),cast=new Float32Array(wide2.cells.length*3)
  for(let v=0;v<wide2.cells.length;v++){const o=joined[wide2.cells[v]]*3;cast[v*3]=every[o];cast[v*3+1]=every[o+1];cast[v*3+2]=every[o+2]}
  const top=new Float32Array(C*R).fill(-9),hard=new Float32Array(C*R),u=new Float32Array(all),v=new Float32Array(all)
  for(let k=0;k<all;k++){const s=-every[k*3+2];v[k]=row(s);u[k]=(every[k*3]/wide(s)+1)*columns/2}
  for(let t=0;t<index.length;t+=3){
    const a=index[t],b=index[t+1],c=index[t+2]
    const low=Math.max(0,Math.ceil(Math.min(u[a],u[b],u[c])-1e-4)),high=Math.min(columns,Math.floor(Math.max(u[a],u[b],u[c])+1e-4))
    const near=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c])-1e-4)),far=Math.min(rows,Math.floor(Math.max(v[a],v[b],v[c])+1e-4))
    if(low>high||near>far)continue
    const x1=u[b]-u[a],y1=v[b]-v[a],x2=u[c]-u[a],y2=v[c]-v[a],d=x1*y2-x2*y1
    if(Math.abs(d)<1e-7)continue
    for(let j=near;j<=far;j++)for(let i=low;i<=high;i++){
      const p=((i-u[a])*y2-(j-v[a])*x2)/d,r=((j-v[a])*x1-(i-u[a])*y1)/d
      if(p<-.002||r<-.002||p+r>1.002)continue
      const y=every[a*3+1]*(1-p-r)+every[b*3+1]*p+every[c*3+1]*r,k=j*C+i
      if(y>top[k]){top[k]=y;hard[k]=rough[a]*(1-p-r)+rough[b]*p+rough[c]*r}
    }
  }
  // The rim of the net has no triangles of its own.
  for(let j=0;j<R;j++)for(let i=0;i<C;i++)if(top[j*C+i]<-8){
    const k=Math.max(1,Math.min(rows-1,j))*C+Math.max(1,Math.min(columns-1,i))
    if(top[k]>-8){top[j*C+i]=top[k];hard[j*C+i]=hard[k]}else top[j*C+i]=j?top[(j-1)*C+i]:0
  }
  // Flat sand throws no shadow, and the map of shadows ends 18 m away.
  const wideIndex=triangles(wide2.quads,cast),throws=k=>rough[joined[wide2.cells[k]]]>0&&cast[k*3+2]>-18.5&&Math.abs(cast[k*3])<9.5
  let last=0
  for(let t=0;t<wideIndex.length;t+=3)if(throws(wideIndex[t])||throws(wideIndex[t+1])||throws(wideIndex[t+2]))for(let a=0;a<3;a++)wideIndex[last++]=wideIndex[t+a]
  const casting=wideIndex.slice(0,last)
  // Only what can be seen, tile by tile: neighbours follow each other, so that the card reuses their points.
  const tiles=Math.ceil(columns/14),sizes=new Uint32Array(tiles*Math.ceil(rows/14)+1),home=new Int32Array(index.length/3).fill(-1)
  for(let t=0;t<home.length;t++){
    if(own[index[t*3]]<0||own[index[t*3+1]]<0||own[index[t*3+2]]<0)continue
    const k=Math.floor(cells[quads[(t>>1)*4+2]]/levels),i=k%columns,tile=Math.floor((k-i)/columns/14)*tiles+Math.floor(i/14)
    home[t]=tile;sizes[tile+1]+=3
  }
  for(let k=1;k<sizes.length;k++)sizes[k]+=sizes[k-1]
  const seen=new Uint32Array(sizes[sizes.length-1])
  for(let t=0;t<home.length;t++)if(home[t]>=0)for(let a=0;a<3;a++)seen[sizes[home[t]]++]=own[index[t*3+a]]
  return {position,shade,stone,index:seen,cast:{position:cast,index:casting},top,hard}
}
const relief=()=>made=made||build()
// The surface itself is large: it is handed over once.
export function surface(){
  const whole=made?.position?made:build()
  made={top:whole.top,hard:whole.hard}
  return whole
}
function read(map,x,z){
  const s=-z,a=column(x,s),b=row(s),i=Math.min(columns-1,Math.floor(a)),j=Math.min(rows-1,Math.floor(b)),u=a-i,v=b-j,k=j*C+i
  return (map[k]*(1-u)+map[k+1]*u)*(1-v)+(map[k+C]*(1-u)+map[k+C+1]*u)*v
}
// Height of the highest ground at a place.
export const height=(x,z)=>read(relief().top,x,z)
// 0 on the sand, 1 on the rock.
export const rock=(x,z)=>read(relief().hard,x,z)
export function normal(x,z,step=.06,out=[0,1,0]){
  const a=height(x-step,z)-height(x+step,z),b=height(x,z-step)-height(x,z+step),l=Math.hypot(a,2*step,b)
  out[0]=a/l;out[1]=2*step/l;out[2]=b/l
  return out
}
// The heights and the share of rock as a picture for shaders, made at the start.
export function terrain(size=[384,460]){
  const [w,h]=size,half=new Uint16Array(w*h*2)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=mix(area.left,area.right,(i+.5)/w),z=-mix(area.near,area.far,(j+.5)/h),k=(j*w+i)*2
    half[k]=T.DataUtils.toHalfFloat(height(x,z));half[k+1]=T.DataUtils.toHalfFloat(rock(x,z))
  }
  const map=new T.DataTexture(half,w,h,T.RGFormat,T.HalfFloatType)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  bedField.uniforms.bedMap.value=map
  return map
}
export const bedField={uniforms:{bedMap:{value:null}},glsl:`
uniform sampler2D bedMap;
// xz of the world to the maps of the reef, 0..1.
vec2 reefMap(vec2 q){return vec2(q.x-(${area.left.toFixed(1)}),-q.y-(${area.near.toFixed(1)}))/vec2(${(area.right-area.left).toFixed(1)},${(area.far-area.near).toFixed(1)});}
// Height of the bottom and the share of rock.
vec2 bed(vec2 q){return textureLod(bedMap,reefMap(q),0.).rg;}
`}
