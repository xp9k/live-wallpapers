import * as T from '../../../../../build/libs/three/three.module.min.js'
import {surface} from '../../modules/surface.js'
import bytes from './cave.bin'
import colourUrl from '../textures/rock-colour.webp'
import kindUrl from '../textures/rock-kind.webp'
import reliefUrl from '../textures/rock-relief.webp'
import tilesUrl from '../textures/rock-tiles.webp'
import slopesUrl from '../textures/rock-slopes.webp'

// The body of the cave, made by build/cave/shell.py.
let opened
export function body(){return opened??=open()}
async function open(){
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),size=new Uint32Array(raw,0,1)[0]
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size))),start=4+size
  const kinds={Uint16:Uint16Array,Uint8:Uint8Array,Uint32:Uint32Array}
  const ready={}
  // Stored one coordinate after the other, points and corners as steps from the last one.
  const part=name=>ready[name]??=(()=>{
    const [kind,at,count]=head.parts[name],a=new kinds[kind](raw,start+at,count),last=name.slice(-1)
    if(last==='S')return a
    const w=last==='Z'?1:3,n=count/w,out=new kinds[kind](count)
    for(let k=0;k<w;k++)for(let i=0,v=0;i<n;i++){v+=a[k*n+i];out[i*w+k]=v;v=out[i*w+k]}
    return out
  })()
  // Points were stored in a box of 18 m, a quarter of a millimetre apart.
  const points=name=>{
    const a=part(name),out=new Float32Array(a.length)
    for(let i=0;i<a.length;i++)out[i]=a[i]/65535*head.span+head.low[i%3]
    return out
  }
  const {cols,rows}=head,z=part('gridZ')
  const far=(c,r)=>z[Math.max(0,Math.min(rows-1,r))*cols+Math.max(0,Math.min(cols-1,c))]/65535*10+2.5
  // The rock behind a pixel of the reference picture.
  const behind=(u,v,out=new T.Vector3())=>{
    const d=far(Math.round((u+9)/head.step),Math.round((v+9)/head.step))
    return out.set((u-1360)/1848*d,1.57-(v-728)/1848*d,-d)
  }
  return {head,part,points,cols,rows,far,behind}
}
export function solid(position,index,seen){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setAttribute('seen',new T.BufferAttribute(seen,1,true))
  g.setIndex(new T.BufferAttribute(index,1))
  g.computeVertexNormals()
  return g
}

// Four square tiles stacked in one picture become the layers of one texture.
async function layers(url,colour,anisotropy){
  const image=new Image()
  image.src=url
  await image.decode()
  const n=image.width,count=image.height/n,canvas=document.createElement('canvas')
  canvas.width=n;canvas.height=image.height
  const pen=canvas.getContext('2d',{willReadFrequently:true})
  pen.drawImage(image,0,0)
  const map=new T.DataArrayTexture(new Uint8Array(pen.getImageData(0,0,n,image.height).data.buffer),n,n,count)
  if(colour)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=anisotropy
  map.needsUpdate=true
  return map
}

// The rock. What the eye sees takes its large colours from the reference picture without its
// light; close detail, everything unseen and every steep side comes from four tiled materials:
// 0 limestone, 1 flowstone, 2 trodden soil with stones, 3 moss.
const made=new WeakMap()
export function rock(world){
  if(!made.has(world))made.set(world,(async()=>{
    const sharp=Math.min(8,world.renderer.capabilities.getMaxAnisotropy())
    const [rockColour,rockKind,rockRelief,tileMap,slopeMap]=await Promise.all([world.texture(colourUrl),world.texture(kindUrl,{color:false}),
      world.texture(reliefUrl,{color:false}),layers(tilesUrl,true,sharp),layers(slopesUrl,false,sharp)])
    const uniforms=Object.fromEntries(Object.entries({rockColour,rockKind,rockRelief,tileMap,slopeMap}).map(([k,value])=>[k,{value}]))
    return surface({roughness:.9,shape:{uniforms,
      pars:`attribute float seen;
varying vec3 rockAt,rockN;
varying float rockSeen;`,
      normal:`#ifdef USE_INSTANCING
rockN=mat3(modelMatrix)*(mat3(instanceMatrix)*objectNormal);
#else
rockN=mat3(modelMatrix)*objectNormal;
#endif`,
      position:`#ifdef USE_INSTANCING
rockAt=(modelMatrix*(instanceMatrix*vec4(transformed,1.))).xyz;
#else
rockAt=(modelMatrix*vec4(transformed,1.)).xyz;
#endif
rockSeen=seen;`,
      fpars:`uniform sampler2D rockColour,rockKind,rockRelief;
uniform highp sampler2DArray tileMap,slopeMap;
varying vec3 rockAt,rockN;
varying float rockSeen;
vec3 rockSlope;
float rockRough,rockShine;
// Dry, porous stone hardly mirrors; wet stone does. The material reads this in place of its uniform.
#define specularIntensity rockShine
void tiledOne(ivec3 k,float part,float layer,float scale,vec3 p,vec3 dx,vec3 dy,inout vec3 tint,inout vec3 slope,inout float high){
  vec2 s=vec2(scale,-scale),at=vec2(p[k.y],p[k.z])*s+float(k.x)*vec2(.37,.61);
  vec2 gx=vec2(dx[k.y],dx[k.z])*s,gy=vec2(dy[k.y],dy[k.z])*s;
  tint+=part*textureGrad(tileMap,vec3(at,layer),gx,gy).rgb;
  vec3 c=textureGrad(slopeMap,vec3(at,layer),gx,gy).rgb;
  vec3 g=vec3(0.);g[k.y]=c.r*2.-1.;g[k.z]=c.g*2.-1.;
  slope+=part*g;high+=part*c.b;
}
// One tile seen along two of the three axes; dx and dy are the steps to the next pixels.
void tiled(float layer,float scale,vec3 n,vec3 p,vec3 dx,vec3 dy,out vec3 tint,out vec3 slope,out float high){
  vec3 a=abs(n);
  // The two axes that the surface faces most.
  ivec3 first=a.x>a.y&&a.x>a.z?ivec3(0,2,1):a.y>a.z?ivec3(1,0,2):ivec3(2,0,1);
  ivec3 last=a.x<a.y&&a.x<a.z?ivec3(0,2,1):a.y<a.z?ivec3(1,0,2):ivec3(2,0,1);
  ivec3 middle=ivec3(3-first.x-last.x);
  middle=middle.x==0?ivec3(0,2,1):middle.x==1?ivec3(1,0,2):ivec3(2,0,1);
  vec2 w=vec2(a[first.x],a[middle.x]);
  w=clamp((w-.5773)/(1.-.5773),0.,1.);
  w=w*w+vec2(1e-4,0.);w/=w.x+w.y;
  tint=vec3(0.);slope=vec3(0.);high=0.;
  tiledOne(first,w.x,layer,scale,p,dx,dy,tint,slope,high);
  tiledOne(middle,w.y,layer,scale,p,dx,dy,tint,slope,high);
}
// Slow swellings of space, 0..1.
float swelling(vec3 p){
  p+=.9*sin(p.yzx*1.3+vec3(1.,4.,2.));
  return .5+.25*sin(p.x*1.1+p.z*.7)+.25*sin(p.y*1.7-p.z*.9+sin(p.x*2.1));
}`,
      colour:`{
  vec3 n=normalize(rockN),way=rockAt-vec3(0.,1.57,0.),dx=dFdx(rockAt),dy=dFdy(rockAt);
  float face=dot(n,-normalize(way)),deep=max(.3,-way.z);
  vec2 st=vec2((1360.+1848.*way.x/deep)/2720.,1.-(728.-1848.*way.y/deep)/1530.);
  // 1 seen by the eye, about .5 behind the furniture, 0 outside the picture.
  float inside=way.z<-1.?smoothstep(.2,.45,rockSeen):0.,known=inside*smoothstep(.55,.95,rockSeen);
  vec3 kind=texture2D(rockKind,st).rgb;
  float trust=known*kind.b*smoothstep(-.02,.05,face);
  // Broad changes of the stone, from the same tiles far enlarged.
  vec3 broad=textureLod(tileMap,vec3(rockAt.xz*.11+rockAt.y*.07,0.),4.).rgb/.214;
  float swell=swelling(rockAt);
  float level=smoothstep(.55,.85,n.y)*smoothstep(.34,.14,rockAt.y+.12*swell);
  float drip=mix(smoothstep(.78,.9,swell)*.45,kind.g,inside);
  float green=mix(smoothstep(.55,.95,swelling(rockAt*1.7+4.))*smoothstep(-.1,.75,n.y)*.8*(1.-level*.75),kind.r,inside);
  drip+=.30*(swelling(rockAt*7.)-.5);
  float layer=level>.5?2.:drip>.5?1.:0.,scale=layer==2.?.407:layer==1.?.62:.49;
  vec3 tint,slope;float high;
  tiled(layer,scale,n,rockAt,dx,dy,tint,slope,high);
  tint/=.214;
  float wetness=layer==1.?.75:.15*drip;
  vec3 plain=layer==2.?vec3(.165,.136,.106):layer==1.?vec3(.215,.165,.110):mix(vec3(.166,.150,.118),vec3(.190,.142,.086),smoothstep(-.05,-.65,n.y+.5*swell-.25));
  vec3 picture=texture2D(rockColour,st).rgb;
  plain=mix(plain,picture,inside)*tint*mix(vec3(1.),broad,.7*(1.-inside))*mix(.72,1.12,high);
  // The picture has the details already. Tiles laid in space would be drawn out to threads on steep
  // rock, so its finest grain comes from a tile laid over the picture.
  vec2 laid=st*vec2(2720.,1530.)/1450.;
  vec3 grain=texture(tileMap,vec3(laid,0.)).rgb/.214,cut=texture(slopeMap,vec3(laid,0.)).rgb;
  vec3 own=picture*mix(vec3(1.),grain,mix(.6,.24,kind.b)*(1.-.6*kind.g));
  float lay=known*smoothstep(-.02,.05,face)*(layer==2.?smoothstep(.15,.7,kind.b):1.);
  // Finer than the picture, for large screens.
  vec2 near=st*vec2(2720.,1530.)/390.+.37;
  vec3 dust=texture(tileMap,vec3(near,0.)).rgb/.214,nick=texture(slopeMap,vec3(near,0.)).rgb;
  own*=mix(vec3(1.),dust,.30*(1.-.6*kind.g));
  slope=mix(slope,vec3(cut.rg*2.-1.+.6*(nick.rg*2.-1.),0.)*.75*(1.-.7*kind.g),lay);
  diffuseColor.rgb=mix(plain,own,lay);
  rockRough=layer==1.?.38-.14*high:.93-.12*high;
  rockRough=mix(rockRough,.27,known*kind.g*.8*step(layer,1.5));
  rockSlope=slope*(layer==1.?.40:layer==2.?.55:.55);
  // Moss grows out of the hollows of the stone.
  float moss=smoothstep(.0,.35,green*1.5-.35-.45*high);
  if(moss>.02){
    vec3 t2,s2;float h2;
    tiled(3.,1.9,n,rockAt,dx,dy,t2,s2,h2);
    vec3 leaf=t2*vec3(1.5,.85,1.9)*mix(.55,1.2,h2);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(leaf,diffuseColor.rgb,trust*.30),moss);
    rockSlope=mix(rockSlope,s2*1.1,moss);
    rockRough=mix(rockRough,1.,moss);
  }
  rockShine=mix(.16,1.,layer==1.?.85:layer==2.?.05:known*kind.g)*(1.-moss)*mix(1.,.10,smoothstep(3.1,3.9,rockAt.y));
  // Slopes of the finest relief that the picture shows.
  vec2 r=texture2D(rockRelief,st).rg*2.-1.;
  rockSlope+=vec3(r,0.)*trust*(1.05-.45*kind.g);
}`,
      rough:'roughnessFactor=rockRough;',
      bump:`{
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  n=normalize(n-(rockSlope-n*dot(n,rockSlope)));
  normal=normalize((viewMatrix*vec4(n,0.)).xyz);
}`}})
  })())
  return made.get(world)
}
