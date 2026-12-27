import * as T from '../../../../../build/libs/three/three.module.min.js'

// Grids of cloth from build/cloth: a table of (columns, rows, layers), then the points in 1/12000 m.
export function drapes(bytes,count=5){
  const data=new Int16Array(bytes.slice().buffer),grids=[]
  let at=count*3
  for(let i=0;i<count;i++){
    const [cols,rows,layers]=data.subarray(i*3),size=cols*rows*3
    grids.push({cols,rows,layers:Array.from({length:layers},()=>{
      const p=Float32Array.from(data.subarray(at,at+size),x=>x/12000)
      at+=size
      return {p,n:slopes(p,cols,rows)}
    })})
  }
  return grids
}
// Normals of a grid from the neighbours, d/dcolumn x d/drow.
function slopes(p,cols,rows){
  const n=new Float32Array(p.length)
  for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){
    const l=3*(r*cols+Math.max(0,k-1)),e=3*(r*cols+Math.min(cols-1,k+1)),d=3*(Math.max(0,r-1)*cols+k),u=3*(Math.min(rows-1,r+1)*cols+k)
    const ax=p[e]-p[l],ay=p[e+1]-p[l+1],az=p[e+2]-p[l+2],bx=p[u]-p[d],by=p[u+1]-p[d+1],bz=p[u+2]-p[d+2]
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,m=1/(Math.hypot(x,y,z)||1),i=3*(r*cols+k)
    n[i]=x*m;n[i+1]=y*m;n[i+2]=z*m
  }
  return n
}
function geometry(position,normal,uv,index){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}
// One side of a cloth. s: every s-th particle, out: distance from the middle of the cloth,
// keep(column,row): leaves out cells. face: 1 the side that looked up when the cloth was laid out, -1 the other, 0 outwards of a pillow.
export function layer({cols,rows,layers},which,{s,uv,out=0,face,keep}){
  const {p,n}=layers[which],position=[],normal=[],map=[],index=[]
  // The grid runs to the head and to the far side: d/dcolumn x d/drow looks down.
  let sign=face<0?1:-1
  if(face===0){
    // Away from the middle of the pillow.
    let sum=0
    const c=[0,1,2].map(o=>layers.reduce((t,l)=>{for(let i=o;i<l.p.length;i+=3)t+=l.p[i];return t},0)/(2*cols*rows))
    for(let i=0;i<p.length;i+=3)sum+=(p[i]-c[0])*n[i]+(p[i+1]-c[1])*n[i+1]+(p[i+2]-c[2])*n[i+2]
    sign=sum<0?-1:1
  }
  const w=(cols-1)/s+1,h=(rows-1)/s+1
  for(let r=0;r<rows;r+=s)for(let k=0;k<cols;k+=s){
    const i=3*(r*cols+k),d=Math.abs(out)
    for(let o=0;o<3;o++){position.push(p[i+o]+sign*n[i+o]*d);normal.push(sign*n[i+o])}
    map.push(...uv(k,r))
  }
  for(let r=0;r+1<h;r++)for(let k=0;k+1<w;k++){
    if(keep&&!keep(k*s,r*s))continue
    const a=r*w+k,b=a+1,c=a+w,d=c+1
    if(sign>0)index.push(a,b,d,a,d,c);else index.push(a,d,b,a,c,d)
  }
  return geometry(position,normal,map,index)
}
// The border of a grid once round, as [column,row].
function border(cols,rows,s){
  const loop=[]
  for(let k=0;k<cols-1;k+=s)loop.push([k,0])
  for(let r=0;r<rows-1;r+=s)loop.push([cols-1,r])
  for(let k=cols-1;k>0;k-=s)loop.push([k,rows-1])
  for(let r=rows-1;r>0;r-=s)loop.push([0,r])
  return loop
}
// The rounded hem between both sides of a thick cloth.
export function hem({cols,rows,layers},{s,uv,half,step}){
  const {p,n}=layers[0],loop=border(cols,rows,s),position=[],normal=[],map=[],index=[],turns=6
  const at=(k,r)=>3*(r*cols+k)
  loop.push(loop[0])
  for(const [k,r] of loop){
    const i=at(k,r),ek=k===0?-1:k===cols-1?1:0,er=r===0?-1:r===rows-1?1:0
    const j=at(k-ek,r-er),o=new T.Vector3(p[i]-p[j],p[i+1]-p[j+1],p[i+2]-p[j+2])
    const up=new T.Vector3(-n[i],-n[i+1],-n[i+2])
    o.addScaledVector(up,-o.dot(up)).normalize()
    for(let t=0;t<=turns;t++){
      const a=Math.PI*t/turns,c=Math.cos(a),q=Math.sin(a)
      const v=[up.x*c+o.x*q,up.y*c+o.y*q,up.z*c+o.z*q]
      for(let m=0;m<3;m++)position.push(p[i+m]+v[m]*half)
      normal.push(...v)
      map.push(...uv(k+ek*a*half/step,r+er*a*half/step))
    }
  }
  const w=turns+1
  for(let i=0;i+1<loop.length;i++)for(let t=0;t<turns;t++){
    const a=i*w+t,b=a+1,c=a+w,d=c+1
    index.push(a,c,b,b,c,d)
  }
  // The way round is found from the first strip, both kinds of grid may use this.
  const g=geometry(position,normal,map,index)
  return right(g)
}
// Turns the triangles so that they agree with the normals.
function right(g){
  const p=g.attributes.position.array,n=g.attributes.normal.array,x=g.index.array
  for(let i=0;i<x.length;i+=3){
    const a=x[i]*3,b=x[i+1]*3,c=x[i+2]*3
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    const f=(uy*vz-uz*vy)*(n[a]+n[b]+n[c])+(uz*vx-ux*vz)*(n[a+1]+n[b+1]+n[c+1])+(ux*vy-uy*vx)*(n[a+2]+n[b+2]+n[c+2])
    if(f<0){const t=x[i+1];x[i+1]=x[i+2];x[i+2]=t}
  }
  return g
}
// A round cord along a line of points. closed joins its ends; uvs: one pair for each point.
export function cord(points,radius,uvs,{sides=5,closed=false}={}){
  const position=[],normal=[],map=[],index=[],m=points.length,t=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(.13,.97,.2)
  for(let i=0;i<m;i++){
    const l=points[closed?(i+m-1)%m:Math.max(0,i-1)],e=points[closed?(i+1)%m:Math.min(m-1,i+1)],p=points[i]
    t.set(e[0]-l[0],e[1]-l[1],e[2]-l[2]).normalize()
    a.crossVectors(t,up).normalize();b.crossVectors(a,t)
    const size=typeof radius==='function'?radius(i/(m-1)):radius
    for(let k=0;k<sides;k++){
      const w=k/sides*Math.PI*2,c=Math.cos(w),s=Math.sin(w),v=[a.x*c+b.x*s,a.y*c+b.y*s,a.z*c+b.z*s]
      position.push(p[0]+v[0]*size,p[1]+v[1]*size,p[2]+v[2]*size)
      normal.push(...v)
      map.push(uvs[i][0]+k/sides*.05,uvs[i][1])
    }
  }
  for(let i=0;i+(closed?0:1)<m;i++)for(let k=0;k<sides;k++){
    const q=(i+1)%m,c=(k+1)%sides
    index.push(i*sides+k,q*sides+k,q*sides+c,i*sides+k,q*sides+c,i*sides+c)
  }
  return right(geometry(position,normal,map,index))
}
// The piped seam round a pillow.
export function tube({cols,rows,layers},radius,s,uv){
  const loop=border(cols,rows,s),{p}=layers[0]
  return cord(loop.map(([k,r])=>[0,1,2].map(o=>p[3*(r*cols+k)+o])),radius,loop.map(([k,r])=>uv(k,r)),{closed:true})
}
export function join(parts){
  const index=[],names=Object.keys(parts[0].attributes)
  let n=0
  const g=new T.BufferGeometry()
  for(const name of names){
    const size=parts[0].attributes[name].itemSize,all=new Float32Array(parts.reduce((t,q)=>t+q.attributes[name].count*size,0))
    let o=0
    for(const q of parts){all.set(q.attributes[name].array,o);o+=q.attributes[name].count*size}
    g.setAttribute(name,new T.BufferAttribute(all,size))
  }
  for(const q of parts){for(const i of q.index.array)index.push(i+n);n+=q.attributes.position.count;q.dispose()}
  g.setIndex(index)
  return g
}
