// Turns the grown skeletons of build/models/corals.cjs into meshes. Plain arrays only: the script that bakes the
// light in the crevices uses the same code.
//   point: position, parent (its number; a point of its own number is a root, any other than the one before starts a
//   branch), radius in metres, open: share of open water around, side: how it changes with the direction.
// Vertices: position, normal, axis (along the branch), grow (open, nearness of the tip, height in the colony, a number
// of the branch), place (across and along in tiles of the relief).
const tile=.024
export function sink(){
  const position=[],normal=[],axis=[],grow=[],place=[],index=[]
  return {position,normal,axis,grow,place,index,get count(){return position.length/3},
    done:()=>({position:new Float32Array(position),normal:bytes(normal),axis:bytes(axis),grow:shares(grow),place:new Float32Array(place),
      index:position.length/3>65535?new Uint32Array(index):new Uint16Array(index)})}
}
const bytes=list=>{const out=new Int8Array(list.length/3*4);for(let i=0;i<list.length;i++)out[Math.floor(i/3)*4+i%3]=Math.round(Math.max(-1,Math.min(1,list[i]))*127);return out}
const shares=list=>Uint8Array.from(list,v=>Math.round(Math.max(0,Math.min(1,v))*255))
const fract=x=>x-Math.floor(x)

// How many triangles tubes() and lawn() would make.
export function weigh({position:P,parent},{sides=8,stride=1,least=0}){
  let sum=0
  for(let first=0,to=1;first<parent.length;first=to,to++){
    let length=0
    const root=parent[first]===first
    for(let i=first;;i++){
      const j=parent[i]
      if(i!==j)length+=Math.hypot(P[i*3]-P[j*3],P[i*3+1]-P[j*3+1],P[i*3+2]-P[j*3+2])
      to=i+1
      if(to>=parent.length||parent[to]!==i)break
    }
    if(length>=least)sum+=(Math.ceil((to-first)/stride)+(root?0:1)+(sides>4?1.5:sides>3?.5:-.5))*sides*2
  }
  return sum
}
export const weighLawn=(count,{sides=5,rings=3,keep=1})=>count*keep*sides*(rings*2-1)
// sides: of a branch, stride: every so many points a ring, least: shorter branches are left out, in metres,
// tips: 0 for branches without growing ends, flat: thickness across against along the branch end, knobs: uneven radius, blunt: tips like fingers.
export function tubes({position:P,parent,radius,open,side},{sides=8,stride=1,least=0,flat=1,knobs=0,blunt=false,thick=1,top=1,tips=1},out=sink()){
  const n=parent.length,ends=[]
  for(let i=1;i<=n;i++)if(i===n||parent[i]!==i-1)ends.push(i)
  let from=0
  for(const to of ends){
    const first=from
    from=to
    const root=parent[first]===first,list=root?[]:[parent[first]]
    let length=0
    for(let i=first;i<to;i++){
      const j=i===first?parent[first]:i-1
      if(i!==j)length+=Math.hypot(P[i*3]-P[j*3],P[i*3+1]-P[j*3+1],P[i*3+2]-P[j*3+2])
      if((i-first)%stride===(root?0:stride-1)||i===to-1)list.push(i)
    }
    if(length<least||list.length<2)continue
    const whim=fract(Math.sin(first*12.9898)*43758.5453),middle=radius[list[list.length>>1]]*thick
    const across=Math.max(1,Math.round(2*6.2832*middle*.7/tile))/2/.7
    // The frame is carried along without twist.
    let ax=0,ay=1,az=0,ux=1,uy=0,uz=0,along=whim*3
    const at=(k,a)=>P[list[k]*3+a]
    let ring=-1
    for(let k=0;k<list.length;k++){
      const i=list[k],a=Math.max(0,k-1),b=Math.min(list.length-1,k+1)
      let x=at(b,0)-at(a,0),y=at(b,1)-at(a,1),z=at(b,2)-at(a,2),l=Math.hypot(x,y,z)||1
      ax=x/l;ay=y/l;az=z/l
      if(!k){const px=Math.abs(ay)>.9?1:0,py=px?0:1;ux=py*az;uy=-px*az;uz=px*ay-py*ax;if(!ux&&!uy&&!uz)ux=1}
      let d=ux*ax+uy*ay+uz*az;ux-=d*ax;uy-=d*ay;uz-=d*az
      l=Math.hypot(ux,uy,uz)||1;ux/=l;uy/=l;uz/=l
      const vx=ay*uz-az*uy,vy=az*ux-ax*uz,vz=ax*uy-ay*ux
      if(k)along+=Math.hypot(at(k,0)-at(k-1,0),at(k,1)-at(k-1,1),at(k,2)-at(k-1,2))/tile
      const own=k===0&&!root?list[1]:i,last=k===list.length-1
      let r=radius[own]*thick*(k===0&&!root?1.12:1)
      const tip=tips*Math.max(0,1-(length-(k/(list.length-1))*length)/.05),wide=flat===1?1:1+(flat-1)*Math.min(1,k/(list.length*.6))
      const rings=last?(sides>4?[[0,1,0],[.5,.82,.5],[.85,.45,.85]]:sides>3?[[0,1,0],[.6,.7,.6]]:[[0,1,0]]):[[0,1,0]]
      const reach=(blunt?.9:1.5)*r
      for(const [forth,share,up] of rings){
        const start=out.count
        for(let s=0;s<=sides;s++){
          const t=s/sides*6.283185,c=Math.cos(t),e=Math.sin(t),m=s%sides
          const bump=knobs&&sides>4?1+knobs*(fract(Math.sin((list[k]*7.3+m*3.7+first)*78.233)*43758.5453)-.5):1
          const p=r*share*bump*wide,q=r*share*bump/wide
          const nx=ux*c/wide+vx*e*wide,ny=uy*c/wide+vy*e*wide,nz=uz*c/wide+vz*e*wide,nl=Math.hypot(nx,ny,nz)
          const fx=nx/nl*(1-up)+ax*up,fy=ny/nl*(1-up)+ay*up,fz=nz/nl*(1-up)+az*up,fl=Math.hypot(fx,fy,fz)
          out.position.push(at(k,0)+ux*c*p+vx*e*q+ax*reach*forth,at(k,1)+uy*c*p+vy*e*q+ay*reach*forth,at(k,2)+uz*c*p+vz*e*q+az*reach*forth)
          out.normal.push(fx/fl,fy/fl,fz/fl)
          out.axis.push(ax,ay,az)
          const light=open?open[own]+(side[own*3]*fx+side[own*3+1]*fy+side[own*3+2]*fz)/fl:1
          out.grow.push(light,tip,at(k,1)/top,whim)
          out.place.push(s/sides*across,along+reach*forth/tile)
        }
        if(ring>=0)for(let s=0;s<sides;s++){const a=ring+s,b=start+s;out.index.push(a,b,a+1,a+1,b,b+1)}
        ring=start
      }
      if(last){
        const start=out.count
        out.position.push(at(k,0)+ax*reach,at(k,1)+ay*reach,at(k,2)+az*reach)
        out.normal.push(ax,ay,az);out.axis.push(ux,uy,uz)
        out.grow.push(open?open[own]+side[own*3]*ax+side[own*3+1]*ay+side[own*3+2]*az:1,tips,at(k,1)/top,whim)
        out.place.push(across*.5,along+reach/tile)
        for(let s=0;s<sides;s++)out.index.push(ring+s,start,ring+s+1)
      }
    }
  }
  return out
}
// The small upright branches on a table coral: every point has a direction (side), a height and a width.
export function lawn({position:P,side,radius,tall,open,rim},{sides=5,rings=3,keep=1,top=1},out=sink()){
  const shape=rings>2?[[0,1],[.45,.92],[.84,.66]]:rings>1?[[0,1],[.78,.74]]:[[0,1.25]]
  for(let i=0;i<radius.length;i++){
    const whim=fract(Math.sin(i*12.9898+1.7)*43758.5453)
    if(whim>keep&&rim[i]<.5)continue
    const [x,y,z]=[P[i*3],P[i*3+1],P[i*3+2]]
    let ax=side[i*3],ay=side[i*3+1],az=side[i*3+2],l=Math.hypot(ax,ay,az);ax/=l;ay/=l;az/=l
    let ux=ay>.95||ay<-.95?1:-az,uy=0,uz=ay>.95||ay<-.95?0:ax,d=ux*ax+uz*az
    ux-=d*ax;uy=-d*ay;uz-=d*az;l=Math.hypot(ux,uy,uz);ux/=l;uy/=l;uz/=l
    const vx=ay*uz-az*uy,vy=az*ux-ax*uz,vz=ax*uy-ay*ux,h=tall[i],w=radius[i]*(keep<1?1/Math.sqrt(keep):1)
    let ring=-1
    for(const [up,share] of shape){
      const start=out.count
      for(let s=0;s<=sides;s++){
        const t=s/sides*6.283185+whim*6,c=Math.cos(t),e=Math.sin(t),nx=ux*c+vx*e+ax*.18,ny=uy*c+vy*e+ay*.18,nz=uz*c+vz*e+az*.18
        out.position.push(x+(ux*c+vx*e)*w*share+ax*h*up,y+(uy*c+vy*e)*w*share+ay*h*up,z+(uz*c+vz*e)*w*share+az*h*up)
        out.normal.push(nx,ny,nz);out.axis.push(ax,ay,az)
        out.grow.push(open[i]*(.3+.7*up),up*up*(.55+.45*rim[i]),(y+h*up)/top,whim)
        out.place.push(s/sides,whim*5+h*up/tile)
      }
      if(ring>=0)for(let s=0;s<sides;s++){const a=ring+s,b=start+s;out.index.push(a,b,a+1,a+1,b,b+1)}
      ring=start
    }
    const start=out.count
    out.position.push(x+ax*h,y+ay*h,z+az*h);out.normal.push(ax,ay,az);out.axis.push(ux,uy,uz)
    out.grow.push(open[i],.7+.3*rim[i],(y+h)/top,whim);out.place.push(.5,whim*5+h/tile)
    for(let s=0;s<sides;s++)out.index.push(ring+s,start,ring+s+1)
  }
  return out
}
