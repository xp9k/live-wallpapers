import * as T from '../../../../build/libs/three/three.module.min.js'
import {opening,sash,sill,apron,curtains,rod} from './layout.js'
import shadow from '../shaders/shadow.glsl'

// Light that every object shares. The sun or the moon is a directional light of three.js
// with shadows; the window and the light thrown back by the room are computed here.
// All of them are radiance: a white surface shows exactly this value.
export const daylight={
  skyTint:{value:new T.Vector3(1,1,1)},      // radiance of the sky seen through the window
  bounceTint:{value:new T.Vector3()},        // sunlit patch on the floor or on the far wall
  bounceAt:{value:new T.Vector3(4,-.9,1.2)}, // where the sun or the moon draws that patch
  fillTint:{value:new T.Vector3()},          // floor under the window, lit by the sky alone
  ambient:{value:new T.Vector3()},           // light that has met many walls
  doorway:{value:new T.Vector3()},           // cool light from a door behind the viewer
  sillTint:{value:new T.Vector3()},          // sunlit top of the sill
  revealTint:{value:new T.Vector3()},        // sunlit right side of the window
  toLamp:{value:new T.Vector3()},            // direction of the sun or the moon
  pane:{value:new T.Vector4(opening.left,opening.right,opening.bottom,opening.top)},
  lampRight:{value:new T.Vector3()},lampUp:{value:new T.Vector3()},
  shadowDepth:{value:null},penumbra:{value:new T.Vector2()},taps:{value:new T.Vector2(10,16)},
  corners:{value:null},screenPixel:{value:new T.Vector2()} // a: how open a corner of the picture is
}
const n=x=>x.toFixed(4)
const cloth=({top,hem})=>`${n((top[0]+hem[0])/2)},${n((top[1]+hem[1])/2)}`
export const lightField=`
uniform vec3 skyTint,bounceTint,bounceAt,fillTint,ambient,doorway,sillTint,revealTint;
uniform vec4 pane;
vec3 rim(vec3 a,vec3 b){
  float c=clamp(dot(a,b),-.9999,.9999),angle=acos(c);
  return cross(a,b)*(angle/sin(angle));
}
// Share of the view of a surface that the bright part of the open casement fills, 0..1: the
// vines hang before its right end. Behind the casement a point sees the sky itself.
float windowLight(vec3 p,vec3 n){
  const vec3 hinge=vec3(${sash.hinge.map(n)}),out_=vec3(${n(-Math.sin(sash.angle))},0.,${n(-Math.cos(sash.angle))});
  float beyond=dot(p-hinge,out_);
  vec3 q=p-out_*max(0.,beyond+.015);
  float end=pane.y-.34,far=hinge.z-(end-pane.x)*${n(Math.tan(sash.angle))};
  vec3 a=normalize(vec3(pane.x,pane.z,hinge.z)-q),b=normalize(vec3(end,pane.z,far)-q);
  vec3 c=normalize(vec3(end,pane.w,far)-q),d=normalize(vec3(pane.x,pane.w,hinge.z)-q);
  vec3 f=(rim(b,a)+rim(c,b)+rim(d,c)+rim(a,d))/6.28318;
  float size=length(f);
  float inside=max(0.,(.35*size*size+dot(f,n))/(.35*size+1.));
  float outside=.5+.5*dot(n,vec3(0.,.6,-.8));
  // Bars and dusty glass keep a quarter of the light.
  return mix(.75*inside,outside,smoothstep(0.,.14,min(beyond,-.04-p.z)));
}
vec3 patchLight(vec3 tint,vec3 at,vec3 p,vec3 n){
  vec3 way=at-p;
  float near=dot(way,way);
  return tint*(.2+.8*max(0.,dot(n,way)*inversesqrt(near)))/(near+.35);
}
// Furniture at the left of the window keeps the light of the floor from what is above it.
// The front of sill and apron also gets the light that reveal and curtain throw back at the
// right end, but not behind the curtain; its left end lies in the dark.
float corner(vec3 p){
  // On the wall this darkness begins behind the curtain.
  vec2 from=mix(vec2(1.66,1.8),vec2(1.4,1.7),smoothstep(.03,.07,p.z));
  float front=smoothstep(.015,.025,p.z)*(1.-smoothstep(.075,.085,p.z))*(1.-smoothstep(-.006,.004,p.y));
  float side=mix(.72,1.,step(${n(apron.top)},p.y))*(.62+2.1*smoothstep(2.4,3.25,p.x)-1.9*smoothstep(3.22,3.36,p.x));
  return (1.-.6*(smoothstep(from.x,from.y,p.x)-smoothstep(2.1,2.9,p.x)))*mix(1.,side,front);
}
// Light of the room that sill, apron and curtains keep from what is right behind them.
float shelter(vec3 p,vec3 n){
  float open=1.;
  vec2 lip=vec2(${n(sill.front)},${n(sill.bottom)})-p.zy;
  if(lip.x>.001&&lip.y>0.&&p.x>${n(sill.left)}&&p.x<${n(sill.right)}){
    // The nose of the sill keeps a deep soft shadow on the apron, twice as high as it stands out.
    open=mix(.1,1.,lip.y/length(lip*vec2(2.2,1.)))*mix(.45,1.,smoothstep(.8,2.2,lip.y/lip.x));
  }
  lip=vec2(${n(apron.front)},${n(apron.bottom)})-p.zy;
  if(lip.x>.001&&lip.y>0.&&p.x>${n(apron.left)}&&p.x<${n(apron.right)})open*=mix(.2,1.,lip.y/length(lip*vec2(2.,1.)));
  float gap=${n(rod.z)}-p.z;
  if(gap>.02){
    vec4 edge=vec4(${cloth(curtains.left)},${cloth(curtains.right)});
    float blur=.03+.5*gap;
    edge.x+=.13;
    vec4 side=smoothstep(edge-blur,edge+blur,p.xxxx);
    open*=1.-.7*max(0.,n.z)*(side.x-side.y+side.z-side.w)*smoothstep(.02,.06,gap);
  }
  return open;
}
// Doors behind the viewer throw a pale pool with wide edges on the wall at the left and
// light the wall at the right, where the lintel leaves two soft slanting shadows.
float pool(vec3 p,vec3 n){
  vec2 q=p.xy+vec2(.06,-.1)*p.z;
  vec2 k=smoothstep(vec2(.88,-.1),vec2(1.2,.42),q)*(1.-smoothstep(vec2(1.28,.46),vec2(1.8,.92),q));
  return (k.x*k.y+.45*smoothstep(3.3,3.7,q.x)*smoothstep(-.35,.5,q.y))*max(0.,n.z);
}
float lintel(vec3 p){
  float under=p.y-1.+.25*(p.x-3.7),over=under-.34;
  float band=(1.-smoothstep(-.02,.09,under))*smoothstep(-.34,-.03,under)+.8*smoothstep(-.12,.08,over);
  return 1.-.5*band*smoothstep(3.35,3.6,p.x);
}
// The sunny sill lights rails, bars and the leaves above it from below.
float sillLight(vec3 p,vec3 n){
  vec3 way=vec3(clamp(p.x,2.3,3.2),0.,-.05)-p;
  float near=dot(way,way);
  return max(0.,dot(n,way))*max(0.,-way.y)/(near*(near+.06));
}
// The sun on the right side of the window comes back into the room. It is a high warm area
// which lights what faces it: folds, bars, leaves. From beside the window the wall hides it.
vec3 revealLight(vec3 p,vec3 n){
  vec3 way=vec3(3.4,clamp(p.y,.1,1.15),-.14)-p;
  float near=dot(way,way),sight=p.x+way.x*max(0.,p.z)/max(.05,-way.z);
  // Bars and leaves inside the opening stand close to it and see it at a slant.
  float seen=smoothstep(1.84,1.98,sight)*(1.-smoothstep(3.36,3.44,sight))*mix(.03,1.,smoothstep(-.02,.05,p.z))*smoothstep(-.6,-.34,p.z);
  return revealTint*(seen*max(0.,way.x)*max(0.,dot(n,way))/(near*(near+.9)));
}
// Cloth passes most of the light straight on, so it glows where the eye looks through it
// at the window. Used for the sheet of a surface.
float straightLight(vec3 p){
  vec3 way=p-cameraPosition;
  vec2 q=p.xy-way.xy/way.z*(p.z+.1);
  vec4 k=smoothstep(vec4(-.05),vec4(.07),vec4(q-pane.xz,pane.yw-q));
  return .9*k.x*k.y*k.z*k.w*step(.02,p.z);
}
vec3 roomLight(vec3 p,vec3 n){
  vec3 room=(patchLight(bounceTint,bounceAt,p,n)+patchLight(fillTint,vec3(3.4,-.9,1.),p,n))*corner(p)
    +ambient*(.7+.3*n.y)+doorway*pool(p,n);
  return skyTint*vec3(1.,1.,.82)*windowLight(p,n)+sillTint*sillLight(p,n)+revealLight(p,n)+room*shelter(p,n)*lintel(p);
}
`
// MeshStandardMaterial in the light of this room. Every hook is GLSL:
//   head            declarations for both stages, vertexHead / fragmentHead for one
//   normal          changes objectNormal; position: changes transformed (object space)
//   cut             may discard; also used for the shadow
//   color           changes diffuseColor; rough: roughnessFactor; relief: normal (view space)
//   thin            vec3 share of light passing through the sheet (leaves, cloth), 0 by default
//   room            the light of the room on a side of the surface: n=>GLSL for vec3, n is its normal
//   straight        GLSL for the share of the window that is seen straight through the sheet
//   lamp            GLSL for the share of the lamp that arrives; knows map and bias
//   shade           changes vec3 outgoingLight at the end
// In every hook of the fragment stage "site" is the position in the room.
// Returns the material; material.userData.depth is the matching shadow material.
export function surface(parameters,hooks={}){
  const {uniforms={},head='',vertexHead='',fragmentHead='',normal='',position='',cut='',color='',rough='',relief='',thin='',shade='',
    room=n=>`roomLight(site,${n})`,straight='straightLight(site)',
    // Faces turned away from the lamp need no shadow.
    lamp='dot(geometryNormal,directLight.direction)>0.||sheet!=vec3(0.)?lampLight(map,at.xyz+vec3(0.,0.,bias),nonPerturbedNormal):0.'}=hooks
  const place=`
    vec4 located=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      located=instanceMatrix*located;
    #endif
    site=(modelMatrix*located).xyz;`
  function vertex(shader){
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=['varying vec3 site;',head,vertexHead,shader.vertexShader].join('\n')
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+normal)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+position)
      .replace('#include <project_vertex>','#include <project_vertex>\n'+place)
  }
  const material=new T.MeshStandardMaterial({roughness:.8,metalness:0,...parameters})
  const key=[head,vertexHead,fragmentHead,normal,position,cut,color,rough,relief,thin,shade,room('n'),straight,lamp].join('|')
  material.onBeforeCompile=shader=>{
    vertex(shader)
    Object.assign(shader.uniforms,daylight)
    shader.fragmentShader=['varying vec3 site;',head,fragmentHead,shader.fragmentShader].join('\n')
      .replace('#include <common>','#include <common>\n'+lightField)
      .replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
        uniform sampler2D corners;
        uniform vec2 screenPixel;
        ${shadow}
        uniform vec3 toLamp;
        // Into the room the lamp shines through the hole in the wall alone.
        float hole(float z){
          float way=site.z-z,soft=.003+.03*way;
          if(way<=0.)return 1.;
          vec2 q=site.xy-toLamp.xy/toLamp.z*way;
          // The plaster stands out a little at the right edge.
          vec4 k=smoothstep(vec4(-soft),vec4(soft),vec4(q-pane.xz+vec2(0.,.02),pane.yw-q-vec2(.05*step(0.,z),0.)));
          return k.x*k.y*k.z*k.w;
        }
        float lampLight(sampler2D map,vec3 at,vec3 n){
          float open=hole(0.)*hole(${n(opening.back)});
          return open<.004?0.:open*softShadow(map,at,tiltOf(inverseTransformDirection(n,viewMatrix),toLamp),step(site.z,-.3));
        }
        // The same for a point that is not on a surface with this normal.
        float lampLight(sampler2D map,vec3 at){return lampLight(map,at,(viewMatrix*vec4(toLamp,0.)).xyz);}
        #define getShadow(map,size,strength,bias,radius,at) (${lamp})`)
      .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
        vec3 sheet=vec3(0.);
        void directSheet(const in IncidentLight light,const in vec3 at,const in vec3 n,const in vec3 eye,
            const in vec3 coat,const in PhysicalMaterial m,inout ReflectedLight sum){
          RE_Direct_Physical(light,at,n,eye,coat,m,sum);
          sum.directDiffuse+=max(0.,-dot(n,light.direction))*light.color*sheet*BRDF_Lambert(m.diffuseColor);
        }
        #undef RE_Direct
        #define RE_Direct directSheet`)
      .replace('#include <color_fragment>','#include <color_fragment>\n'+cut+'\n'+color)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief)
      .replace('#include <lights_fragment_begin>',`${thin?`sheet=${thin};`:''}
        #include <lights_fragment_begin>
        vec3 facing=inverseTransformDirection(normal,viewMatrix);
        reflectedLight.indirectDiffuse+=texture2D(corners,gl_FragCoord.xy*screenPixel).a*(${room('facing')}${thin?`+sheet*(${room('(-facing)')}+skyTint*${straight})`:''})*BRDF_Lambert(material.diffuseColor)*PI;`)
      .replace('#include <opaque_fragment>',shade+'\n#include <opaque_fragment>')
  }
  material.customProgramCacheKey=()=>key
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:parameters.side??T.FrontSide,
    map:parameters.map??null,alphaMap:parameters.alphaMap??null,alphaTest:parameters.alphaTest??0})
  depth.onBeforeCompile=shader=>{
    vertex(shader)
    if(cut)shader.fragmentShader=['varying vec3 site;',head,fragmentHead,shader.fragmentShader].join('\n')
      .replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n'+cut)
  }
  depth.customProgramCacheKey=()=>'depth'+key
  material.userData.depth=depth
  return material
}
// Adds a mesh that casts and receives the shadows of its own material.
export function solid(geometry,material,parent){
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  if(material.userData.depth)mesh.customDepthMaterial=material.userData.depth
  parent?.add(mesh)
  return mesh
}
