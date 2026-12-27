import * as T from '../../../../build/libs/three/three.module.min.js'
import {surface} from './surface.js'
import {channels,noise} from '../assets/models/joinery.js'
import film from '../assets/textures/glass-film.webp'
import marks from '../assets/textures/glass-marks.webp'
import color from '../shaders/glass.frag'
import head from '../shaders/glass.glsl'

export const thickness=.002
const bite=.0065,cells=8
// Two panes are broken where the vine has come in. What still sits in the putty, as outlines in
// shares of the pane, counterclockwise from the lower left corner.
const shards={
  3:[[-.03,.10],[.035,.12],[.08,.21],[.17,.25],[.23,.335],[.37,.36],[.46,.32],[.60,.355],[.72,.33],[.80,.25],[.90,.235],[.955,.15],[1.03,.12],[1.03,1.03],[-.03,1.03]],
  7:[[-.03,-.03],[1.03,-.03],[1.03,1.03],[.94,1.03],[.905,.93],[.83,.86],[.79,.77],[.69,.74],[.60,.765],[.51,.84],[.47,.94],[.40,1.03],[-.03,1.03]]
}
// One sheet of old drawn glass for each [left,right,bottom,top] of the sash, column by column.
// The visible part of the glass is given; the sheet goes on into the rebate.
function sheets(openings,z){
  const position=[],normal=[],uv=[],rim=[],cut=[],index=[]
  openings.forEach(([left,right,bottom,top],pane)=>{
    const column=Math.floor(pane/3),row=pane%3,w=right-left+2*bite,h=top-bottom+2*bite
    // A pane never lies quite flat in the putty, and old glass is wavy.
    function vertex(x,y,lean,back,side){
      const bulge=(x,y)=>.0007*noise(x*7+pane*9,y*5)+.006*noise(lean*3.1,.5)*(x-(left+right)/2)+.006*noise(lean*5.7,.9)*(y-(bottom+top)/2)
      const e=.004,n=side??new T.Vector3((bulge(x-e,y)-bulge(x+e,y))/(2*e),(bulge(x,y-e)-bulge(x,y+e))/(2*e),1).normalize()
      position.push(x,y,z+bulge(x,y)-back)
      normal.push(n.x,n.y,n.z)
      uv.push((column+(x-left+bite)/w)/3,(row+(y-bottom+bite)/h)/3)
      rim.push(x-left,right-x,y-bottom,top-y)
      cut.push(side?1:0)
      return position.length/3-1
    }
    if(!shards[pane]){
      const base=position.length/3
      for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){
        vertex(left-bite+w*i/cells,bottom-bite+h*j/cells,pane,0)
        if(i<cells&&j<cells){const p=base+j*(cells+1)+i,q=p+cells+1;index.push(p,p+1,q+1,p,q+1,q)}
      }
      return
    }
    const place=shards[pane].map(([x,y])=>new T.Vector2(left+(right-left)*x,bottom+(top-bottom)*y))
    const face=place.map(p=>vertex(p.x,p.y,pane,0))
    for(const t of T.ShapeUtils.triangulateShape(place,[]))index.push(...t.map(i=>face[i]))
    // The broken edge catches the light through its whole thickness.
    place.forEach((p,i)=>{
      const q=place[(i+1)%place.length],side=new T.Vector3(q.y-p.y,p.x-q.x,0).normalize()
      const [a,b,c,d]=[[p,0],[p,thickness],[q,0],[q,thickness]].map(([v,back])=>vertex(v.x,v.y,pane,back,side))
      index.push(a,b,d,a,d,c)
    })
  })
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['rim',rim,4],['cut',cut,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  return g.setIndex(index)
}
export async function glazing(openings,z){
  const dirt=await channels([film,marks],T.ClampToEdgeWrapping)
  dirt.flipY=true
  const material=surface({color:0xffffff,roughness:.9,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true},{
    uniforms:{dirt:{value:dirt}},
    head:'varying vec2 st;varying vec4 border;varying float edge;',
    vertexHead:'attribute vec4 rim;attribute float cut;',
    position:'st=uv;border=rim;edge=cut;',
    fragmentHead:head,
    color,
    thin:'vec3(.85)',
    shade:'finish(outgoingLight,diffuseColor.a,site,facing,skyTint);'
  })
  const mesh=new T.Mesh(sheets(openings,z),material)
  mesh.receiveShadow=true
  // The panes come first among the transparent things: cloth and dust are nearer, the garden is painted before.
  mesh.renderOrder=-1
  return mesh
}
