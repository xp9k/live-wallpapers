import * as THREE from 'three'
import {lens,eye,view,project,depthOf,near,far} from '../../src/modules/layout.js'
import {noises,shapes,skins,mean} from './skins.glsl.js'

// Draws the plates of the castle, see render.cjs. The models are read with three.js, everything else is
// WebGL 2: every tile of a plate is seen through many moved sample points, each keeps its faces and
// distances, and then all light is added over them: the sky from some hundred directions, sun and moon
// at twelve hours, every lamp with shadows, and light that is thrown back once.
const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{powerPreference:'high-performance',antialias:false})
gl.getExtension('EXT_color_buffer_float');gl.getExtension('EXT_float_blend');gl.getExtension('OES_texture_float_linear')
const head='#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n'
const {min,max,abs,floor,hypot,sqrt,PI,sin,cos,ceil}=Math
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
function dice(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
// Even points in a square, one after another.
const even=(n,a=0,b=0)=>[(a+n*.7548776662466927)%1,(b+n*.5698402909980532)%1]

// ---- The card is shared with the desktop: it gets its work in short pieces.
let clock=performance.now()
const pixel=new Float32Array(4)
async function breathe(least=12){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  while(gl.getSyncParameter(fence,gl.SYNC_STATUS)!==gl.SIGNALED){
    if(gl.isContextLost())throw new Error('The context is lost')
    await new Promise(done=>setTimeout(done,1))
  }
  gl.deleteSync(fence)
  if(performance.now()-clock>least){await new Promise(done=>setTimeout(done,2));clock=performance.now()}
}

// ---- Programs, textures, frames
function program(vertex,fragment){
  const id=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,head+source)
    gl.compileShader(shader)
    gl.attachShader(id,shader)
  }
  gl.linkProgram(id)
  return {id,at:null}
}
function ready(one){
  if(one.at)return one
  if(!gl.getProgramParameter(one.id,gl.LINK_STATUS))
    throw new Error([gl.getProgramInfoLog(one.id),...gl.getAttachedShaders(one.id).map(s=>gl.getShaderInfoLog(s))].join('\n'))
  one.at={}
  gl.useProgram(one.id)
  let units=0
  for(let i=0;i<gl.getProgramParameter(one.id,gl.ACTIVE_UNIFORMS);i++){
    const {name,type,size}=gl.getActiveUniform(one.id,i),at=gl.getUniformLocation(one.id,name),key=name.replace('[0]','')
    if(type===gl.SAMPLER_2D||type===gl.SAMPLER_2D_SHADOW){one.at[key]={at,unit:units,type};gl.uniform1i(at,units++)}
    else one.at[key]={at,type,size}
  }
  return one
}
function use(one,values){
  ready(one)
  gl.useProgram(one.id)
  for(const [name,u] of Object.entries(one.at)){
    const v=values[name]
    if(v===undefined)throw new Error('No value for '+name)
    if(u.unit!==undefined){gl.activeTexture(gl.TEXTURE0+u.unit);gl.bindTexture(gl.TEXTURE_2D,v)}
    else if(u.type===gl.FLOAT)gl.uniform1f(u.at,v)
    else if(u.type===gl.INT)gl.uniform1i(u.at,v)
    else if(u.type===gl.INT_VEC3)gl.uniform3iv(u.at,v)
    else if(u.type===gl.FLOAT_VEC2)gl.uniform2fv(u.at,v)
    else if(u.type===gl.FLOAT_VEC3)gl.uniform3fv(u.at,v)
    else if(u.type===gl.FLOAT_VEC4)gl.uniform4fv(u.at,v)
    else if(u.type===gl.FLOAT_MAT4)gl.uniformMatrix4fv(u.at,false,v)
    else throw new Error('Unknown kind of '+name)
  }
}
const kinds={flat4:[gl.RGBA32F,gl.RGBA,gl.FLOAT],half4:[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT],flat1:[gl.R32F,gl.RED,gl.FLOAT],byte4:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE],
  depth:[gl.DEPTH_COMPONENT32F,gl.DEPTH_COMPONENT,gl.FLOAT]}
function texture(kind,w,h,compare){
  const id=gl.createTexture()
  gl.activeTexture(gl.TEXTURE15)
  gl.bindTexture(gl.TEXTURE_2D,id)
  gl.texStorage2D(gl.TEXTURE_2D,1,kinds[kind][0],w,h)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,compare?gl.LINEAR:gl.NEAREST)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  if(compare){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)}
  return id
}
function frame(colours,depth){
  const id=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,id)
  colours.forEach((one,n)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+n,gl.TEXTURE_2D,one,0))
  if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
  gl.drawBuffers(colours.length?colours.map((_,n)=>gl.COLOR_ATTACHMENT0+n):[gl.NONE])
  const state=gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  if(state!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Frame '+state)
  return id
}
const empty=gl.createVertexArray()
const cover=()=>{gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)}
const whole='void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'

// ---- Models. The triangles of every mesh are sorted into boxes, so that a lamp only draws what is
// near it. Corners: place, face, a number of the piece; wood also gets its place along the grain.
const cellOf=z=>z<-300?200:z<-60?24:z<-14?6:3
const store=(target,data)=>{const id=gl.createBuffer();gl.bindVertexArray(null);gl.bindBuffer(target,id);gl.bufferData(target,data,gl.STATIC_DRAW);return id}
const skinOf=mesh=>{for(let o=mesh;o;o=o.parent)if(o.userData?.skin)return o.userData.skin;throw new Error('A mesh without a skin: '+mesh.name)}
// The grain runs along the longest side of every connected piece of a mesh.
function grain(place,count,index){
  const parent=new Int32Array(count).map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
  for(let k=0;k<index.length;k+=3){const a=root(index[k]);parent[root(index[k+1])]=a;parent[root(index[k+2])]=a}
  const sums=new Map()
  for(let i=0;i<count;i++){
    const r=root(i),x=place[i*3],y=place[i*3+1],z=place[i*3+2]
    let s=sums.get(r)
    if(!s)sums.set(r,s=[0,0,0,0,0,0,0,0,0,0])
    s[0]++;s[1]+=x;s[2]+=y;s[3]+=z;s[4]+=x*x;s[5]+=y*y;s[6]+=z*z;s[7]+=x*y;s[8]+=y*z;s[9]+=x*z
  }
  for(const [r,s] of sums){
    const n=s[0],[x,y,z]=[s[1]/n,s[2]/n,s[3]/n],a=s[4]/n-x*x,b=s[5]/n-y*y,c=s[6]/n-z*z,d=s[7]/n-x*y,e=s[8]/n-y*z,f=s[9]/n-x*z
    let v=[.31,.83,.47]
    for(let k=0;k<24;k++)v=unit([a*v[0]+d*v[1]+f*v[2],d*v[0]+b*v[1]+e*v[2],f*v[0]+e*v[1]+c*v[2]])
    // Pieces beside each other share one direction, not nearly the same one.
    v=unit(v.map(q=>Math.round(q*24)/24))
    const u=unit(cross(abs(v[1])>.9?[1,0,0]:[0,1,0],v))
    sums.set(r,[u,v,cross(u,v)])
  }
  const own=new Float32Array(count*3)
  for(let i=0;i<count;i++){const m=sums.get(root(i));for(let k=0;k<3;k++)own[i*3+k]=place[i*3]*m[k][0]+place[i*3+1]*m[k][1]+place[i*3+2]*m[k][2]}
  return own
}
const woods=new Set(['oak','bark'])
// One mesh: its corners in the metres of the world (or of itself, when there are many copies of it).
function corners(mesh,matrix,random){
  const geometry=mesh.geometry
  if(!geometry.attributes.normal)geometry.computeVertexNormals()
  const p=geometry.attributes.position,n=geometry.attributes.normal,t=geometry.attributes.tint,count=p.count,e=matrix.elements
  const skin=skinOf(mesh),m=new THREE.Matrix3().getNormalMatrix(matrix).elements,seed=random()
  const total=geometry.index?geometry.index.count:count,index=new Uint32Array(total-total%3)
  if(geometry.index)index.set(geometry.index.array.subarray(0,index.length));else for(let i=0;i<index.length;i++)index[i]=i
  const bytes=new ArrayBuffer(count*20),floats=new Float32Array(bytes),shorts=new Int16Array(bytes),place=new Float32Array(count*3)
  let single=seed
  for(let i=0,f=0,s=6;i<count;i++,f+=5,s+=10){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=n.getX(i),b=n.getY(i),c=n.getZ(i)
    floats[f]=place[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];floats[f+1]=place[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];floats[f+2]=place[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
    const u=m[0]*a+m[3]*b+m[6]*c,v=m[1]*a+m[4]*b+m[7]*c,w=m[2]*a+m[5]*b+m[8]*c,l=32767/(hypot(u,v,w)||1)
    shorts[s]=u*l;shorts[s+1]=v*l;shorts[s+2]=w*l
    // Every needle is a triangle of its own.
    if(skin==='needle'&&!geometry.index&&i%3===0)single=random()
    shorts[s+3]=(t?max(0,min(1,t.getX(i)*.5+.5)):single)*32767
  }
  return {skin,bytes,place,index,count,made:t?1:0,own:woods.has(skin)?grain(place,count,index):null}
}
function pointers(one,instances,offset){
  const array=gl.createVertexArray()
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER,one.vertices)
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0)
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.SHORT,true,20,12)
  if(one.grains){gl.bindBuffer(gl.ARRAY_BUFFER,one.grains);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,12,0)}
  if(instances){
    gl.bindBuffer(gl.ARRAY_BUFFER,instances)
    for(let k=0;k<3;k++){gl.enableVertexAttribArray(3+k);gl.vertexAttribPointer(3+k,4,gl.FLOAT,false,48,offset+k*16);gl.vertexAttribDivisor(3+k,1)}
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,one.indices)
  gl.bindVertexArray(null)
  return array
}
// One plate as a list of pieces to draw: {skin, array, first, count, copies, low, high}.
async function gather(roots,seedling){
  const pieces=[],random=dice(seedling)
  let triangles=0
  const meshes=[],glass=[]
  for(const root of roots)if(root){root.updateMatrixWorld(true);root.traverse(mesh=>{if(mesh.isMesh&&mesh.visible!==false&&mesh.geometry?.attributes?.position?.count)meshes.push(mesh)})}
  for(const mesh of meshes){
    const many=mesh.isInstancedMesh,one=corners(mesh,many?new THREE.Matrix4():mesh.matrixWorld,random),{place,index,skin,made}=one
    if(!skins[skin])throw new Error('Unknown skin '+skin)
    if(skin==='glass')glass.push({place,index})
    one.vertices=store(gl.ARRAY_BUFFER,one.bytes)
    if(one.own)one.grains=store(gl.ARRAY_BUFFER,one.own)
    if(!many){
      // Triangles by the box that holds their middle.
      const amount=index.length/3,keys=new Float64Array(amount),order=new Uint32Array(amount)
      for(let k=0;k<amount;k++){
        let x=0,y=0,z=0
        for(let j=0;j<3;j++){const v=index[k*3+j]*3;x+=place[v];y+=place[v+1];z+=place[v+2]}
        const cell=cellOf(z/3)
        keys[k]=((floor(x/3/cell)+500)*1000+floor(y/3/cell)+500)*4000+floor(z/3/cell)+2000
        order[k]=k
      }
      order.sort((a,b)=>keys[a]-keys[b])
      const sorted=new Uint32Array(index.length)
      let open=null
      for(let i=0;i<amount;i++){
        const k=order[i]
        if(!open||open.key!==keys[k]){open={key:keys[k],skin,made,first:i*12,count:0,copies:0,low:[1e9,1e9,1e9],high:[-1e9,-1e9,-1e9]};pieces.push(open);open.of=one}
        open.count+=3
        for(let j=0;j<3;j++){
          const v=index[k*3+j]
          sorted[i*3+j]=v
          for(let a=0;a<3;a++){const q=place[v*3+a];if(q<open.low[a])open.low[a]=q;if(q>open.high[a])open.high[a]=q}
        }
      }
      one.indices=store(gl.ELEMENT_ARRAY_BUFFER,sorted)
      const array=pointers(one)
      for(const piece of pieces)if(piece.of===one){piece.array=array;delete piece.of}
      triangles+=amount
    }else{
      // Things that are there many times. They are sorted into boxes too.
      one.indices=store(gl.ELEMENT_ARRAY_BUFFER,index)
      let reach=0
      for(let i=0;i<one.count;i++)reach=max(reach,hypot(place[i*3],place[i*3+1],place[i*3+2]))
      const m=new THREE.Matrix4(),list=[]
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld)
        const e=m.elements,cell=cellOf(e[14])
        list.push({e:[e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]],r:reach*max(hypot(e[0],e[1],e[2]),hypot(e[4],e[5],e[6]),hypot(e[8],e[9],e[10])),
          key:((floor(e[12]/cell)+500)*1000+floor(e[13]/cell)+500)*4000+floor(e[14]/cell)+2000})
      }
      list.sort((a,b)=>a.key-b.key)
      const data=new Float32Array(list.length*12)
      list.forEach((copy,i)=>data.set(copy.e,i*12))
      const instances=store(gl.ARRAY_BUFFER,data)
      triangles+=index.length/3*list.length
      for(let i=0;i<list.length;){
        let j=i
        const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9]
        while(j<list.length&&list[j].key===list[i].key){for(let k=0;k<3;k++){const c=list[j].e[k*4+3];low[k]=min(low[k],c-list[j].r);high[k]=max(high[k],c+list[j].r)}j++}
        pieces.push({skin,made,array:pointers(one,instances,i*48),first:0,count:index.length,copies:j-i,low,high})
        i=j
      }
    }
    await breathe()
  }
  const low=[0,1,2].map(k=>pieces.reduce((s,p)=>min(s,p.low[k]),1e9)),high=[0,1,2].map(k=>pieces.reduce((s,p)=>max(s,p.high[k]),-1e9))
  return {pieces,triangles,low,high,glass}
}
const rows=()=>{gl.vertexAttrib4f(2,0,0,0,0);gl.vertexAttrib4f(3,1,0,0,0);gl.vertexAttrib4f(4,0,1,0,0);gl.vertexAttrib4f(5,0,0,1,0)}
function piece(one){
  gl.bindVertexArray(one.array)
  if(one.copies)gl.drawElementsInstanced(gl.TRIANGLES,one.count,gl.UNSIGNED_INT,one.first,one.copies)
  else gl.drawElements(gl.TRIANGLES,one.count,gl.UNSIGNED_INT,one.first)
}
const attributes=`
layout(location=0) in vec3 place;
layout(location=1) in vec4 face;
layout(location=2) in vec3 inside;
layout(location=3) in vec4 rowX;
layout(location=4) in vec4 rowY;
layout(location=5) in vec4 rowZ;
vec3 world(){vec4 p=vec4(place,1.);return vec3(dot(rowX,p),dot(rowY,p),dot(rowZ,p));}
vec3 facing(){
  vec3 a=vec3(rowX.x,rowY.x,rowZ.x),b=vec3(rowX.y,rowY.y,rowZ.y),c=vec3(rowX.z,rowY.z,rowZ.z);
  vec3 n=cross(b,c)*face.x+cross(c,a)*face.y+cross(a,b)*face.z;
  return n*sign(dot(cross(a,b),c));
}
`

// ---- Shadows of the whole scene from one direction or from one point
const flatVertex=attributes+'uniform mat4 onto;\nvoid main(){gl_Position=onto*vec4(world(),1.);}'
const shade=program(flatVertex,'void main(){}')
const mapSize=4096,shadowMap=texture('depth',mapSize,mapSize,true),shadowFrame=frame([],shadowMap)
const faceSize=768,lampMap=texture('depth',faceSize*3,faceSize*2,true),lampFrame=frame([],lampMap)
const casts=one=>one.skin!=='glass'
let scene=[]
function drawShadow(onto,hits){
  use(shade,{onto})
  rows()
  for(const plate of scene)for(const one of plate.pieces)if(casts(one)&&hits(one))piece(one)
}
// A look along a direction that just holds the given corners. Whatever stands before them is kept.
function along(way,corner,size=mapSize){
  const side=unit(cross(abs(way[1])>.95?[0,0,1]:[0,1,0],way)),top=cross(way,side)
  const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9]
  for(const c of corner)[side,top,way].forEach((e,k)=>{const v=dot(e,c);a[k]=min(a[k],v);b[k]=max(b[k],v)})
  let high=b[2]
  for(const plate of scene)for(let i=0;i<8;i++)high=max(high,dot(way,[0,1,2].map(k=>(i>>k&1?plate.high:plate.low)[k])))
  high+=.5
  const pad=max(b[0]-a[0],b[1]-a[1])*4/size+.02
  a[0]-=pad;a[1]-=pad;b[0]+=pad;b[1]+=pad;a[2]-=max(.5,(b[2]-a[2])*.02)
  const w=b[0]-a[0],h=b[1]-a[1],d=high-a[2]
  const onto=[2*side[0]/w,2*top[0]/h,-2*way[0]/d,0,2*side[1]/w,2*top[1]/h,-2*way[1]/d,0,2*side[2]/w,2*top[2]/h,-2*way[2]/d,0,-(a[0]+b[0])/w,-(a[1]+b[1])/h,(high+a[2])/d,1]
  const hits=one=>{
    const c=[0,1,2].map(k=>(one.low[k]+one.high[k])/2),e=[0,1,2].map(k=>(one.high[k]-one.low[k])/2)
    const reach=u=>abs(u[0])*e[0]+abs(u[1])*e[1]+abs(u[2])*e[2]
    const x=dot(side,c),y=dot(top,c),z=dot(way,c),rx=reach(side),ry=reach(top)
    return x+rx>a[0]&&x-rx<b[0]&&y+ry>a[1]&&y-ry<b[1]&&z+reach(way)>a[2]
  }
  return {onto,hits,texel:max(w,h)/size,deep:d}
}
function castFrom(way,corner){
  const map=along(way,corner)
  gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFrame)
  gl.viewport(0,0,mapSize,mapSize)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  drawShadow(map.onto,map.hits)
  return map
}
// Six looks from a point. Order of the axes: +x -x +y -y +z -z.
const looks=[[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]
const wide=1.02,close=.03
function lookMatrix(at,n,reach){
  const [way,side,top]=looks[n],f=reach*1.75,a=(f+close)/(f-close),b=-2*f*close/(f-close),m=new Float32Array(16)
  for(let k=0;k<3;k++){m[k*4]=side[k]/wide;m[k*4+1]=top[k]/wide;m[k*4+2]=way[k]*a;m[k*4+3]=way[k]}
  m[12]=-dot(side,at)/wide;m[13]=-dot(top,at)/wide;m[14]=-dot(way,at)*a+b;m[15]=-dot(way,at)
  return m
}
const nearTo=(one,at,reach)=>{let d=0;for(let k=0;k<3;k++){const e=max(one.low[k]-at[k],0,at[k]-one.high[k]);d+=e*e}return d<reach*reach}
// Is a box before the face of a look? Its corner that lies farthest along the way decides.
const before=(one,at,n)=>{
  const [way,side,top]=looks[n]
  return [[side,1],[side,-1],[top,1],[top,-1]].every(([e,s])=>{let v=0;for(let k=0;k<3;k++){const w=way[k]*wide+e[k]*s;v+=max(w*(one.low[k]-at[k]),w*(one.high[k]-at[k]))}return v>0})
}
function castLamp(at,reach){
  gl.bindFramebuffer(gl.FRAMEBUFFER,lampFrame)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  for(let n=0;n<6;n++){
    gl.viewport(n%3*faceSize,floor(n/3)*faceSize,faceSize,faceSize)
    drawShadow(lookMatrix(at,n,reach),one=>nearTo(one,at,reach)&&before(one,at,n))
  }
}

// ---- The materials seen through one sample point
const sceneVertex=attributes+`
uniform mat4 onto;
out vec3 at;
out vec3 face3;
out vec3 own;
flat out float number;
void main(){
  at=world();face3=facing();own=inside;
  number=fract(abs(face.w)+dot(vec3(rowX.w,rowY.w,rowZ.w),vec3(12.9898,78.233,37.719)));
  gl_Position=onto*vec4(at,1.);
}`
const octa=`
vec2 octa(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return n.xy;}
vec3 unocta(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return normalize(n);}
`
const sceneMain=`
in vec3 at;
in vec3 face3;
in vec3 own;
flat in float number;
uniform float made;                  // 1: single stones and panes are modelled, their number is their tint
layout(location=0) out vec4 faces;
layout(location=1) out float away;
layout(location=2) out vec4 tone;
layout(location=3) out vec4 shine;
uniform float scale;                 // pixels of the plate for one point of the picture
uniform sampler2DShadow above;       // the scene seen from straight above
uniform mat4 aboveOnto;
uniform float aboveTexel;
// Does snow fall on a place? Seen through a small round window, for a soft change below a ledge.
float opening(vec3 p,float reach){
  float sum=0.;
  for(int i=0;i<16;i++){
    float a=float(i)*2.39996,r=sqrt((float(i)+.5)/16.)*reach;
    vec4 c=aboveOnto*vec4(p+vec3(cos(a)*r,0.,sin(a)*r),1.);
    sum+=texture(above,vec3(c.xy*.5+.5,c.z*.5+.5));
  }
  return sum/16.;
}
// Snow that lies on everything that looks up: 0..1 with a crisp uneven edge, for the height as well.
float lies(Spot s,float hold,float open,float level){
  float k=min(1.,.030/s.grain);
  float loose=(fbm(s.p*5.5*k+11.,3)-.5)*.42+(noise(s.p*37.*k)-.5)*.16;
  float on=level+loose*(1.-.55*band(.8,1.,level))-mix(1.25,.60,hold);
  on=min(on,(open-.42+loose*.5)*.55);
  return on;
}
#ifdef NEEDLES
const float upright=.35;
#else
const float upright=0.;
#endif
void main(){
  Spot s;
  s.p=at;
  vec3 ax=dFdx(at),ay=dFdy(at),g=normalize(cross(ax,ay)),look=normalize(vec3(0.,${eye},0.)-at);
  if(dot(g,look)<0.)g=-g;
  vec3 n=normalize(face3);
  if(dot(n,g)<0.)n=-n;
  s.n=n;s.own=own;s.seed=number;s.made=made;s.grain=-at.z/${lens}./scale;
  bool lying=abs(n.y)>.75;
  vec3 t=lying?normalize(vec3(1.,0.,0.)-n*n.x):normalize(cross(vec3(0.,1.,0.),n)),b=cross(n,t);
  s.uv=lying?at.xz:vec2(dot(at,t),at.y/max(b.y,.3));
  float reach=max(.10,3.*aboveTexel);
  s.open=opening(at+n*max(.05,1.5*aboveTexel)+vec3(0.,max(.03,2.*aboveTexel),0.),reach);
  Look look1=paint(s);
  // The relief: height of three points close together, with the snow on top of it.
  float e=max(.0012,.75*s.grain);
  float xx=dot(ax,ax),xy=dot(ax,ay),yy=dot(ay,ay),whole=1./max(xx*yy-xy*xy,1e-20);
  vec3 ox=dFdx(own),oy=dFdy(own);
  float h[3],on[3];
  for(int i=0;i<3;i++){
    vec3 d=i==0?vec3(0.):i==1?t*e:b*e;
    Spot q=s;q.p+=d;
    q.uv+=lying?d.xz:vec2(dot(d,t),dot(d,b));
    float u=dot(d,ax),v=dot(d,ay);
    q.own+=ox*((u*yy-v*xy)*whole)+oy*((v*xx-u*xy)*whole);
    h[i]=relief(q);
    on[i]=lies(q,look1.hold,s.open,max(n.y,upright*g.y));
  }
  vec3 bumped=n-(t*(h[1]-h[0])+b*(h[2]-h[0]))/e*look1.soft;
  float white=look1.hold>0.?band(0.,.035,on[0]):0.;
  // A little snow sticks in the hollows of open walls and on the upper rims of rough blocks.
  if(look1.hold>.5&&white<1.){
    float k=min(1.,.020/s.grain),stuck=noise(s.p*vec3(19.,31.,19.)*k)*.55+noise(s.p*vec3(61.,83.,61.)*k)*.45;
    float rim=band(.25,.75,normalize(bumped).y-n.y*.4);
    white=max(white,band(.70,.76,stuck*.75+.36*rim+.07*band(1.,.0,at.y))*band(.4,.8,s.open)*.92);
  }
#ifdef PAVING
  // Stones of the trodden path: snow fills the gaps between them and lies thinly on their faces.
  if(at.y<-.09&&at.y>-.45&&at.z<-7.)white=n.y<.72?1.:min(white,band(.40,.52,fbm(s.p*vec3(3.1,1.,3.1)+5.,5)+.10*noise(s.p*41.)));
#endif
  vec3 colour=look1.colour;float hollow=look1.hollow;
  if(white>0.){
    float base=snowRelief(s);Spot q=s;
    q.p=s.p+t*e;float dx=snowRelief(q)-base+.035*(band(-.02,.16,on[1])-band(-.02,.16,on[0]));
    q.p=s.p+b*e;float dy=snowRelief(q)-base+.035*(band(-.02,.16,on[2])-band(-.02,.16,on[0]));
    vec3 lain=normalize(mix(n,vec3(0.,1.,0.),.25))-(t*dx+b*dy)/e;
    bumped=mix(bumped,lain,white);
    colour=mix(colour,snowColour(s),white);
    hollow=mix(hollow,1.,white);
  }
  bumped=normalize(bumped);
  // A face that the relief has turned away from the eye would be lit from behind.
  float back=dot(bumped,look);
  if(back<.02)bumped=normalize(bumped+look*(.02-back));
  faces=vec4(octa(bumped),octa(n));
  away=-at.z;
  tone=vec4(clamp(colour,0.,1.),hollow);
  shine=vec4(look1.shine*(1.-white),1.);
}
`
const materials=Object.fromEntries(Object.entries(skins).map(([name,text])=>[name,()=>program(sceneVertex,noises+shapes+octa+text+(name==='needle'?'#define NEEDLES\n':name==='rubble'?'#define PAVING\n':'')+sceneMain)]))
const made={}
const material=name=>made[name]??=materials[name]()
// The compiler of the card needs long for all these noises: it works on all of them at once, aside.
const parallel=gl.getExtension('KHR_parallel_shader_compile')
async function announce(names){
  const begun=performance.now(),open=new Set(names)
  for(const name of names)material(name)
  gl.flush()
  while(parallel&&open.size){
    for(const name of open)if(gl.getProgramParameter(material(name).id,parallel.COMPLETION_STATUS_KHR)){open.delete(name);console.log('  program',name,Math.round(performance.now()-begun),'ms')}
    await new Promise(done=>setTimeout(done,20))
  }
  for(const name of names)ready(material(name))
}

// ---- Sums over the sample points
const adding=program(whole,`
uniform sampler2D faces,away,tone,shine;
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
layout(location=2) out vec4 c;
${octa}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float d=texelFetch(away,p,0).r;
  if(d<=0.)discard;
  vec4 t=texelFetch(tone,p,0);
  a=vec4(t.rgb,1.);
  b=vec4(unocta(texelFetch(faces,p,0).xy),t.a);
  c=vec4(texelFetch(shine,p,0).rgb,log(d/${near}.)/log(${far/near}.));
}`)
// The place of a pixel in the world, moved by the sample point.
const back=`
uniform sampler2D faces,away;
uniform vec4 tile;             // left, top in pixels of the plate, sample point
uniform float scale;
${octa}
vec3 placed(float d,float grow){
  vec2 q=(gl_FragCoord.xy+tile.xy+tile.zw)/scale;
  return vec3((q.x-640.)*d/${lens}.,${eye}+(${view.horizon}.-q.y)*d/${lens}.,-d);
}
`
// Light from a direction: red: how much arrives, green: how much would without shadows.
const beam=program(whole,back+`
uniform sampler2DShadow map;
uniform mat4 onto;
uniform vec4 slice;            // nearest, farthest, size of a texel of the shadows in metres, 1: only yes or no
uniform vec3 way;
out vec4 sum;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float d=texelFetch(away,p,0).r;
  if(d<=0.||d<slice.x||d>=slice.y)discard;
  vec3 n=unocta(texelFetch(faces,p,0).zw);
  float level=dot(n,way);
  if(level<=0.)discard;
  float grain=d/${lens}./scale;
  vec3 q=placed(d,0.)+n*(slice.z*1.6+grain*.8)*(1.-.6*level)+way*(slice.z*.6+grain*.5);
  vec4 c=onto*vec4(q,1.);
  float open=0.;
  for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*1.1/${mapSize}.;open+=.25*texture(map,vec3(c.xy*.5+.5+o,c.z*.5+.5));}
  if(slice.w>.5)sum=vec4(open*smoothstep(0.,.06,level));
  else sum=vec4(open*level,level,0.,0.);
}`)
// Does the light of a lamp get to a place? It looks at its six maps.
const freely=`const vec3 ways[6]=vec3[6](vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(0.,1.,0.),vec3(0.,-1.,0.),vec3(0.,0.,1.),vec3(0.,0.,-1.));
const vec3 sides[6]=vec3[6](vec3(0.,0.,-1.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(1.,0.,0.),vec3(1.,0.,0.),vec3(-1.,0.,0.));
const vec3 tops[6]=vec3[6](vec3(0.,1.,0.),vec3(0.,1.,0.),vec3(0.,0.,-1.),vec3(0.,0.,1.),vec3(0.,1.,0.),vec3(0.,1.,0.));
float free(vec3 q){
  vec3 v=q-lamp,a=abs(v);
  int n=a.x>a.y&&a.x>a.z?(v.x>0.?0:1):a.y>a.z?(v.y>0.?2:3):(v.z>0.?4:5);
  float m=max(a.x,max(a.y,a.z)),f=shape.x*1.75,z=((f+${close})/(f-${close}))-2.*f*${close}/(f-${close})/m;
  vec2 c=vec2(dot(v,sides[n]),dot(v,tops[n]))/(m*${wide})*.5+.5;
  float open=0.;
  for(int i=0;i<8;i++){
    float w=float(i)*2.39996,r=sqrt((float(i)+.5)/8.)*2.2/${faceSize}.;
    vec2 k=clamp(c+vec2(cos(w),sin(w))*r,.8/${faceSize}.,1.-.8/${faceSize}.);
    open+=texture(map,vec3((k+vec2(n%3,n/3))/vec2(3.,2.),z*.5+.5));
  }
  return open/8.;
}
`
// Light of a lamp with its shadows. It falls off with the square of the distance and ends at its reach.
const pool=program(whole,back+`
uniform sampler2DShadow map;
uniform vec3 lamp;
uniform vec4 colour;           // red, green, blue, or the four circuits of the fir
uniform vec4 shape;            // reach, size of the lamp, 1: a wall that throws light back, share
uniform vec3 wall;             // the way it looks
out vec4 sum;
${freely}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float d=texelFetch(away,p,0).r;
  if(d<=0.)discard;
  vec3 at=placed(d,0.),v=lamp-at;
  float e=dot(v,v);
  if(e>shape.x*shape.x)discard;
  vec4 f=texelFetch(faces,p,0);
  vec3 n=unocta(f.xy),g=unocta(f.zw),l=v/sqrt(e);
  // A lamp is no point: at grazing angles some of it is still seen.
  float w=clamp(shape.y/sqrt(e),0.,.6),level=max((dot(n,l)+w*.5)/(1.+w*.5),0.);
  if(level<=0.||dot(g,l)<=-w)discard;
  float edge=e/(shape.x*shape.x);edge=1.-edge*edge;
  float light=level*edge*edge/(e+shape.y*shape.y+.01);
  if(shape.z>.5)light*=max(dot(wall,-l),0.);
  // The lantern itself: no light creeps through its roof.
  if(shape.z<-.01)light*=smoothstep(.7,1.6,sqrt(e)/-shape.z);
  float grain=d/${lens}./scale;
  vec3 q=at+g*(.012+sqrt(e)*3./${faceSize}.+grain)+l*.01;
  light*=free(q);
  sum=colour*light*shape.w;
}`)
// What a lamp sees around it, in a few pixels: where its light is thrown back.
const seen=program(attributes+`
uniform mat4 onto;
out vec3 at;
out vec3 face3;
void main(){at=world();face3=facing();gl_Position=onto*vec4(at,1.);}`,`
uniform vec3 lamp;
uniform float skin;
in vec3 at;
in vec3 face3;
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
void main(){vec3 n=normalize(face3),l=lamp-at;if(dot(n,l)<0.)n=-n;a=vec4(at,skin);b=vec4(n,1.);}`)
const eyeSize=12,seenA=texture('flat4',eyeSize*3,eyeSize*2),seenB=texture('flat4',eyeSize*3,eyeSize*2),seenFrame=frame([seenA,seenB],texture('depth',eyeSize*3,eyeSize*2))

// ---- Light in the air where the fir stands: what the castle lets through of sun and moon, and its lamps.
// A picture of the cells: along x and z in a row, y upwards. Every cell is looked at from many of its points.
const cells=`
uniform sampler2DShadow map;
uniform vec3 low,large;
uniform ivec3 many;
out vec4 sum;
vec3 spot(int i){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 off=fract(vec3(.8191725,.6710436,.5497005)*float(i+1))-.5;
  return low+(vec3(p.x%many.x,p.y,p.x/many.x)+.5+off*1.1)/vec3(many)*large;
}`
const cellSun=program(whole,cells+`
uniform mat4 onto;
void main(){
  float open=0.;
  for(int i=0;i<32;i++){vec4 c=onto*vec4(spot(i),1.);open+=texture(map,vec3(c.xy*.5+.5,c.z*.5+.5));}
  sum=vec4(open/32.);
}`)
const cellLamp=program(whole,cells+`
uniform vec3 lamp,wall;
uniform vec4 shape;            // reach, size of the lamp, 1: it only shines the way the wall looks, share and strength
${freely}
void main(){
  float all=0.;
  for(int i=0;i<16;i++){
    vec3 at=spot(i),v=lamp-at;
    float e=dot(v,v),edge=e/(shape.x*shape.x);
    if(edge>=1.)continue;
    edge=1.-edge*edge;
    all+=edge*edge/(e+shape.y*shape.y+.01)*free(at)*(shape.z>.5?max(dot(wall,-v)/sqrt(e),0.):1.);
  }
  // A needle looks anywhere: it takes two fifths of what a face would that looks at the lamp.
  sum=vec4(all/16.*.4*shape.w);
}`)
async function airOf({low,large,many},stations,lamps,looks){
  const [nx,ny,nz]=many,w=nx*nz,own={low,large,many},corner=Array.from({length:8},(_,i)=>[0,1,2].map(k=>low[k]+(i>>k&1)*large[k]))
  const target=texture('flat4',w,ny),to=frame([target]),out=new Uint8Array(w*ny*(stations.length+1)),read=new Float32Array(w*ny*4)
  const pass=(one,values)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.viewport(0,0,w,ny);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);use(one,{...own,...values});cover()}
  const start=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.clearBufferfv(gl.COLOR,0,[0,0,0,0])}
  const keep=(n,change)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.readPixels(0,0,w,ny,gl.RGBA,gl.FLOAT,read);for(let i=0;i<w*ny;i++)out[n*w*ny+i]=Math.round(255*max(0,min(1,change(read[i*4]))))}
  for(const [k,way] of stations.entries()){start();if(way[1]>.004)pass(cellSun,{map:shadowMap,onto:castFrom(way,corner).onto});keep(k,v=>v);await breathe()}
  start()
  const box={low,high:low.map((v,k)=>v+large[k])}
  for(const lamp of lamps){
    if(!nearTo(box,lamp.at,lamp.reach))continue
    for(let k=0;k<looks;k++){
      const [p,q]=even(k+1,.21,.43).map(v=>v-.5),r=even(k+1,.77,.09)[0]-.5,at=lamp.points?lamp.points[floor((k+.5)/looks*lamp.points.length)]:add(lamp.at,[p,q,r],lamp.spread)
      castLamp(at,lamp.reach)
      pass(cellLamp,{map:lampMap,lamp:at,wall:lamp.wall??[0,1,0],shape:[lamp.reach,max(.3,lamp.size),lamp.wall?1:0,lamp.light[0]/looks]})
      await breathe()
    }
  }
  keep(stations.length,v=>sqrt(v/(v+1)))
  // The lowest cells lie half in the ground: they take what is above them.
  for(let n=0;n<=stations.length;n++)out.copyWithin(n*w*ny,n*w*ny+w,n*w*ny+2*w)
  return {low,large,many,count:stations.length+1,bytes:btoa(Array.from(out,v=>String.fromCharCode(v)).join(''))}
}

// ---- The finished maps
const finish=program(whole,`
uniform sampler2D sumTone,sumForm,sumShine,sumSky,sumLamps,sumSun,sumTree;
uniform float kind,samples;
out vec4 colour;
${octa}
vec3 screen(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 t=texelFetch(sumTone,p,0),f=texelFetch(sumForm,p,0),g=texelFetch(sumShine,p,0);
  if(t.a<=0.){colour=vec4(0.);return;}
  if(kind<.5)colour=vec4(screen(t.rgb/t.a),t.a/samples);
  else if(kind<1.5){
    vec4 k=texelFetch(sumSky,p,0);
    vec3 n=length(f.xyz)<1e-4?vec3(0.,0.,1.):normalize(f.xyz);
    colour=vec4(octa(n)*.5+.5,k.y>0.?k.x/k.y*f.w/t.a:0.,1.);
  }
  else if(kind<2.5){
    // Close to a lamp the light would run out of the picture: it bends softly, and keeps its colour.
    vec3 c=t.rgb/t.a*texelFetch(sumLamps,p,0).rgb*samples/t.a;
    float m=max(c.r,max(c.g,c.b)),x=max(m-.30,0.);
    if(x>0.)c*=(.30+.50*x/(x+.80))/m;
    colour=vec4(screen(clamp((c+g.rgb/t.a)*.5,0.,1.)),1.);
  }
  else if(kind<3.5){float d=clamp(g.a/t.a,0.,1.)*255.,h=floor(d);colour=vec4(h/255.,d-h,0.,1.);}
  else if(kind<19.5)colour=texelFetch(sumSun,p,0)/t.a;
  // 20: light alone, without the colour of things, of the four circuits of the fir. Fine steps in the dark.
  else{
    vec4 e=texelFetch(sumTree,p,0)*samples/t.a;
    colour=sqrt(e/(e+1.));
  }
}`)

// ---- One tile of a plate
let buffers=null
function prepare(w,h,samples,groups){
  if(buffers)return
  const depth=texture('depth',w,h),tone=texture('half4',w,h),shine=texture('half4',w,h)
  const views=Array.from({length:samples},()=>{const faces=texture('half4',w,h),away=texture('flat1',w,h);return {faces,away,frame:frame([faces,away,tone,shine],depth)}})
  const sums=Object.fromEntries(['tone','form','shine','sky','lamps','tree'].map(name=>[name,texture('flat4',w,h)]))
  const suns=Array.from({length:groups},()=>texture('half4',w,h)),out=texture('byte4',w,h)
  buffers={w,h,views,tone,shine,sums,suns,out,outFrame:frame([out]),first:frame([sums.tone,sums.form,sums.shine]),
    skyFrame:frame([sums.sky]),lampFrame:frame([sums.lamps]),treeFrame:frame([sums.tree]),sunFrames:suns.map(one=>frame([one]))}
}
const eyeNear=1.2,eyeFar=6000
async function tile(plate,box,scale,options,data){
  const [left,top,w,h]=box,{samples,skies,lampLooks}=options,b=buffers
  const clean=id=>{gl.bindFramebuffer(gl.FRAMEBUFFER,id);gl.viewport(0,0,b.w,b.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
  gl.colorMask(true,true,true,true);gl.disable(gl.SCISSOR_TEST)
  for(const id of [b.first,b.skyFrame,b.lampFrame,b.treeFrame,...b.sunFrames])clean(id)
  const shifts=b.views.map((_,n)=>even(n+1,.13,.61).map(v=>v-.5))
  // Snow falls straight down.
  const visible=plate.box
  const aboveCorners=[];for(let i=0;i<8;i++)aboveCorners.push([0,1,2].map(k=>(i>>k&1?data.shown.high:data.shown.low)[k]))
  const values={scale}
  const views=[{pieces:plate.pieces,x:left,y:top,w,h}].map(s=>{
    const inside=one=>{
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
      if(one.low[2]>-eyeNear*1.05)return one.low[2]<0
      if(one.high[2]>-eyeNear)return true
      for(let i=0;i<8;i++){const p=[0,1,2].map(k=>(i>>k&1?one.high:one.low)[k]),d=-p[2],x=(640+lens*p[0]/d)*scale-s.x,y=(view.horizon-lens*(p[1]-eye)/d)*scale-s.y;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)}
      return x1>-2&&x0<s.w+2&&y1>-2&&y0<s.h+2
    }
    return {...s,port:[0,0,w,h],clip:[0,0,w,h],list:s.pieces.filter(inside)}
  })
  const map=data.above??=await above(aboveCorners),used=[...new Set(views.flatMap(s=>s.list.map(p=>p.skin)))]
  for(const [n,one] of b.views.entries()){
    const [jx,jy]=shifts[n]
    for(const s of views){
      const sx=2*lens*scale/s.w,sy=2*lens*scale/s.h
      const cx=2*(640*scale-s.x-jx)/s.w-1,cy=2*(view.horizon*scale-s.y-jy)/s.h-1,a=-(eyeFar+eyeNear)/(eyeFar-eyeNear),c=-2*eyeFar*eyeNear/(eyeFar-eyeNear)
      // x/w = sx*x/-z + cx, y/w = -sy*(y-eye)/-z + cy
      s.onto=new Float32Array([sx,0,0,0, 0,-sy,0,0, -cx,-cy,a,-1, 0,sy*eye,c,0])
    }
    const open=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,one.frame);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,one.frame)
    gl.viewport(0,0,w,h)
    gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    // First the distances alone, then the materials only where they are seen.
    open();gl.depthFunc(gl.LESS);gl.colorMask(false,false,false,false)
    for(const s of views){gl.viewport(...s.port);gl.scissor(...s.clip);use(shade,{onto:s.onto});rows();for(const p of s.list)piece(p)}
    await breathe()
    for(const skin of used){
      open();gl.colorMask(true,true,true,true);gl.depthFunc(gl.LEQUAL);gl.depthMask(false)
      for(const s of views){
        const list=s.list.filter(p=>p.skin===skin)
        if(!list.length)continue
        gl.viewport(...s.port);gl.scissor(...s.clip)
        use(material(skin),{onto:s.onto,scale,above:map.id,aboveOnto:map.onto,aboveTexel:map.texel,made:0,...options.ways})
        rows()
        for(const p of list){if(material(skin).at.made)gl.uniform1f(material(skin).at.made.at,p.made);piece(p)}
      }
      await breathe()
    }
    gl.depthMask(true);gl.disable(gl.SCISSOR_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER,b.first);gl.viewport(0,0,w,h)
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
    use(adding,{faces:one.faces,away:one.away,tone:b.tone,shine:b.shine})
    cover()
    await breathe()
  }
  // Slices of the distance that hold anything, with the part of the picture that they fill.
  const slices=[]
  const depths=new Float32Array(w*h),probe=frame([b.views[0].away])
  gl.readPixels(0,0,w,h,gl.RED,gl.FLOAT,depths)
  gl.deleteFramebuffer(probe)
  const steps=80,boxes=Array.from({length:steps},()=>null),level=d=>max(0,min(steps-1,floor(depthOf(d)*steps)))
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    const d=depths[y*w+x]
    if(d<=0)continue
    const k=level(d),o=boxes[k]??=[x,y,x,y]
    if(x<o[0])o[0]=x;if(y<o[1])o[1]=y;if(x>o[2])o[2]=x;if(y>o[3])o[3]=y
  }
  for(let k=0;k<steps;k++){
    if(!boxes[k])continue
    const last=slices.at(-1),from=near*(far/near)**(k/steps),to=near*(far/near)**((k+1)/steps)
    // One map for places up to twice as far as the nearest: a texel is then about as large as a pixel.
    if(last&&to/last.from<2.1){last.to=to;last.box=[min(last.box[0],boxes[k][0]),min(last.box[1],boxes[k][1]),max(last.box[2],boxes[k][2]),max(last.box[3],boxes[k][3])]}
    else slices.push({from,to,box:boxes[k]})
  }
  for(const one of slices){
    if(one===slices.at(-1))one.to=max(one.to,1e5)
    one.corners=[]
    for(const d of [one.from*.985,min(one.to,far*1.2)*1.015])for(const x of [one.box[0]-4,one.box[2]+5])for(const y of [one.box[1]-4,one.box[3]+5])
      one.corners.push([((x+left)/scale-640)*d/lens,eye+(view.horizon-(y+top)/scale)*d/lens,-d])
  }
  const lit=async (way,n,target,only,mask)=>{
    for(const slice of slices){
      const map=castFrom(way,slice.corners),one=b.views[n%samples]
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h)
      gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
      if(mask!==undefined)gl.colorMask(mask===0,mask===1,mask===2,mask===3)
      use(beam,{faces:one.faces,away:one.away,tile:[left,top,...shifts[n%samples]],scale,map:shadowMap,onto:map.onto,slice:[slice.from,slice.to,map.texel,only?1:0],way})
      cover()
      gl.colorMask(true,true,true,true)
      await breathe()
    }
  }
  // The sky: directions spread evenly over the half above the horizon.
  let begun=performance.now()
  if(!options.lightOnly)for(let i=0;i<skies;i++){
    const y=(i+.5)/skies,r=sqrt(1-y*y),a=i*PI*(3-sqrt(5))
    await lit([cos(a)*r,y,sin(a)*r],i,b.skyFrame,false)
  }
  console.log('  sky',Math.round(performance.now()-begun),'ms,',slices.length,'slices')
  begun=performance.now()
  // Sun and moon, each a small round face.
  for(const [k,station] of options.stations.entries()){
    if(station[1]<=.004||options.lightOnly)continue
    const side=unit(cross([0,1,0],station)),up=cross(station,side)
    for(let n=0;n<samples;n++){
      const [p,q]=even(n+1,.37,.11),r=.0062*sqrt(p),a=q*2*PI
      await lit(unit(add(add(station,side,r*cos(a)),up,r*sin(a))),n,b.sunFrames[k>>2],true,k&3)
    }
  }
  console.log('  sun and moon',Math.round(performance.now()-begun),'ms')
  begun=performance.now()
  // Lamps. The parts of the picture that the reach of a lamp covers are enough.
  const reachParts=(at,reach)=>{
    if(!plate.pieces.some(one=>nearTo(one,at,reach)))return null
    if(-at[2]-reach<2)return -at[2]+reach>1?[[0,0,w,h]]:null
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
    for(let i=0;i<8;i++){const p=[0,1,2].map(k=>at[k]+(i>>k&1?reach:-reach)),d=-p[2],x=(640+lens*p[0]/d)*scale-left,y=(view.horizon-lens*(p[1]-eye)/d)*scale-top;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)}
    x0=max(0,floor(x0));y0=max(0,floor(y0));x1=min(w,ceil(x1));y1=min(h,ceil(y1))
    return x1>x0&&y1>y0?[[x0,y0,x1-x0,y1-y0]]:null
  }
  const shineOn=(n,parts,values,target=b.lampFrame,kind=pool)=>{
    const one=b.views[n]
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h)
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
    gl.enable(gl.SCISSOR_TEST)
    use(kind,{faces:one.faces,away:one.away,tile:[left,top,...shifts[n]],scale,map:lampMap,wall:[0,1,0],...values})
    for(const part of parts){gl.scissor(...part);cover()}
    gl.disable(gl.SCISSOR_TEST)
  }
  // The four circuits of the fir have sums of their own. On the fir itself every bulb counts, on all else some dozen groups.
  const strings=options.wide
  for(const lamp of [...options.lightOnly?[]:options.lamps,...strings]){
    const part=reachParts(lamp.at,lamp.reach+(lamp.points?lamp.spread??1.5:0))
    if(!part?.length)continue
    // Lanterns close to a wall throw sharp shadows of their bars: they are looked at from every sample point.
    const looks=lamp.looks??(lamp.kind==='lantern'?samples*2:lampLooks)
    for(let k=0;k<looks;k++){
      const [p,q]=even(k+1,.21,.43).map(v=>v-.5),r=even(k+1,.77,.09)[0]-.5
      const at=lamp.points?lamp.points[k%lamp.points.length]:add(lamp.at,[p,q,r],lamp.spread*(lamp.kind==='lantern'?1.9:1.2))
      castLamp(at,lamp.reach)
      // Many looks take turns with the sample points, few looks serve several of them.
      for(let n=k%samples;n<samples;n+=looks){shineOn(n,part,{lamp:at,colour:lamp.circuit===undefined?[...lamp.light,0]:[0,1,2,3].map(c=>c===lamp.circuit?lamp.light:0),shape:[lamp.reach,lamp.size,lamp.wall?1:lamp.kind==='lantern'?-.28:0,1/max(samples,looks)],wall:lamp.wall??[0,1,0]},lamp.circuit===undefined?b.lampFrame:b.treeFrame);await breathe()}
    }
  }
  // Light thrown back once by what the lamps reach.
  if(!options.lightOnly)for(const [i,one] of options.echoes.entries()){
    const part=reachParts(one.at,one.reach)
    if(!part?.length)continue
    castLamp(one.at,one.reach)
    shineOn(i%samples,part,{lamp:one.at,colour:[...one.light,0],shape:[one.reach,.7,1,1],wall:one.wall})
    await breathe()
  }
  console.log('  lamps',Math.round(performance.now()-begun),'ms')
  // Out of the card and to the disk.
  const maps=['tone','form','glow','far',...b.suns.map((_,n)=>'sun-'+'abcdefgh'[n])].map((name,kind)=>[kind,name])
  if(strings.length&&data.name!=='far')maps.push([20,'light'])
  for(const [kind,name] of maps){
    if(options.lightOnly&&name!=='light')continue
    gl.bindFramebuffer(gl.FRAMEBUFFER,b.outFrame);gl.viewport(0,0,w,h)
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
    use(finish,{sumTone:b.sums.tone,sumForm:b.sums.form,sumShine:b.sums.shine,sumSky:b.sums.sky,sumLamps:b.sums.lamps,sumTree:b.sums.tree,sumSun:b.suns[max(0,min(b.suns.length-1,kind-4))],kind,samples})
    cover()
    const bytes=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
    await fetch('/save?'+new URLSearchParams({name:data.name+'-'+name,x:left,y:top,w,h}),{method:'POST',body:bytes})
    await breathe()
  }
}
let aboveMap=null
async function above(corner){
  const size=mapSize
  aboveMap??={id:texture('depth',size,size,true)}
  aboveMap.frame??=frame([],aboveMap.id)
  const map=along([0,1,0],corner,size)
  gl.bindFramebuffer(gl.FRAMEBUFFER,aboveMap.frame);gl.viewport(0,0,size,size)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  drawShadow(map.onto,map.hits)
  await breathe()
  return {...map,id:aboveMap.id}
}

// ---- Lamps of the models -> lamps of the pictures
// Light that the surroundings of a lamp throw back: some small walls that shine by themselves.
async function echo(lamp,many){
  gl.bindFramebuffer(gl.FRAMEBUFFER,seenFrame)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND)
  gl.viewport(0,0,eyeSize*3,eyeSize*2);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const names=Object.keys(skins)
  for(let n=0;n<6;n++){
    gl.viewport(n%3*eyeSize,floor(n/3)*eyeSize,eyeSize,eyeSize)
    const onto=lookMatrix(lamp.at,n,lamp.reach)
    rows()
    for(const plate of scene)for(const one of plate.pieces)if(casts(one)&&nearTo(one,lamp.at,lamp.reach)&&before(one,lamp.at,n)){
      use(seen,{onto,lamp:lamp.at,skin:names.indexOf(one.skin)+1})
      piece(one)
    }
  }
  const a=new Float32Array(eyeSize*eyeSize*24),c=new Float32Array(eyeSize*eyeSize*24)
  gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,eyeSize*3,eyeSize*2,gl.RGBA,gl.FLOAT,a)
  gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(0,0,eyeSize*3,eyeSize*2,gl.RGBA,gl.FLOAT,c)
  gl.readBuffer(gl.COLOR_ATTACHMENT0)
  // Only things that are large enough throw light back that anybody notices.
  const large=new Set(['limestone','trim','rubble','snow','ground','oak','copper','statue'])
  const list=[]
  let all=0
  for(let i=0;i<eyeSize*eyeSize*6;i++){
    const skin=a[i*4+3]
    if(skin<.5||!large.has(names[Math.round(skin)-1]))continue
    const x=(i%eyeSize+.5)/eyeSize*2-1,y=((floor(i/(eyeSize*3))%eyeSize)+.5)/eyeSize*2-1
    // The part of the round view that this pixel covers.
    const part=4*wide*wide/(eyeSize*eyeSize)/(1+(x*x+y*y)*wide*wide)**1.5
    const at=[a[i*4],a[i*4+1],a[i*4+2]],d=hypot(...add(at,lamp.at,-1)),edge=max(0,1-(d/lamp.reach)**4)**2
    const colour=mean[names[Math.round(skin)-1]].map((v,k)=>v*lamp.light[k]*part*edge/PI),power=colour[0]+colour[1]+colour[2]
    if(power<=0||!Number.isFinite(power))continue
    all+=power
    list.push({at,wall:[c[i*4],c[i*4+1],c[i*4+2]],colour,power})
  }
  if(!list.length)return []
  const out=[],step=all/many
  let sum=step*.5
  for(const one of list){
    sum+=one.power
    while(sum>=step){
      sum-=step
      out.push({at:add(one.at,one.wall,.06),wall:one.wall,light:one.colour.map(v=>v/one.power*step),reach:max(1.5,min(9,sqrt(max(...one.colour)/one.power*step/.003)))})
    }
  }
  await breathe()
  return out
}

globalThis.render=async function(options){
  const load=async name=>{try{return await import(name)}catch(error){console.log(name,'cannot be used:',error.message);return null}}
  const castleFile=options.castle&&await load(options.castle),firFile=options.fir&&await load(options.fir)
  const castle=castleFile?.castle(THREE)??{},fir=firFile?.fir(THREE)??{}
  // The fir is drawn at run time, see src/modules/fir.js. Here it only throws its shadow and its light.
  const single=Boolean(fir.boughs?.length)
  const roots={far:[castle.far],middle:[castle.middle],fir:single?[fir.trunk,fir.star.group,...fir.boughs.map(one=>one.group)]:[fir.fir],front:[castle.front]}
  const plates={}
  for(const [n,[name,list]] of Object.entries(roots).entries()){plates[name]=await gather(list,n*7919+11);if(name==='fir')for(const p of plates[name].pieces)if(p.skin==='glass')p.made=2}
  scene=Object.values(plates).filter(one=>one.pieces.length)
  for(const [name,one] of Object.entries(plates))console.log(name,one.pieces.length,'pieces,',Math.round(one.triangles),'triangles',one.pieces.length?JSON.stringify([one.low,one.high].map(v=>v.map(x=>+x.toFixed(1)))):'')
  await announce([...new Set(scene.flatMap(plate=>plate.pieces.map(p=>p.skin)))])
  const lightFile=await load('../../src/modules/light.js')
  const stations=lightFile?.stations??Array.from({length:12},(_,n)=>n<9?unit([sin((n-4)*.35)*.9,.12+.2*sin((n+.5)/9*PI),.6]):unit([(n-10)*.5,.4,-1]))
  // power: the light in one metre, radius: size of the source. It reaches as far as anybody can see it.
  // A window shines out of its glass, everywhere: points spread over the panes that belong to the lamp.
  function sheet(at,radius,name){
    const near=[],limit=radius*1.35+.3
    for(const {place,index} of plates[name]?.glass??[])for(let i=0;i<index.length;i+=3){
      const [a,b,c]=[0,1,2].map(j=>{const v=index[i+j]*3;return [place[v],place[v+1],place[v+2]]})
      const mid=[0,1,2].map(k=>(a[k]+b[k]+c[k])/3)
      if(hypot(mid[0]-at[0],mid[1]-at[1],mid[2]-at[2])>limit)continue
      const n=cross(add(b,a,-1),add(c,a,-1)),size=hypot(...n)
      if(size>1e-9)near.push({corner:[a,b,c],mid,n:n.map(v=>v/size),size})
    }
    if(!near.length)return null
    // The way out: towards the viewer's side of the panes nearest to the lamp.
    near.sort((a,b)=>hypot(...add(a.mid,at,-1))-hypot(...add(b.mid,at,-1)))
    const wall=near[0].n,side=unit(cross([0,1,0],wall)),up=cross(wall,side)
    let own=near.filter(one=>abs(dot(one.n,wall))>.8&&abs(dot(add(one.mid,near[0].mid,-1),wall))<.3)
    if(dot(wall,add([0,eye,0],at,-1))<0)for(let k=0;k<3;k++)wall[k]*=-1
    // Its neighbours have a lamp of their own: only what hangs together, over the bars, counts.
    for(const way of [side,up]){
      const spans=own.map(one=>{const v=one.corner.map(p=>dot(add(p,at,-1),way));return {one,low:min(...v),high:max(...v)}}).sort((a,b)=>a.low-b.low),groups=[]
      for(const s of spans){const last=groups.at(-1);if(last&&s.low<last.high+.32){last.high=max(last.high,s.high);last.list.push(s.one)}else groups.push({low:s.low,high:s.high,list:[s.one]})}
      own=groups.sort((a,b)=>max(a.low,-a.high,0)-max(b.low,-b.high,0))[0].list
    }
    const row=one=>floor(dot(one.mid,up)/.35)
    own.sort((a,b)=>row(a)-row(b)||dot(a.mid,side)-dot(b.mid,side))
    const all=own.reduce((sum,one)=>sum+one.size,0),few=options.samples
    let looks=max(4,min(48,ceil(radius*grainAt(at)/6)))
    if(looks>few)looks=ceil(looks/few)*few
    const points=[]
    let sum=0,k=0
    for(const one of own){
      sum+=one.size
      while(k<looks&&(k+.5)/looks*all<=sum){
        let [p,q]=even(k+1,.31,.57)
        if(p+q>1){p=1-p;q=1-q}
        const [a,b,c]=one.corner
        points.push(add(add(add(a,add(b,a,-1),p),add(c,a,-1),q),wall,.03));k++
      }
    }
    if(!points.length)return null
    const middle=[0,1,2].map(j=>points.reduce((s,p)=>s+p[j],0)/points.length)
    return {at:middle,points,looks:points.length,wall,spread:max(...points.map(p=>hypot(...add(p,middle,-1))))}
  }
  // The flame burns in the middle of its lantern: the glass round it says where that is.
  for(const one of castle.lamps??[])if(one.kind==='lantern'){
    const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9]
    for(const {place} of plates[one.plate]?.glass??[])for(let i=0;i<place.length;i+=3)if(hypot(place[i]-one.at[0],place[i+1]-one.at[1],place[i+2]-one.at[2])<.5)for(let k=0;k<3;k++){low[k]=min(low[k],place[i+k]);high[k]=max(high[k],place[i+k])}
    const middle=low.map((v,k)=>(v+high[k])/2)
    if(low[0]<high[0]&&max(high[0]-low[0],high[2]-low[2])<.8){const off=hypot(...add(middle,one.at,-1));if(off>.04)console.log('lantern moved',off.toFixed(2),'m into its glass');one.at=middle}
  }
  // Pixels of the whole picture for one metre at a place.
  const grainAt=at=>lens*options.size[0]/view.width/max(2,-at[2])
  const tint=options.bulbTint??[1,.58,.24]
  const reachOf=light=>max(2.5,min(26,sqrt(max(...light)/.008)))
  const lamps=(castle.lamps??[]).map(one=>{const light=one.colour.map(v=>v*one.power*(one.kind==='window'?1.9:one.kind==='lantern'?1.15:1.3));return {at:one.at,light,reach:reachOf(light),size:max(.42,min(one.radius,1)),spread:min(one.radius,2.6),kind:one.kind,...one.kind==='inside'?{looks:options.lampLooks*2}:null,...one.kind==='window'?sheet(one.at,one.radius,one.plate):null}})
  console.log(lamps.filter(one=>one.kind==='window').length,'windows,',lamps.filter(one=>one.wall).length,'with their panes')
  // The lanterns on the strings hang still here; lights.js lets them swing and plates.frag adds the difference.
  // Place and light as there.
  for(const {from,to,sag,count} of castle.strings??[])for(let i=0;i<count;i++){
    const t=(i+.5)/count,at=[0,1,2].map(k=>from[k]+(to[k]-from[k])*t),light=[1,.6,.25].map(v=>v*2.3)
    at[1]-=sag*4*t*(1-t)+.4
    lamps.push({at,light,reach:reachOf(light),size:.42,spread:.2,kind:'string',looks:options.lampLooks*2})
  }
  // Bulbs of the fir shine together in groups.
  const bulbs=single?[]:fir.bulbs??[],groups=new Map()
  for(const b of bulbs){const key=[floor(b[0]/2.2),floor(b[1]/2),floor(b[2]/2.2)].join();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b)}
  for(const list of groups.values()){
    const at=[0,1,2].map(k=>list.reduce((s,b)=>s+b[k],0)/list.length),points=list.sort((a,b)=>(a[0]*7.13+a[1]*3.77)%1-(b[0]*7.13+b[1]*3.77)%1).map(b=>b.slice(0,3))
    lamps.push({at,points,light:tint.map(v=>v*list.length*(options.bulbPower??.05)),reach:3.2,size:.09,kind:'bulbs'})
  }
  // The four circuits, one channel of light for each, without colour. A glass bulb is as strong as four fairy lights.
  const powers={fairy:.0115,glass:.045},each=single?fir.bulbs.map(b=>({at:[...b.at],circuit:b.circuit,power:(powers[b.kind]??.02)*(options.bulbPower??1)})):[]
  function strands(cell,rest){
    const groups=new Map()
    for(const b of each){const key=b.circuit+' '+cell(b.at).join();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b)}
    return [...groups.values()].map(list=>{
      const mixed=p=>(p[0]*7.13+p[1]*3.77+99)%1
      const at=[0,1,2].map(k=>list.reduce((s,b)=>s+b.at[k],0)/list.length),points=list.map(b=>b.at).sort((a,b)=>mixed(a)-mixed(b))
      return {at,points,circuit:list[0].circuit,light:list.reduce((s,b)=>s+b.power,0),kind:'strand',spread:max(...points.map(p=>hypot(...add(p,at,-1)))),...rest,looks:min(rest.looks,points.length)}
    })
  }
  const wide=strands(p=>[floor(min(p[1],11.9)/3),floor((Math.atan2(p[0]+6.5,p[2]+24)/PI+1.17)*1.5)],{reach:46,size:.35,looks:options.lampLooks*4})
  // The brass flake on the top gets the light of the garland below it, the dial that of the lamps in the tower.
  if(!single&&fir.fir)lamps.push({at:[-6.27,14.75,-23.2],light:tint.map(v=>v*.34),reach:2.4,size:.3,spread:.5,kind:'star'})
  if(castle.clock){const {at,normal}=castle.clock;lamps.push({at:add(add(at,normal,2.4),[0,-1,0],2.6),light:tint.map(v=>v*1.5),reach:7,size:.6,spread:.8,kind:'dial'})}
  const echoes=[]
  for(const lamp of lamps)echoes.push(...await echo(lamp,lamp.kind==='bulbs'?2:options.echo??10))
  console.log(lamps.length,'lamps,',bulbs.length,'bulbs,',echoes.length,'echoes')
  const [width,height]=options.size,scale=width/view.width
  const trails=(castle.trails??options.trails??[]).slice(0,32),flat=new Float32Array(128),tread=new Float32Array(128)
  trails.forEach((one,i)=>{flat.set(one.line,i*4);tread.set([one.from??0,one.people??1,one.back?1:0,one.worn??0],i*4)})
  const shining=(castle.lamps??[]).filter(one=>one.kind!=='inside'||one.plate==='far'),windows=new Float32Array(640)
  shining.slice(0,160).forEach((one,i)=>windows.set([...one.at,one.radius],i*4))
  const settings={lightOnly:options.light==='only',wide,samples:options.samples,skies:options.skies,lampLooks:options.lampLooks,stations,lamps,echoes,ways:{trails:flat,tread,ways:trails.length,panes:min(160,shining.length),windows}}
  for(const name of options.plates){
    const plate=plates[name]
    if(!plate.pieces.length){console.log(name,'is empty');continue}
    // The part of the picture that the plate fills.
    let box=[1e9,1e9,-1e9,-1e9]
    for(const one of plate.pieces)for(let i=0;i<8;i++){
      const p=[0,1,2].map(k=>(i>>k&1?one.high:one.low)[k]),d=max(-p[2],eyeNear),x=(640+lens*p[0]/d)*scale,y=(view.horizon-lens*(p[1]-eye)/d)*scale
      box=[min(box[0],x),min(box[1],y),max(box[2],x),max(box[3],y)]
    }
    box=[max(0,floor(box[0])-2),max(0,floor(box[1])-2),min(width,ceil(box[2])+2),min(height,ceil(box[3])+2)]
    if(options.crop){const [x,y,w,h]=options.crop.map(v=>Math.round(v*scale));box=[max(box[0],x),max(box[1],y),min(box[2],x+w),min(box[3],y+h)]}
    const w=box[2]-box[0],h=box[3]-box[1]
    if(w<=0||h<=0){console.log(name,'is not in sight');continue}
    const [tw,th]=options.tile,columns=ceil(w/tw),lines=ceil(h/th)
    // Only what can be seen needs to know the snow that falls on it.
    const shown={low:[...plate.low],high:[...plate.high]}
    for(let j=0;j<lines;j++)for(let i=0;i<columns;i++){
      const one=[box[0]+i*tw,box[1]+j*th,min(tw,w-i*tw),min(th,h-j*th)],begun=performance.now()
      prepare(tw,th,options.samples,ceil(stations.length/4))
      console.log(name,'tile',j*columns+i+1,'of',columns*lines,one.join())
      await tile(plate,one,scale,settings,{name,shown})
      console.log('  done in',Math.round((performance.now()-begun)/1000),'s')
    }
  }
  let air=null
  if(options.air){
    scene=['far','middle','front'].map(name=>plates[name]).filter(one=>one.pieces.length)
    air=await airOf(options.air,stations,[...lamps,...echoes.map(one=>({...one,size:.7,spread:0}))],4)
  }
  const error=gl.getError()
  if(error)throw new Error('WebGL error '+error)
  return {air,lamps:(castle.lamps??[]),strings:castle.strings??[],clock:castle.clock??null,bulbs,
    points:{lamps:(castle.lamps??[]).map(one=>project(...one.at)),bulbs:bulbs.map(b=>project(b[0],b[1],b[2]))}}
}
