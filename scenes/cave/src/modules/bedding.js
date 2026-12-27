import * as T from '../../../../build/libs/three/three.module.min.js'
import {surface} from './surface.js'
import {drapes,layer,hem,tube,join} from '../assets/models/cloth.js'
import cloth from '../assets/models/cloth-bed.bin'
import plaidColour from '../assets/textures/cloth-plaid.webp'
import plaidNormal from '../assets/textures/cloth-plaid-normal.webp'
import linenColour from '../assets/textures/cloth-linen.webp'
import linenNormal from '../assets/textures/cloth-linen-normal.webp'
import crumple from '../assets/textures/cloth-crumple.webp'

// Sheet, pillows and blanket came to rest in build/cloth/bed.cjs. They use the frame of the bed:
// x from the foot to the head, y up, z from the near side to the far side (see bed.js).
const at=[-.446,-4.585],yaw=2.945
const sett=.184,weave=.16,piece=.85       // metres that one tile of plaid, linen and crumple covers

export async function bedding(world){
  const [map,normalMap,flax,flaxNormal,creases]=await Promise.all([world.texture(plaidColour,{repeat:true}),
    world.texture(plaidNormal,{color:false,repeat:true}),world.texture(linenColour,{repeat:true}),
    world.texture(linenNormal,{color:false,repeat:true}),world.texture(crumple,{color:false,repeat:true})])
  // Wool: loose hairs catch the light at a low angle, the nap is worn in patches.
  const wool=(soft,rate)=>surface({map,normalMap,normalScale:new T.Vector2(soft,soft),roughness:.96,specularIntensity:.25,
    sheen:1,sheenColor:new T.Color(.12,.075,.06),sheenRoughness:.55,shape:{
      uniforms:{creases:{value:creases}},fpars:'uniform sampler2D creases;',
      colour:`float worn=texture2D(creases,vMapUv*.19+.3).b;
float dust=texture2D(creases,vMapUv*.071).b;
diffuseColor.rgb*=.80+.42*worn;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vec3(1.1,1.,.85),.05+.16*dust);`,
      bump:`normal=normalize(normal+tbn*vec3((texture2D(creases,vMapUv*${rate}).rg-.5)*.5,0.));`}})
  // Washed linen: creased, yellowed and stained. tint: colour of the clean cloth, spots: of the stains.
  const linen=(tint,spots,much,depth)=>surface({map:flax,normalMap:flaxNormal,normalScale:new T.Vector2(.7,.7),roughness:.92,specularIntensity:.3,
    sheen:.5,sheenColor:new T.Color(.10,.095,.085),sheenRoughness:.7,shape:{
      uniforms:{creases:{value:creases},clean:{value:new T.Color(tint)},spots:{value:new T.Color(spots)}},
      fpars:'uniform sampler2D creases;uniform vec3 clean,spots;vec3 crease;',
      colour:`vec2 sheetAt=vMapUv*${(weave/piece).toFixed(5)};
crease=texture2D(creases,sheetAt).rgb;
float stain=texture2D(creases,sheetAt*.47+.21).b*.65+crease.b*.35;
diffuseColor.rgb*=mix(clean,spots,smoothstep(.30,.78,stain)*${much.toFixed(2)});
// Dirt sits in the folds.
diffuseColor.rgb*=1.-.35*smoothstep(.10,.32,length(crease.rg-.5));`,
      bump:`normal=normalize(normal+tbn*vec3((crease.rg-.5)*${depth.toFixed(2)}+(texture2D(creases,sheetAt*2.7+.4).rg-.5)*${(depth*.45).toFixed(2)},0.));`}})
  const blanketTop=wool(1,.21),plaidCase=wool(.7,.26)
  const lining=linen(0xc3b4aa,0x9f7b70,.75,4.4),cover=linen(0xaea39c,0x83766f,.6,2.6),cases=linen(0xc3b4aa,0xa0776d,.9,3.4)

  const [blanket,sheet,near,far,plaid]=drapes(cloth)
  const object=new T.Group()
  object.position.set(at[0],0,at[1])
  object.rotation.y=yaw
  const half=.013,step=.0125
  let shown=-1
  function build(mesh){
    const s=mesh?1:2
    const add=(material,...parts)=>{
      const m=new T.Mesh(join(parts),material)
      m.castShadow=m.receiveShadow=true
      object.add(m)
    }
    // Lines of the plaid run along the hems; the last orange line lies 4 cm above the near hem.
    const checks=(k,r)=>[(k*step+.05)/sett,(r*step-.038)/sett+.746]
    const own=(k,r)=>[k*step/weave,r*step/weave]
    // The plaid is folded over the end of the lining like a binding.
    const bound=k=>k>=blanket.cols-3
    add(blanketTop,layer(blanket,0,{s,uv:checks,out:half,face:1}),layer(blanket,0,{s,uv:checks,out:-half,face:-1,keep:bound}),hem(blanket,{s,uv:checks,half,step}))
    add(lining,layer(blanket,0,{s,uv:own,out:-half,face:-1,keep:k=>!bound(k)}))
    add(cover,layer(sheet,0,{s,uv:(k,r)=>[k*.0115/weave+.3,r*.0115/weave],face:1}),mattress())
    for(const [i,p] of [near,far].entries()){
      const uv=o=>(k,r)=>[k*.0088/weave+o*2.3+i*1.7,r*.0088/weave+o]
      add(cases,layer(p,0,{s,uv:uv(0),face:0}),layer(p,1,{s,uv:uv(1),face:0}),tube(p,.0032,s,uv(0)))
    }
    const check=o=>(k,r)=>[k*.0088/sett+.62,r*.0088/sett+.16+o*.3]
    add(plaidCase,layer(plaid,0,{s,uv:check(0),face:0}),layer(plaid,1,{s,uv:check(1),face:0}),tube(plaid,.0028,s,check(0)))
  }
  // The body of the mattress under sheet and blanket.
  function mattress(){
    const g=new T.BoxGeometry(2.17,.27,1.44,1,1,1)
    g.translate(1.215,.452,.803)
    return g
  }
  return {object,refine({mesh}){
    const level=mesh?1:0
    if(level===shown)return
    shown=level
    for(const old of object.children.slice()){old.geometry.dispose();object.remove(old)}
    build(level)
  }}
}
