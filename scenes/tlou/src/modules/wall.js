import * as T from '../../../../build/libs/three/three.module.min.js'
import {opening} from './layout.js'
import {surface,solid} from './surface.js'
import {emblem} from './emblem.js'
import {pixels} from './pixels.js'
import skin from '../shaders/wall.glsl'
import screen from '../shaders/screen.vert'
import joined from '../shaders/wall.relief.frag'
import leftSlope from '../assets/textures/wall-left-slope.webp'
import leftHeight from '../assets/textures/wall-left-height.webp'
import leftColour from '../assets/textures/wall-left-colour.webp'
import rightSlope from '../assets/textures/wall-right-slope.webp'
import rightHeight from '../assets/textures/wall-right-height.webp'
import rightColour from '../assets/textures/wall-right-colour.webp'
import grain from '../assets/textures/wall-grain.webp'

const thickness=.34, coating=.022, edges=[-1,-1.5,6.5,4.1]
// Parts with their own relief, as in build/textures/wall.py: left, bottom, width, height.
const left=[.87,-.17,.9,1.23], right=[3.5,-.47,.75,1.92]
// The left part is lit by a door behind the viewer, from above, the right one by the floor.
const door=new T.Vector3(-.52,.62,.588), floor=new T.Vector3(3.6,-.9,1.1)

// Splits right triangles where the relief leaves their plane: broken edges get fine triangles,
// smooth paint gets big ones. size is a power of two, the tolerance is in metres.
function relief(heights,size,tolerance){
  const n=size+1,error=new Float32Array(n*n)
  const bend=(i,step)=>Math.abs(heights[i]-(heights[i-step]+heights[i+step])/2)
  for(let s=1;s<size;s*=2){
    const h=s/2,inner=s>1
    for(let y=0;y<n;y+=s)for(let x=(y/s)%2?0:s;x<n;x+=2*s){
      const i=y*n+x
      let e=bend(i,(y/s)%2?s*n:s)
      if(inner){
        if(y&&x)e=Math.max(e,error[i-h*n-h])
        if(y&&x<size)e=Math.max(e,error[i-h*n+h])
        if(y<size&&x)e=Math.max(e,error[i+h*n-h])
        if(y<size&&x<size)e=Math.max(e,error[i+h*n+h])
      }
      error[i]=e
    }
    for(let y=s;y<n;y+=2*s)for(let x=s;x<n;x+=2*s){
      const i=y*n+x
      error[i]=Math.max(bend(i,s*n+((x+y)/s/2%2?s:-s)),error[i-s],error[i+s],error[i-s*n],error[i+s*n])
    }
  }
  const known=new Int32Array(n*n).fill(-1),points=[],index=[]
  const vertex=i=>{
    if(known[i]<0)known[i]=points.push(i%n/size,Math.floor(i/n)/size,heights[i])/3-1
    return known[i]
  }
  const split=(a,b,c,leg)=>{
    const middle=(a+b)/2
    if(leg&&error[middle]>tolerance){
      split(c,a,middle,leg-1)
      split(b,c,middle,leg-1)
    }else index.push(vertex(a),vertex(b),vertex(c))
  }
  const depth=2*Math.log2(size)
  split(0,n*n-1,size,depth)
  split(n*n-1,0,n*size,depth)
  return {points,index}
}
// Fills what is narrower than five points, thin cracks are left to the shader, and rounds
// the steps, or their edges would show the teeth of the grid.
function soften(a,n){
  let b=new Float32Array(a.length)
  const five=pick=>(i,s)=>pick(a[i-2*s],a[i-s],a[i],a[i+s],a[i+2*s])
  for(const next of [five(Math.max),five(Math.min),(i,s)=>(a[i-s]+2*a[i]+a[i+s])/4])for(const step of [1,n]){
    b.set(a)
    for(let i=2*step;i<a.length-2*step;i++)b[i]=next(i,step)
    ;[a,b]=[b,a]
  }
  return a
}
// A part of the wall with real depth. Its border lies in the plane of the wall.
function panel([x,y,width,height],image,size,tolerance){
  const n=size+1,data=pixels(image,n,n)
  const heights=soften(Float32Array.from({length:n*n},(_,i)=>(data[i*4]*.1-20)*.001),n)
  for(let i=0;i<n*n;i++){
    const u=i%n/size,v=Math.floor(i/n)/size
    heights[i]*=Math.min(1,60*Math.min(u,1-u,v,1-v))
  }
  const {points,index}=relief(heights,size,tolerance)
  for(let i=0;i<points.length;i+=3){
    points[i]=x+points[i]*width
    points[i+1]=y+(1-points[i+1])*height
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(points.map((_,i)=>i%3===2?1:0),3))
  g.setIndex(index)
  return g
}
const outline=([x,y,w,h])=>[[x,y],[x,y+h],[x+w,y+h],[x+w,y]].map(p=>new T.Vector2(...p))

// Heights of the fine relief to slopes, both seamless.
function slopes(image){
  const n=image.width,data=pixels(image,n,2*n),out=new Uint8Array(4*n*n)
  for(let layer=0;layer<2;layer++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const at=(u,v)=>data[4*((layer*n+(v+n)%n)*n+(u+n)%n)]
    const i=4*(y*n+x)+2*layer
    out[i]=128+3*(at(x+1,y)-at(x-1,y))
    out[i+1]=128-3*(at(x,y+1)-at(x,y-1))
  }
  const map=new T.DataTexture(out,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// Slopes, height and shade of a part in one texture, so that a pixel of the wall needs a single look at them.
function reliefMap(slope,height,part,lamp){
  const {width,height:rows}=height.image
  const target=new T.WebGLRenderTarget(width,rows,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:height.anisotropy})
  const material=new T.ShaderMaterial({vertexShader:screen,fragmentShader:joined,depthTest:false,
    uniforms:{slopes:{value:slope},heights:{value:height},frame:{value:new T.Vector4(...part)},lamp:{value:lamp}}})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  return {texture:target.texture,draw(renderer){
    renderer.setRenderTarget(target)
    renderer.render(quad,new T.Camera())
    for(const used of [slope,height,material,quad.geometry])used.dispose()
  }}
}

export async function wall(world){
  const object=new T.Group()
  const grey=url=>world.texture(url,{color:false}).then(map=>{map.format=T.RedFormat;return map})
  const [ls,lh,lc,rs,rh,rc,tile]=await Promise.all([grey(leftSlope),grey(leftHeight),world.texture(leftColour),
    grey(rightSlope),grey(rightHeight),world.texture(rightColour),grey(grain)])
  const fine=slopes(tile.image)
  fine.anisotropy=lc.anisotropy
  const reliefs=[reliefMap(ls,lh,left,door.clone().multiplyScalar(50)),reliefMap(rs,rh,right,floor)]
  const uniforms={leftRelief:{value:reliefs[0].texture},leftColour:{value:lc},rightRelief:{value:reliefs[1].texture},rightColour:{value:rc},
    grain:{value:fine},leftPart:{value:new T.Vector4(...left)},rightPart:{value:new T.Vector4(...right)},door:{value:door},ceiling:{value:.4}}
  const coat=surface({},{uniforms,fragmentHead:skin,
    color:`Plaster at=plaster(site.xy);
      float earth=1.-smoothstep(-6.4,-3.6,at.height);
      diffuseColor.rgb=at.colour;`,
    rough:'roughnessFactor=mix(.74,1.,earth);',
    relief:`vec4 small=grit(site.xy);
      vec3 facet=normalize(vec3(-at.slope-mix(small.xy*.32,small.zw*.45,earth),1.));
      normal=normalize((viewMatrix*vec4(facet,0.)).xyz);`,
    shade:'outgoingLight-=reflectedLight.indirectDiffuse*(1.-reached(at,facet));'})

  // The masonry alone keeps the sun out; the plaster in front of it has gaps for the parts with real depth.
  const gap=[opening.left,opening.bottom-.06,opening.right-opening.left,opening.top-opening.bottom+.06]
  const slab=(holes,depth,back,material)=>{
    const shape=new T.Shape(outline(edges))
    shape.holes=holes.map(hole=>new T.Path(outline(hole)))
    return solid(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,back),material,object)
  }
  slab([gap],thickness-coating,-thickness,surface({color:0x8a877c,roughness:.95}))
  const panels=[left,right].map(()=>solid(new T.BufferGeometry(),coat,object))
  const plaster=[slab([gap,left,right],coating,-coating,coat),...panels]
  let ready=false
  for(const mesh of plaster){
    mesh.castShadow=false
    // What hangs in front is drawn first and hides much of the wall.
    mesh.renderOrder=1
    mesh.onBeforeRender=renderer=>{
      if(ready)return
      ready=true
      const target=renderer.getRenderTarget()
      for(const map of reliefs)map.draw(renderer)
      renderer.setRenderTarget(target)
    }
  }
  const sign=await emblem(world,uniforms)
  object.add(sign.object)
  return {object,refine({mesh}){
    const size=[128,256,512][mesh],tolerance=[.0018,.0014,.001][mesh]
    for(const [i,part,map] of [[0,left,lh],[1,right,rh]]){
      panels[i].geometry.dispose()
      panels[i].geometry=panel(part,map.image,size,tolerance)
    }
    sign.follow(panels[0].geometry)
  }}
}
