import * as T from '../../../../build/libs/three/three.module.min.js'
import {material,pass} from './shared.js'
import {simple} from './detail.js'
import {view} from './layout.js'
import {random} from './noise.js'
import {lamp} from './light.js'
import {seaField} from './sea-field.js'
import {waves,tile,fine,steep} from './sea-waves.js'
import {caustics} from './sea-caustics.js'
import vertex from '../shaders/sea.vert'
import fragment from '../shaders/sea.frag'

// size: points across the tiles of waves, map: of the net of light, net: its beams across the tile
const levels={low:{size:128,map:256,net:128},medium:{size:256,map:384,net:176},high:{size:256,map:512,net:256},ultra:{size:256,map:640,net:320}}

// Puffs of cloud that repeat, 0..1: smooth noise of several sizes.
function puffs(size=256){
  const sum=new Float32Array(size*size)
  for(let cells=4,weight=.5,seed=5;cells<=128;cells*=2,weight*=.52,seed++){
    const rand=random(seed),grid=Float32Array.from({length:cells*cells},rand),wide=size/cells
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=Math.floor(x/wide),j=Math.floor(y/wide),a=x/wide-i,b=y/wide-j,u=a*a*(3-2*a),v=b*b*(3-2*b)
      const p=grid[j*cells+i],q=grid[j*cells+(i+1)%cells],r=grid[(j+1)%cells*cells+i],s=grid[(j+1)%cells*cells+(i+1)%cells]
      sum[y*size+x]+=weight*(p+(q-p)*u+(r-p)*v+(p-q-r+s)*u*v)
    }
  }
  // As a share of the points below: a cover of 30% hides 30% of the sky.
  const sorted=Float32Array.from(sum).sort(),bytes=new Uint8Array(size*size)
  for(let i=0;i<sum.length;i++){
    let low=0,high=sorted.length
    while(low<high){const m=low+high>>1;if(sorted[m]<sum[i])low=m+1;else high=m}
    bytes[i]=Math.round(low/sorted.length*255)
  }
  const map=new T.DataTexture(bytes,size,size,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}
// The surface of the sea from below and the open water behind everything: one sheet behind the reef, every
// pixel follows its ray up to the waves and on into the sky or back down to the reef.
export function sea({renderer,settings,light}){
  const surface=waves(renderer),net=caustics(renderer,surface),clouds=puffs()
  const uniforms={unproject:{value:new T.Matrix4()},waveMap:{value:surface.map},cloudMap:{value:clouds},cloudWay:{value:new T.Vector3()},cloudShare:lamp.uniforms.cloudCover,sunWay:lamp.uniforms.toSun,
    // Tiles per metre and variance of the slopes, for waves and ripples.
    waveSize:{value:new T.Vector4(1/tile,1/fine,steep[0]**2,steep[1]**2)}}
  const look=easy=>material({vertex,fragment,depthWrite:false,uniforms,defines:easy?{EASY:1}:{}})
  const both=[look(false),look(true)],object=new T.Mesh(new T.PlaneGeometry(2,2),both[0])
  object.frustumCulled=false
  // After everything solid: hidden pixels cost nothing.
  object.renderOrder=5
  object.onBeforeRender=(renderer,scene,camera)=>{uniforms.unproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)}
  let time=0
  return {object,
    refine({name}){
      const easy=name==='low'||simple(settings,'water'),{size,map,net:beams}=levels[easy?'low':name]
      object.material=both[easy?1:0]
      surface.refine(size)
      net.refine(map,beams)
    },
    resize(w,h){seaField.uniforms.causticSize.value.z=view.height*Math.min(1,16/9*h/w)/h},
    step(t){time=t},
    seek(t){time=t},
    draw(){
      surface.set(time,settings.waves/100)
      uniforms.cloudWay.value.set(time*.0011%1,time*.0006%1,light.now.hidden||0)
      pass(renderer,surface.sum,surface.target)
      net.draw()
    },
    dispose(){
      surface.dispose();net.dispose();clouds.dispose();object.geometry.dispose()
      for(const one of both)one.dispose()
    }}
}
