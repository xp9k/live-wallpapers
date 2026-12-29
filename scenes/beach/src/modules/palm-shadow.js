import * as T from '../../../../build/libs/three/three.module.min.js'
import {lamp} from './light.js'
import {shore} from './layout.js'
import {tall,stem} from './palm-shape.js'

// The shadow of the palm for everything it can fall on. The map looks along the lamp and holds
// the palm alone: r tells where the light is stopped, g how deep in metres. Its mips average
// both, so one look tells how much of a wide lamp is hidden and from how far.
const none=new T.DataTexture(new Uint8Array(4),1,1)
none.needsUpdate=true
const [side,,back]=stem(tall),number=v=>v.toFixed(3)
export const palmShadow={
  uniforms:{palmDepth:{value:none},palmToMap:{value:new T.Matrix4()},palmMap:{value:new T.Vector4(1,.01,0,1)}},
  glsl:`
uniform sampler2D palmDepth;
uniform mat4 palmToMap; // world to place on the map, 0..1, and depth in metres
uniform vec4 palmMap;   // texels in a metre, width of the lamp as a slope, depth of the middle of the crown
const vec3 palmCrown=vec3(${number(side-.3)},${number(tall+.4)},${number(back)}); // its middle, from the foot
const vec2 palmTaps[8]=vec2[](vec2(.25,0.),vec2(-.319,.292),vec2(.049,-.557),vec2(.402,.524),vec2(-.738,-.13),vec2(.7,-.445),vec2(-.234,.871),vec2(-.446,-.859));
// Share of the lamp that passes the crown and the trunk on its way to a point, 0..1.
float palmLight(vec3 p){
  if(weather.x>=1.)return 1.;
  p.y=palmGround(p,toLamp);
  vec3 c=(palmToMap*vec4(p,1.)).xyz;
  vec2 e=abs(c.xy-.5);
  if(max(e.x,e.y)>.5)return 1.;
  // A wide look first: nothing around, or how far away the leaves are that shade this point.
  float reach=max(0.,c.z-palmMap.z)*palmMap.y*palmMap.x;
  vec2 wide=textureLod(palmDepth,c.xy,clamp(log2(reach+8.)+.5,3.5,7.)).rg;
  if(wide.r<.003)return 1.;
  float r=max(.6,.5*(c.z-wide.g/wide.r)*palmMap.y*palmMap.x),lod=max(0.,log2(r)-.4),sum=0.;
  for(int i=0;i<8;i++){
    vec2 s=textureLod(palmDepth,c.xy+palmTaps[i]*r/(palmMap.w*palmMap.x),lod).rg;
    sum+=s.r*smoothstep(.005,.05,c.z-s.g/max(s.r,1e-4));
  }
  return 1.-sum*.125;
}
// Share of the sky that the palm leaves open above a point, 0..1.
float palmOpen(vec3 p){
  vec3 d=p-palmFoot;
  float post=asin(min(1.,.2/max(.2,length(d.xz+vec2(.08*max(0.,d.y),0.)))))/3.1416;
  vec3 up=palmCrown-d;
  float far=dot(up,up);
  return (1.-post)*(1.-.5*min(1.,3.2/far)*max(0.,up.y)/sqrt(far));
}
`}
// The same map for the palm itself: a few looks close together, past the blade that asks.
export const within=`
float palmWithin(vec3 p,vec3 n,float gap){
  if(weather.x>=1.)return 1.;
  vec3 c=(palmToMap*vec4(p+n*gap*.5,1.)).xyz;
  float sum=0.;
  for(int i=0;i<6;i++){
    vec2 s=textureLod(palmDepth,c.xy+palmTaps[i]*.012/palmMap.w,1.).rg;
    sum+=s.r*smoothstep(gap,gap+.05,c.z-s.g/max(s.r,1e-4));
  }
  return 1.-sum/6.;
}
`

// Draws the map. The box around the palm is a little larger than its longest leaf in a storm.
const half=3.75
export function casting(renderer){
  const eye=new T.OrthographicCamera(-half,half,half,-half,0,2*half),middle=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3()
  const {palmDepth,palmToMap,palmMap}=palmShadow.uniforms
  const {palmFoot}=shore.uniforms
  let map
  return {
    resize(size){
      if(map?.width===size)return
      map?.dispose()
      map=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,format:T.RGFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter})
      palmDepth.value=map.texture
    },
    draw(scene){
      const texel=2*half/map.width,to=lamp.uniforms.toLamp.value
      middle.copy(palmFoot.value).add(right.set(side-.25,tall-.15,back/2))
      eye.position.copy(middle).addScaledVector(to,half)
      eye.lookAt(middle)
      eye.updateMatrixWorld()
      // The box moves in whole texels, so that the edges of the shadow do not crawl.
      eye.matrixWorld.extractBasis(right,up,middle)
      const {position:at}=eye,x=at.dot(right),y=at.dot(up)
      at.addScaledVector(right,Math.round(x/texel)*texel-x).addScaledVector(up,Math.round(y/texel)*texel-y)
      eye.updateMatrixWorld()
      palmToMap.value.set(.5/half,0,0,.5, 0,.5/half,0,.5, 0,0,-1,0, 0,0,0,1).multiply(eye.matrixWorldInverse)
      // The sun is half a degree wide, the haze around it makes it wider when it is low.
      palmMap.value.set(1/texel,.0105+.02*Math.exp(-Math.max(0,to.y)*9),half,2*half)
      renderer.setRenderTarget(map)
      renderer.render(scene,eye)
    },
    dispose(){map?.dispose();palmDepth.value=none}}
}
