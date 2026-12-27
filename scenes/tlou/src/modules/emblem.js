import * as T from '../../../../build/libs/three/three.module.min.js'
import {surface,solid} from './surface.js'
import {pixels} from './pixels.js'
import skin from '../shaders/wall.glsl'
import paint from '../assets/textures/emblem-paint.webp'

// The sign of the Fireflies: a thin coat of pale paint over the plaster, sprayed through a
// stencil, with runs below it. The map holds the thickness of the paint and, in its lower half,
// how well it still covers the wall; frame as in build/textures/wall.py: left, bottom, width, height.
const frame=[1.012,.222,.556,.48], lift=.0003

export async function emblem(world,wall){
  const map=await world.texture(paint,{color:false})
  map.format=T.RedFormat
  const {width,height}=map.image
  const uniforms={...wall,paint:{value:map},paintPart:{value:new T.Vector4(...frame)},paintTexel:{value:new T.Vector2(1/width,2/height)}}
  const material=surface({transparent:true,depthWrite:false,roughness:.62},{uniforms,
    fragmentHead:skin+`
      uniform sampler2D paint;
      uniform vec4 paintPart;
      uniform vec2 paintTexel;
      const float thick=.002;
      // The finer level of the map: the paint is all hairlines.
      float body(vec2 st){return texture2D(paint,vec2(st.x,.5+.5*clamp(st.y,.001,.999)),-.5).r;}
    `,
    color:`vec2 st=(site.xy-paintPart.xy)/paintPart.zw;
      float coat=texture2D(paint,vec2(st.x,.5*clamp(st.y,.001,.999)),-.8).r;
      // Thin paint lets the wall through, thick paint is only brighter.
      float cover=min(1.,coat*1.6);
      if(cover<.01)discard;
      Plaster at=plaster(site.xy);
      diffuseColor=vec4(vec3(.82,.84,.72)*max(.625,coat),cover);`,
    relief:`// The slope across the whole pixel, or small screens would show black dots at the edges of the flakes.
      vec2 wide=max(paintTexel,fwidth(st));
      vec2 edge=vec2(body(st+vec2(wide.x,0.)),body(st+vec2(0.,wide.y)))-body(st);
      vec3 facet=normalize(vec3(-at.slope*.85-grit(site.xy).xy*.12-edge*thick/(paintPart.zw*wide),1.));
      normal=normalize((viewMatrix*vec4(facet,0.)).xyz);`,
    shade:'outgoingLight-=reflectedLight.indirectDiffuse*(1.-reached(at,facet));'})
  const object=solid(new T.BufferGeometry(),material)
  object.castShadow=false
  object.renderOrder=-1
  object.position.z=lift
  // Cells of the sign with any paint in them.
  const columns=64,rows=56,small=pixels(map.image,columns*4,rows*8),wet=new Uint8Array(columns*rows)
  for(let i=0;i<16*columns*rows;i++)
    if(small[4*i]>8)wet[Math.floor(i/(16*columns))*columns+Math.floor(i%(4*columns)/4)]=1
  // The paint lies on the triangles of the wall itself, so it bends into every crack.
  function follow(geometry){
    const {position,normal}=geometry.attributes,index=geometry.index.array,kept=[]
    for(let i=0;i<index.length;i+=3){
      let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9
      for(let k=i;k<i+3;k++){
        const u=(position.getX(index[k])-frame[0])/frame[2]*columns,v=(1-(position.getY(index[k])-frame[1])/frame[3])*rows
        u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)
      }
      let found=false
      for(let v=Math.max(0,Math.floor(v0));v<=Math.min(rows-1,v1)&&!found;v++)
        for(let u=Math.max(0,Math.floor(u0));u<=Math.min(columns-1,u1)&&!found;u++)found=!!wet[v*columns+u]
      if(found)kept.push(index[i],index[i+1],index[i+2])
    }
    object.geometry.dispose()
    object.geometry=new T.BufferGeometry().setAttribute('position',position).setAttribute('normal',normal).setIndex(kept)
  }
  return {object,follow}
}
