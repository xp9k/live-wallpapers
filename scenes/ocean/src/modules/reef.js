import * as T from '../../../../libs/three/three.module.min.js'
import atlas from '../assets/textures/colonies.png'
import noise from '../shaders/current.glsl'
import vert from '../shaders/colony.vert'
import frag from '../shaders/colony.frag'
import { thickets } from '../assets/models/acropora.js'
import {order} from './detail.js'

// A limestone ledge behind the fan supports the high table coral.
function ledge(scene,uniforms,volume){
  const rock=new T.PlaneGeometry(1,1,120,112)
  const p=rock.attributes.position,uv=rock.attributes.uv
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const crag=.012*Math.sin(71*v+8*u)+.007*Math.cos(v*165+u*61)+.004*Math.sin(329*v+91*u)
    // Let the near lip overlap the table's basal disc, not its canopy.
    const top=.302-.066*u+.012*Math.sin(10*u)+crag*.74
    const y=.747*(1-v)+v*top
    const x=1.09-(1-u)*(.39-.19*v+crag+.012*Math.sin(24*v))
    const depth=4.23+.6*u+.67*Math.sin(u*6+v*5)+crag*7
    const d=T.MathUtils.lerp(depth,3.04+.23*u+crag*5,T.MathUtils.smoothstep(v,.72,.95))
    p.setXYZ(i,(x-.5)*d*1.5,(.5-y)*d,-d)
    uv.setXY(i,.768+(1.07-x)*.58,.312-(y-.215)*.55)
  }
  function place(geometry,x,y,width,height){
    const material=new T.ShaderMaterial({
    uniforms:{...uniforms,base:{value:new T.Vector4((x-.5)*1.5,.5-y,1/(width*1.5),1/height)}},
    side:T.DoubleSide,
    vertexShader:`varying vec2 tile; varying vec3 site;
      void main(){tile=uv;site=position;gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);}`,
    fragmentShader:`uniform sampler2D lagoon,flux;uniform float direct;uniform vec4 base;
      varying vec2 tile; varying vec3 site;
      void main(){
        vec3 c=texture2D(lagoon,tile).rgb;
        float light=texture2D(flux,(site.xz+.44*site.y)*.25).r;
        vec2 contact=(site.xy/-site.z-base.xy)*base.zw;
        float shade=1.-.51*exp(-dot(contact,contact));
        gl_FragColor=vec4(c*shade*(.51+direct*(.26+light)) +vec3(.001,.013,.024),1.);
      }`})
    const mesh=new T.Mesh(geometry,material)
    mesh.renderOrder=order.ledges
    scene.add(mesh)
  }
  place(rock,.933,.31,.056,.059)
  volume(2.94,.04,-4.16,.65,.99,.54)
  volume(2.22,.43,-3.18,.54,.27,.25)

  // Two independent buttresses on the left bank. Their near edges cover
  // the bottom of the stalks and their backs run into the existing rock.
  function leftBank(cx,top,width,height,depth,seed){
    const geo=new T.PlaneGeometry(1,1,86,60)
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i)*2-1, v=1-uv.getY(i)
      const ridge=.004*Math.sin(16*u+seed+8*v)+.0023*Math.sin(46*u-12*v)+.0016*Math.cos(97*u+41*v)
      const x=cx+u*width*(.71+.28*v)+ridge-.012*v+.006*Math.sin(24*v+u*4)
      const y=top+height*v+.041*u*u+ridge+.009*u
      const d=depth+.37*u*u+.58*v+ridge*9
      position.setXYZ(i,(x-.5)*1.5*d,(.5-y)*d,-d)
      uv.setXY(i,.09+(x-cx)*.82,.375-(y-top)*.91-seed*.021)
    }
    place(geo,cx,top,.046,.039)
    volume((cx-.5)*1.5*depth,(.5-top-height*.5)*depth,-depth-.13,
      width*1.4*depth,height*.59*depth,.23)
  }
  leftBank(.091,.564,.084,.173,2.38,1)
  leftBank(.067,.871,.068,.171,2.09,4)
}

// Each placement uses a projected centre, width, height and distance in metres.
// The same instance dimensions define clearance for swimming fish.
export async function plantReef(scene,uniforms,rand){
  const obstacles=[]
  function volume(x,y,z,rx,ry,rz){
    obstacles.push({x,y,z,rx,ry,rz})
  }
  const specimens=await new T.TextureLoader().loadAsync(atlas)
  uniforms.specimens={value:specimens}
  ledge(scene,uniforms,volume)
  const list=[
    // species, u, v, width, height, depth, mirror, shear, tint
    [0,.842,.449,.293,.375,2.52,1,-.068,0xf5c1a8],
    [1,.528,.914,.291,.394,2.13,1,.04,0xffeee0],
    [1,.756,.688,.226,.255,2.37,-1,-.18,0xffdea6],
    [2,.951,.763,.272,.365,1.98,-1,.21,0xffc7ba],
    [2,.712,.956,.107,.166,2.06,1,-.11,0xfeb29b],
    [3,.083,.517,.271,.135,2.55,-1,-.06,0xc3e8e0],
    [3,.96,.234,.393,.197,3.54,1,.145,0xeec889],
    [3,.656,.577,.178,.105,4.62,1,.03,0xbabfa2],
    [3,.08,.826,.236,.145,2.28,1,.14,0xf6c192],
    [1,.034,.699,.148,.179,2.16,1,-.13,0xeca762],
    [1,.262,.63,.142,.133,3.65,-1,.21,0xbfc6d7],
    [2,-.012,.916,.112,.217,2.12,-1,.1,0xa16963],
    [2,.965,.497,.151,.202,3.22,-1,-.24,0xdc987b],
    [0,.132,.649,.092,.146,4.13,-1,-.22,0xc7827e],
    [3,.898,.48,.276,.209,4.32,-1,-.21,0x927c64],
    [2,.938,.429,.117,.287,4.21,-1,.15,0x9a8673],
    [1,.888,.459,.203,.198,3.77,-1,.15,0x729f93],
    [2,.98,.997,.223,.326,2.16,-1,.09,0x925141],
    [1,.164,1.027,.192,.232,1.99,1,.12,0xffd184],
    [1,1.005,.354,.112,.156,2.77,1,.1,0xc3c1b1],
    [2,.161,.749,.126,.159,2.32,-1,.16,0xac9f9e],
    [3,.259,.686,.142,.112,3.76,-1,.16,0xada592],
    [1,.817,.848,.122,.151,2.23,-1,-.12,0xd38773],
    [2,.655,.87,.104,.158,2.36,1,-.06,0xc99984]
  ]
  const palette=[0xbb8b76,0xbec5ba,0xb59088,0xb1bda3,0xe3b98e]
  for(const sign of [-1,1]){
    for(let i=0;i<32;i++){
      const a=i/31, width=.042+.139*a
      const u=.408+sign*(.09+a*(sign<0?.342:.554))
      const v=.564+(.032+rand()*.133)*a
      const d=9.9-6.55*Math.sqrt(a)+rand()*.65
      const kind=[1,3,2,1,3,0,1][i%7]
      list.push([kind,u,v,width*(.58+rand()*.51),width*(kind===3?.45:.76+rand()*.47),
        d,rand()<.5?-1:1,rand()*.58-.29,palette[i%5]])
    }
  }
  const mat=new T.ShaderMaterial({uniforms,vertexShader:noise+vert,fragmentShader:frag,side:T.DoubleSide})
  function batch(items){
    const variety=new T.InstancedBufferAttribute(new Float32Array(items.length*4),4)
    const mesh=new T.InstancedMesh(undefined,mat,items.length)
    mesh.frustumCulled=false
    mesh.renderOrder=order.corals
    const matrix=new T.Matrix4()
    items.forEach(([kind,u,v,w,h,d,mirror,shear,color],i)=>{
      const x=(u-.5)*1.5*d,y=(.5-v)*d,W=w*1.5*d,H=h*d
      matrix.makeScale(W,H,Math.min(W,1.34*H)).setPosition(x,y,-d)
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,new T.Color(color))
      variety.setXYZW(i,kind,mirror,shear,rand()*37)
      volume(x,y+(kind===3?.14:0)*H,-d,.53*W,H*(kind===3?.37:.56),
        Math.min(W,1.34*H)*(kind===0?.12:.29))
    })
    scene.add(mesh)
    return segments=>{
      mesh.geometry.dispose()
      mesh.geometry=new T.PlaneGeometry(1,1,segments,segments).setAttribute('variety',variety)
    }
  }
  const crowns=batch(list.slice(0,24)),farCrowns=batch(list.slice(24))
  const twigs=thickets(scene,uniforms,rand,volume)
  // Bake just the contact term at the roots. Moving highlights are still
  // evaluated in the material at each fragment.
  const W=768,H=512,shade=new Uint8Array(W*H).fill(255)
  for(const {x,y,z,rx,ry} of obstacles){
    const cx=(.5-x/(1.5*z))*W,cy=(.5-(y-ry*.68)/z)*H
    const w=rx*H/-z,h=ry*H/(-z)*.62
    for(let i=Math.max(0,Math.floor(cy-h));i<=Math.min(H-1,cy+h);i++){
      for(let j=Math.max(0,Math.floor(cx-w));j<=Math.min(W-1,cx+w);j++){
        const weight=Math.max(0,1-((j-cx)/w)**2-((i-cy)/h)**2)
        shade[i*W+j]*=1-.71*weight*weight
      }
    }
  }
  const contact=new T.DataTexture(shade,W,H,T.RedFormat)
  contact.magFilter=contact.minFilter=T.LinearFilter
  contact.needsUpdate=true
  uniforms.contact={value:contact}
  return {obstacles,refine(level){crowns(level.crown);farCrowns(level.farCrown);twigs(level)}}
}
