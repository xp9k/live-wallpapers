import * as T from '../../../../../libs/three/three.module.min.js'
import {order} from '../../modules/detail.js'
const V=T.Vector3

// Grow branching stony corals as connected, tapering rings with rounded tips.
function branches(random){
  const vertices=[],colors=[],stems=[], sides=9
  function grow(start,axis,radius,order){
    const side=axis.clone().cross(new V(0,0,1)).normalize()
    const front=side.clone().cross(axis).normalize()
    const bend=side.clone().multiplyScalar((random()-.5)*radius*2.7)
    stems.push([vertices.length/3,order])
    const stem=axis.clone().normalize()
    for(let j=0;j<=8;j++){
      const f=Math.min(1,j/6)
      const point=start.clone().addScaledVector(axis,f).addScaledVector(bend,f*f)
      if(j>6)point.addScaledVector(stem,(j-6)*radius*.34)
      const rad=radius*(1-.32*f)*(j===8?.022:j===7?.74:1)
      for(let k=0;k<sides;k++){
        const theta=Math.PI*2*k/sides
        const r=rad*(.77+.46*random())
        const p=point.clone().addScaledVector(side,r*Math.cos(theta)).addScaledVector(front,r*Math.sin(theta))
        vertices.push(p.x,p.y,p.z)
        const l=(.37+Math.min(.62,point.y*.57))*(.83+.28*random())
        const tip=order===0?smooth(f):.04
        colors.push(l+.53*tip,l*.61+.87*tip,l*.29+1.79*tip)
      }
    }
    if(order===0)return
    const count=order===2?5:3
    for(let i=0;i<count;i++){
      const f=.28+.68*(i+random())/count, a=i*2.4+random()
      const next=start.clone().addScaledVector(axis,f).addScaledVector(bend,f*f)
      const child=stem.clone().addScaledVector(side,Math.cos(a)*.95).addScaledVector(front,Math.sin(a)*.95)
      child.y+=.36
      grow(next,child.setLength(axis.length()*(.34+.42*random())),radius*.57,order-1)
    }
  }
  function smooth(x){return T.MathUtils.smoothstep(x,.3,.92)}
  for(let i=0;i<17;i++){
    const a=2.4*i,r=Math.sqrt(i/17)
    grow(new V(.16*r*Math.cos(a),0,.16*r*Math.sin(a)),
      new V(.42*r*Math.cos(a),(.48-.27*r*r)*(.7+.6*random()),.42*r*Math.sin(a)),.039,2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  // Lower levels join fewer of the same points, so the shape stays in place.
  function faces(rings=[0,1,2,3,4,5,6,7,8],twigSides){
    const list=[]
    for(const [origin,order] of stems){
      const ring=order===0&&twigSides||[0,1,2,3,4,5,6,7,8]
      for(let j=1;j<rings.length;j++)ring.forEach((k,i)=>{
        const next=ring[(i+1)%ring.length],low=origin+rings[j-1]*sides,high=origin+rings[j]*sides
        list.push(low+k,high+k,low+next,low+next,high+k,high+next)
      })
    }
    return list
  }
  geo.setIndex(faces())
  geo.computeVertexNormals()
  return {geo,faces}
}

export function thickets(scene,uniforms,rand,volume){
  const mat=new T.MeshStandardMaterial({roughness:.8,vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.flux=uniforms.flux
    s.uniforms.direct=uniforms.direct
    s.vertexShader='varying vec3 reefSite;\n'+s.vertexShader.replace('#include <project_vertex>',
      'reefSite=(instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
    s.fragmentShader='varying vec3 reefSite; uniform sampler2D flux; uniform float direct;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float light=texture2D(flux,(reefSite.xz+.44*reefSite.y)*.25).r;
      vec3 pore=fract(reefSite*189.);
      float pattern=fract(dot(pore,pore.yzx+17.71));
      outgoingLight*=(.73+light*direct)*(.48+.79*pattern);
      outgoingLight=mix(vec3(.002,.126,.217),outgoingLight,exp(-vec3(.22,.115,.085)*max(0.,-reefSite.z-1.6)));
      #include <opaque_fragment>`)
  }
  const sites=[
    [.026,.974,2.03,.129,0xffe6f4],[.024,.576,3.55,.183,0xafccb0],
    [.28,.684,3.14,.118,0xf6c0e0],[.998,.49,3.77,.218,0xebbf93],
    [.79,.801,2.2,.11,0xf0af9d],[.995,.592,3.15,.202,0xfaceaf],
    [.641,.729,3.71,.084,0xd1939e],[.454,.948,2.52,.118,0xebc2b9],
    [.18,.584,3.78,.082,0xd4bea1],[.585,.655,4.35,.107,0xabaabd],
    [.19,.787,2.82,.081,0xefd580],[.89,.596,3.24,.104,0xaac6aa],
    [.938,.342,2.91,.067,0xcac09a],[.708,.864,2.34,.092,0xd98772]
  ]
  const {geo,faces}=branches(rand)
  const mesh=new T.InstancedMesh(geo,mat,sites.length)
  mesh.renderOrder=order.corals
  const pose=new T.Object3D()
  sites.forEach(([u,v,d,h,tint],i)=>{
    const size=h*d, x=(u-.5)*1.5*d, y=(.5-v)*d
    pose.position.set(x,y,-d)
    pose.rotation.set(.26*rand(),rand()*6.28,(rand()-.5)*.51)
    pose.scale.set(size*(.79+.41*rand()),size,size*.68)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.setColorAt(i,new T.Color(tint))
    volume(x,y+.4*size,-d,.79*size,.52*size,.54*size)
  })
  scene.add(mesh)
  return level=>{
    geo.dispose()
    geo.setIndex(faces(level.rings,level.twigSides))
  }
}
