import * as T from '../../../../build/libs/three/three.module.min.js'
import {pass} from './shared.js'
import {lamp} from './light.js'
import {water} from './medium.js'
import {seaField} from './sea-field.js'
import {tile} from './sea-waves.js'
import vertex from '../shaders/caustic.vert'
import fragment from '../shaders/caustic.frag'
import screen from '../shaders/screen.vert'
import gather from '../shaders/caustic.gather.frag'

// The light that the waves throw on the sand. A net of beams goes through the surface, every one is
// refracted by the wave it meets, and where the meshes shrink the light is brighter by as much.
const rim=.16
export function caustics(renderer,waves){
  const options={depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping}
  const thrown=new T.WebGLRenderTarget(512,512,{...options,type:T.HalfFloatType,format:T.RedFormat})
  const map=new T.WebGLRenderTarget(512,512,{...options,type:T.UnsignedInt101111Type,format:T.RGBFormat})
  const shift={value:new T.Vector2()},under={value:new T.Vector3()},deep={value:6}
  const beams=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,defines:{TILE:tile.toFixed(2),RIM:rim.toFixed(3)},
    uniforms:{waveMap:{value:waves.map},down:under,deep,size:{value:512}}}))
  beams.frustumCulled=false
  const finish=new T.ShaderMaterial({vertexShader:screen,fragmentShader:gather,depthTest:false,depthWrite:false,uniforms:{thrown:{value:thrown.texture},shift,blur:{value:.003}}})
  const eye=new T.OrthographicCamera(),clear=new T.Color()
  const field=seaField.uniforms
  return {
    refine(size,net){
      thrown.setSize(size,size)
      map.setSize(size,size)
      beams.material.uniforms.size.value=size
      field.causticSize.value.x=1/tile
      field.causticSize.value.y=tile/size
      const n=Math.round(net*(1+2*rim)),points=new Float32Array((n+1)*(n+1)*3),corners=new Uint32Array(n*n*6)
      for(let j=0,k=0,c=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
        points[k*3]=i/n;points[k*3+1]=j/n
        if(i<n&&j<n){
          // Diagonals in turn, so that no direction is preferred.
          const [a,b,d,e]=[k,k+1,k+n+1,k+n+2]
          corners.set((i+j)%2?[a,b,d,b,e,d]:[a,b,e,a,e,d],c)
          c+=6
        }
      }
      beams.geometry.dispose()
      beams.geometry=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(points,3)).setIndex(new T.BufferAttribute(corners,1))
    },
    draw(){
      const {x,y,z}=lamp.uniforms.toLamp.value,flat=Math.hypot(x,z)||1,low=Math.max(y,.2),wide=Math.sqrt(1-low*low)/flat
      // A lamp right at the horizon would shine on the backs of the waves only.
      under.value.set(-x*wide,-low,-z*wide)
      deep.value=water.seaLevel.value-.2
      field.causticSize.value.w=deep.value
      // Red is bent less than blue: the net has coloured rims away from the lamp.
      const {x:a,y:b,z:c}=lamp.uniforms.toLight.value
      shift.value.set(a/b,c/b).multiplyScalar(deep.value*.0035/tile)
      // Half a degree of sun is some centimetres of blur down on the sand.
      finish.uniforms.blur.value=deep.value/b*.0048/tile
      const before=renderer.getClearColor(clear).getHex(),alpha=renderer.getClearAlpha()
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(thrown)
      renderer.render(beams,eye)
      renderer.setClearColor(before,alpha)
      pass(renderer,finish,map)
      field.causticMap.value=map.texture
    },
    dispose(){
      field.causticMap.value=null
      thrown.dispose();map.dispose();beams.geometry.dispose();beams.material.dispose();finish.dispose()
    }
  }
}
