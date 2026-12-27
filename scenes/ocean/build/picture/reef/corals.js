import * as T from '../../../../../build/libs/three/three.module.min.js'
import current from '../../../src/shaders/picture.current.glsl'
import coral from './shaders/coral.vert'
export function colonies(scene,uniforms,rand,obstacles){
  function tentacle(sides,rings){
    const geometry=new T.CylinderGeometry(.021,.048,1,sides,rings)
    geometry.translate(0,.5,0)
    const attr=geometry.attributes.position
    for(let i=0;i<attr.count;i++){
      const y=attr.getY(i)
      const radius=1+.8*Math.exp(-((y-.94)**2)*871)-.86*Math.pow(y,46)
      attr.setXYZ(i,attr.getX(i)*radius,y,attr.getZ(i)*radius)
    }
    geometry.computeVertexNormals()
    geometry.setAttribute('motion',motion)
    return geometry
  }
  const spots=[[.283,.658,4.52,76,.039,0xb67569],[.913,.798,2.52,128,.055,0xdc5038],
    [.739,.955,2.69,91,.055,0xe66b53],[.086,.764,2.88,72,.032,0xce945c],
    [.593,.62,5.3,59,.03,0x9095ba]]
  const total=spots.reduce((sum,p)=>sum+p[3],0)
  const motion=new T.InstancedBufferAttribute(new Float32Array(total*3),3)
  const mat=new T.MeshStandardMaterial({roughness:.71,transparent:true,depthWrite:false})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.t=uniforms.t
    shader.uniforms.flux=uniforms.flux
    shader.vertexShader=current+coral+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=flex(position);')
    shader.fragmentShader='varying vec3 site; varying float tip; uniform sampler2D flux;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float caustic=texture2D(flux,(site.xz+.6*site.y)*.25).r;
        diffuseColor.a=.91*smoothstep(.04,.58,tip);
        outgoingLight*=.58+.52*tip+caustic;
        outgoingLight+=diffuseColor.rgb*.24; 
        outgoingLight+=smoothstep(.72,1.,tip)*vec3(.58,.36,.33);
        outgoingLight=mix(outgoingLight,vec3(.01,.17,.26),.035*(-site.z-1.));
        #include <opaque_fragment>`)
  }
  const mesh=new T.InstancedMesh(undefined,mat,total),pose=new T.Object3D()
  let j=0
  for(const [u,v,d,count,h,tint] of spots){
    obstacles.push({x:(u-.5)*1.5*d,y:(.5-v+h*.44)*d,z:-d,rx:h*d,ry:.6*h*d,rz:.07*d})
    for(let i=0;i<count;i++,j++){
      const a=i*2.4,r=Math.sqrt(i/count),height=h*d*(.52+.61*rand()-.23*r)
      pose.position.set((u-.5)*d*1.5+Math.cos(a)*h*d*r*.59,(.5-v)*d+h*d*(.22*Math.sin(5*a)-.19*r),d*(-1+.036*r*Math.sin(a)))
      pose.scale.setScalar(height)
      pose.rotation.set(Math.sin(a)*r*.77,0,-Math.cos(a)*r*.71)
      pose.updateMatrix()
      motion.setXYZ(j,.71+rand()*.83,rand()*6.28,rand()*.52-.26)
      mesh.setMatrixAt(j,pose.matrix)
      mesh.setColorAt(j,new T.Color(tint).multiplyScalar(rand()*.7+.52))
    }
  }
  mesh.frustumCulled=false
  scene.add(mesh)
  return level=>{
    mesh.geometry.dispose()
    mesh.geometry=tentacle(...level.tentacle)
  }
}
