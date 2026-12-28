import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,pass} from './shared.js'
import {breakerField} from './breaker.js'
import crest from '../shaders/breaker.crest.frag'
import mending from '../shaders/breaker.mend.frag'
import form from '../shaders/breaker.form.frag'
import vertex from '../shaders/breaker.vert'

// The surface of every breaking wave, a strip that rides with its crest. A pass works out each of its points
// once, then the mesh reads places and normals from there.
// The points along a section: so many steps up to a mark of the library, more of them near the lip and the hollow.
const steps=[[.36,8],[.4,3],[.52,8],[.6,6],[.7,6],[.8,5],[.86,3],[1,5]],crests=6
const rows=[0]
for(const [to,n] of steps){const from=rows[rows.length-1];for(let i=1;i<=n;i++)rows.push(from+(to-from)*i/n)}
const row=u=>rows.findIndex(one=>one>u-1e-6)
const marks='const int ROWS='+rows.length+',ROW_CREST='+row(.4)+',ROW_TIP='+row(.6)+';\n'
const along='const float along['+rows.length+']=float[]('+rows.map(u=>u.toFixed(4)).join(',')+');\n'
// Points along the shore. The strips are as wide as the picture at this distance.
const levels={eco:200,high:280,ultra:330},widest=33

// Every column stands on its own, with its left and its right side: x column, y row, z 0 left, 1 right, 2 more for a splash.
function net(columns,n,kind,count){
  const wide=2*(columns-1),place=new Float32Array(wide*n*3),index=new Uint32Array((columns-1)*(n-1)*6)
  for(let r=0,i=0;r<n;r++)for(let c=0;c<wide;c++,i+=3)place.set([c>>1,r,kind+(c&1)],i)
  for(let r=n-2,i=0;r>=0;r--)for(let c=0;c<columns-1;c++,i+=6){
    const a=r*wide+2*c
    index.set([a,a+wide,a+1,a+1,a+wide,a+wide+1],i)
  }
  const strip=new T.InstancedBufferGeometry()
  strip.setAttribute('position',new T.BufferAttribute(place,3))
  strip.setIndex(new T.BufferAttribute(index,1))
  strip.instanceCount=count
  return strip
}

export function breakers({renderer,uniforms,head,fragment}){
  const spots={value:null},inner={value:null},waves={value:null},line=uniforms.breakerLine
  const own={...uniforms,...breakerField.uniforms}
  const flat={vertex:'void main(){gl_Position=vec4(position.xy,0.,1.);}',glslVersion:T.GLSL3,depthTest:false,depthWrite:false}
  const {breakerLine:_,...before}=own // what a pass writes it must not read
  const trace=material({...flat,fragment:head+crest,uniforms:before})
  const found={value:null},mend=material({...flat,fragment:mending,uniforms:{breakerFound:found}})
  const lay=material({...flat,fragment:head+breakerField.glsl+marks+along+form,uniforms:own})
  const look=material({side:T.DoubleSide,vertex:head+marks+along+vertex,fragment:'#define BREAKER\n'+fragment,
    uniforms:{...own,breakerSpots:spots,breakerInner:inner,breakerWaves:waves},
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const object=new T.Mesh(new T.InstancedBufferGeometry(),look)
  const curtain=new T.Mesh(new T.InstancedBufferGeometry(),look)
  object.frustumCulled=curtain.frustumCulled=false
  object.renderOrder=6
  curtain.renderOrder=7
  object.name='breakers'
  object.add(curtain)
  const map=(width,height,count)=>new T.WebGLRenderTarget(width,height,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,count})
  let target,raw,lines
  return {object,
    refine(name){
      const columns=levels[name],n=rows.length
      if(target?.width===columns)return
      target?.dispose()
      raw?.dispose()
      lines?.dispose();
      [raw,lines]=[0,1].map(()=>map(columns,4*crests,1))
      found.value=raw.texture
      target=map(columns,2*n*crests,3)
      line.value=lines.texture;
      [spots.value,inner.value,waves.value]=target.textures
      // From the trough up over the lip to the back: what lies behind the lip is drawn before it.
      object.geometry.dispose()
      object.geometry=net(columns,n,0,2*crests)
      curtain.geometry.dispose()
      curtain.geometry=net(columns,13,2,crests)
    },
    // left, right: sides of the picture as slopes.
    draw(left,right,time){
      own.breakerSpan.value.set(left*widest,right*widest,target.width,time)
      pass(renderer,trace,raw)
      pass(renderer,mend,lines)
      pass(renderer,lay,target)
    },
    dispose(){for(const one of [target,raw,lines,object.geometry,curtain.geometry,trace,mend,lay,look])one?.dispose()}}
}
