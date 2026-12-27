import * as T from '../../../../../build/libs/three/three.module.min.js'

// Longitudinal stations: x, upper contour, lower contour, half-beam.
const profiles=[
  [[-.34,.038,-.038,.017],[-.27,.109,-.096,.04],[-.21,.223,-.19,.058],[-.13,.263,-.233,.077],[.04,.264,-.251,.095],[.19,.214,-.208,.089],[.29,.127,-.149,.066],[.385,.004,-.091,.033],[.462,-.05,-.078,.014],[.477,-.063,-.065,.001]],
  [[-.34,.022,-.021,.012],[-.22,.058,-.05,.031],[-.07,.104,-.098,.056],[.1,.132,-.13,.075],[.24,.104,-.107,.067],[.36,.052,-.068,.046],[.443,.007,-.021,.015],[.45,-.004,-.006,.001]],
  [[-.34,.015,-.015,.009],[-.21,.04,-.032,.021],[-.05,.068,-.061,.042],[.1,.075,-.073,.052],[.25,.062,-.058,.044],[.38,.026,-.036,.025],[.46,-.004,-.006,.001]],
  [[-.34,.024,-.024,.016],[-.22,.087,-.071,.041],[-.06,.139,-.132,.069],[.1,.148,-.142,.081],[.24,.111,-.1,.059],[.37,.054,-.057,.042],[.43,.001,-.003,.002]]
]
// Segments along and around the body, the tail, the fins and the eyes: near, middle, far.
const meshes=[
  {body:[44,32],tail:[8,24],fin:[26,4],side:[9,8],eye:[12,16]},
  {body:[24,16],tail:[5,16],fin:[14,2],side:[5,4],eye:[8,10]},
  {body:[16,10],tail:[8,10],fin:[8,4],side:[9,8]},
  // The 2.5D version: small near fish and the silver ones far away.
  {body:[16,12],tail:[5,8],fin:[10,2],side:[4,3],eye:[6,8]},
  {body:[12,8],tail:[4,6],fin:[6,1],side:[3,2]}
]
export function anatomy(species,size){
  const {body,tail,fin,side,eye:ball}=meshes[size]
  const pos=[],parts=[],uv=[],indices=[]
  function surface(cols,rows,part,fn){
    const base=pos.length/3
    for(let i=0;i<=cols;i++) for(let j=0;j<=rows;j++){
      const u=i/cols,v=j/rows
      pos.push(...fn(u,v)); parts.push(part); uv.push(u,v)
      const k=base+i*(rows+1)+j
      if(i*j) indices.push(k-rows-2,k-rows-1,k,k-rows-2,k,k-1)
    }
  }
  const curve=new T.CatmullRomCurve3(profiles[species].map(([x,a,b])=>new T.Vector3(x,a,b)))
  const beam=new T.CatmullRomCurve3(profiles[species].map(([x,,,z])=>new T.Vector3(x,z,0)))
  function section(u){
    const {x,y:a,z:b}=curve.getPoint(u)
    return [x,a,b,beam.getPoint(u).y]
  }
  const butterfly=species===0
  surface(...body,0,(u,v)=>{
    const [x,a,b,z]=section(u),theta=v*Math.PI*2
    return [x,(a+b+(a-b)*Math.cos(theta))*.5,z*Math.sin(theta)]
  })
  surface(...tail,1,(u,v)=>{
    const s=v*2-1, fork=butterfly?.035+.03*s*s:.124*(1-s*s)
    return [-.317-u*(.249-fork),s*(.017+u*(butterfly?.119:.106)),.005*Math.sin(v*53)*u]
  })
  for(const sign of [-1,1]){
    surface(...fin,2,(u,v)=>{
      const [x,a,b]=section(.064+u*.58)
      const h=(butterfly?.055:species===2?.046:.062)*Math.pow(Math.sin(Math.PI*u),.69)
      return [x-.105*v*(1-u*.48),(sign>0?a:b)*.915+sign*v*h*(sign>0?1:.69),.003*Math.sin(u*87)*v]
    })
    surface(...side,3,(u,v)=>[.179-u*.183,-.011-u*.054+(v-.5)*(.02+.057*Math.sin(Math.PI*u)),sign*((butterfly?.082:.057)+.08*u)])
    if(ball){
      const eye=butterfly?[.313,-.014,.06,.029]:[.317,.017,.05,.024]
      surface(...ball,4,(u,v)=>{
        const rad=eye[3],w=rad*Math.sin(Math.PI*u)
        return [eye[0]+w*Math.cos(6.283*v),eye[1]+w*Math.sin(6.283*v),sign*(eye[2]+rad*.61*Math.cos(Math.PI*u))]
      })
    }
  }
  const geom=new T.BufferGeometry()
  geom.setIndex(indices)
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.computeVertexNormals()
  return geom
}
