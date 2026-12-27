import * as T from '../../../../build/libs/three/three.module.min.js'
import {lamp} from './light.js'

// Shadows of the reef in the beam of the lamp: one map over everything near.
const box={x:[-8.5,8.5],y:[-.3,5],s:[-.5,17.5]}
export const shadowField={uniforms:{shadowMap:{value:null},shadowMatrix:{value:new T.Matrix4()},shadowPixel:{value:1/2048}},glsl:`
uniform sampler2DShadow shadowMap;
uniform mat4 shadowMatrix;
uniform float shadowPixel;
// Share of the beam that reaches p, 0..1. n: normal, keeps a surface from shading itself.
float shade(vec3 p,vec3 n){
  vec3 q=(shadowMatrix*vec4(p+n*.022,1.)).xyz;
  vec2 rim=smoothstep(vec2(0.),vec2(.04),q.xy)*smoothstep(vec2(1.),vec2(.96),q.xy);
  if(rim.x*rim.y<=0.||q.z>=1.)return 1.;
  float a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 d=vec2(cos(a),sin(a))*shadowPixel*2.1;
  float sum=texture(shadowMap,vec3(q.xy+d*.45,q.z))+texture(shadowMap,vec3(q.xy-d,q.z))
    +texture(shadowMap,vec3(q.xy+vec2(-d.y,d.x),q.z))+texture(shadowMap,vec3(q.xy+vec2(d.y,-d.x)*.8,q.z));
  return mix(1.,sum*.25,rim.x*rim.y);
}
// Coarser and cheaper, for the water between the things.
float shadeSoft(vec3 p){
  vec3 q=(shadowMatrix*vec4(p,1.)).xyz;
  if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
  return texture(shadowMap,q);
}
`}
const sizes={low:1024,medium:1536,high:2048,ultra:3072}
export function shadows(renderer,scene){
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,60),casters=[],to=new T.Matrix4(),point=new T.Vector3(),way=new T.Vector3()
  camera.layers.set(1)
  camera.matrixAutoUpdate=true
  let map,every=1,count=0
  // A mesh throws a shadow with a material that only puts it into place (see castMaterial in shared.js).
  function cast(mesh,material){mesh.layers.enable(1);casters.push([mesh,material])}
  function refine({name},simple){
    const size=simple?1024:sizes[name]
    every=simple||name==='low'?4:name==='medium'?3:2
    count=0
    if(map?.width===size)return
    map?.dispose()
    const depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
    depthTexture.compareFunction=T.LessEqualCompare
    depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
    map=new T.WebGLRenderTarget(size,size,{depthTexture})
    shadowField.uniforms.shadowMap.value=depthTexture
    shadowField.uniforms.shadowPixel.value=1/size
  }
  function render(target,eye){
    const own=casters.map(([mesh,material])=>{const old=mesh.material;mesh.material=material;return old})
    renderer.setRenderTarget(target)
    renderer.render(scene,eye)
    casters.forEach(([mesh],i)=>{mesh.material=own[i]})
  }
  // now: at once, after a jump in time.
  function draw(now){
    if(!now&&count++%every)return
    way.copy(lamp.uniforms.toLight.value)
    camera.up.set(0,0,-1)
    camera.position.set(0,2,-8).addScaledVector(way,25)
    camera.lookAt(0,2,-8)
    camera.updateMatrixWorld()
    let [l,r,b,t,n,f]=[1e9,-1e9,1e9,-1e9,1e9,-1e9]
    for(const x of box.x)for(const y of box.y)for(const s of box.s){
      point.set(x,y,-s).applyMatrix4(camera.matrixWorldInverse)
      l=Math.min(l,point.x);r=Math.max(r,point.x);b=Math.min(b,point.y);t=Math.max(t,point.y);n=Math.min(n,-point.z);f=Math.max(f,-point.z)
    }
    Object.assign(camera,{left:l,right:r,bottom:b,top:t,near:n,far:f})
    camera.updateProjectionMatrix()
    to.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
    render(map,camera)
    shadowField.uniforms.shadowMatrix.value.copy(to).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
  }
  return {cast,refine,draw,render,casters,dispose(){map?.dispose()}}
}
