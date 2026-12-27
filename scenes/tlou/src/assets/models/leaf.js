import * as T from '../../../../../build/libs/three/three.module.min.js'

// Blades of a pothos, both halves from the joint with the petiole (0,0) around the lobe
// to the tip (0,1): as broad as eight tenths of their length, no blade symmetrical.
const outlines=[
  // broad heart
  [[[.047,-.1],[.142,-.185],[.275,-.195],[.389,-.1],[.451,.06],[.461,.24],[.409,.44],[.288,.63],[.14,.79],[.04,.91]],
   [[.057,-.085],[.161,-.165],[.285,-.16],[.394,-.055],[.442,.1],[.442,.28],[.379,.475],[.257,.66],[.125,.81],[.036,.92]]],
  // a little longer
  [[[.043,-.08],[.123,-.15],[.237,-.15],[.337,-.06],[.389,.09],[.394,.26],[.347,.455],[.242,.645],[.118,.8],[.034,.915]],
   [[.047,-.095],[.142,-.175],[.266,-.17],[.366,-.07],[.418,.08],[.418,.255],[.367,.445],[.258,.63],[.124,.79],[.036,.91]]],
  // lopsided heart
  [[[.057,-.115],[.171,-.215],[.323,-.215],[.442,-.1],[.503,.065],[.503,.25],[.437,.45],[.301,.63],[.145,.79],[.04,.91]],
   [[.043,-.06],[.123,-.115],[.237,-.105],[.332,-.01],[.385,.135],[.384,.305],[.33,.495],[.226,.67],[.108,.815],[.032,.92]]],
  // young leaf, not yet spread
  [[[.033,-.045],[.104,-.085],[.199,-.065],[.28,.025],[.323,.165],[.318,.335],[.263,.525],[.168,.715],[.091,.865],[.03,.955]],
   [[.033,-.055],[.114,-.1],[.214,-.08],[.299,.01],[.342,.15],[.337,.32],[.278,.51],[.177,.7],[.095,.855],[.03,.95]]],
  // small round leaf
  [[[.052,-.09],[.161,-.17],[.304,-.16],[.423,-.05],[.48,.12],[.475,.31],[.399,.51],[.266,.7],[.145,.855],[.048,.955]],
   [[.057,-.08],[.171,-.15],[.313,-.13],[.427,-.015],[.475,.15],[.46,.34],[.377,.535],[.247,.72],[.133,.87],[.044,.96]]],
  // a snail was here
  [[[.047,-.1],[.152,-.18],[.285,-.18],[.394,-.08],[.442,.07],[.423,.2],[.328,.25],[.285,.32],[.316,.41],[.349,.5],[.268,.66],[.152,.82],[.056,.935]],
   [[.052,-.085],[.157,-.165],[.28,-.155],[.385,-.05],[.432,.1],[.427,.28],[.362,.44],[.258,.53],[.206,.63],[.187,.74],[.108,.865],[.039,.95]]],
  // shrunken dry leaf
  [[[.03,-.045],[.11,-.085],[.19,-.03],[.24,.075],[.23,.18],[.275,.3],[.235,.44],[.22,.58],[.13,.77],[.05,.905]],
   [[.03,-.05],[.13,-.07],[.22,-.005],[.24,.11],[.285,.225],[.25,.37],[.235,.51],[.15,.7],[.095,.83],[.03,.94]]],
  // the other half is the bigger one
  [[[.043,-.065],[.133,-.125],[.252,-.115],[.347,-.02],[.394,.13],[.389,.305],[.33,.5],[.221,.675],[.106,.82],[.032,.92]],
   [[.052,-.11],[.171,-.205],[.318,-.2],[.437,-.085],[.489,.08],[.484,.265],[.417,.46],[.282,.64],[.135,.795],[.038,.91]]]
]
export const kinds=outlines.length

function rim(points){
  const curve=new T.CatmullRomCurve3([[0,0],...points,[0,1]].map(([x,y])=>new T.Vector3(x,y,0)),false,'centripetal')
  curve.arcLengthDivisions=400
  return curve
}
// A grid between the midrib and the rim that follows the side veins: "vein" is the place along
// the rim, the place between midrib and rim (both 0..1) and the half (-1, 1).
// The index holds the blade and after it the same blade with half the rows and columns: enough for its shadow.
export function blade(kind,along,across){
  const position=[],vein=[],index=[],coarse=[]
  outlines[kind].forEach((points,half)=>{
    const curve=rim(points),side=half?-1:1,base=position.length/3
    const quad=(list,i,j,n)=>{
      const p=base+i*(across+1)+j,q=p+n*(across+1)
      list.push(...side>0?[p,p+n,q,q,p+n,q+n]:[p,q,p+n,q,q+n,p+n])
    }
    for(let i=0;i<=along;i++){
      // The round lobes need more points than the flanks.
      const s=(i/along)**1.3,o=curve.getPointAt(s),lift=o.y-.55*o.x
      // A side vein leaves the midrib below its end; the veins of the lobes all start at the joint.
      const m=.5*(lift+Math.sqrt(lift*lift+.0008))*(1-Math.exp(-s*9))
      const dx=o.x/2,dy=(o.y-m)/2,arch=o.y>0?-.24*Math.min(1,o.y*4):.3*Math.min(1,-o.y*8)
      const cx=dx-dy*arch,cy=m+dy+dx*arch
      for(let j=0;j<=across;j++){
        const r=j/across,a=2*r*(1-r),b=r*r
        position.push(side*(a*cx+b*o.x),(1-r)*(1-r)*m+a*cy+b*o.y,0)
        vein.push(s,r,side)
        if(i<along&&j<across){
          quad(index,i,j,1)
          if(i%2<1&&j%2<1)quad(coarse,i,j,2)
        }
      }
    }
  })
  const g=new T.InstancedBufferGeometry()
    .setAttribute('position',new T.Float32BufferAttribute(position,3))
    .setAttribute('vein',new T.Float32BufferAttribute(vein,3))
    .setIndex([...index,...coarse])
  g.userData={full:index.length,coarse:coarse.length}
  g.setDrawRange(0,index.length)
  return g
}
// A round stalk of length 1; its shader bends it along a curve. position: angle, how far the corners
// stand out from a circle inside the tube, place.
export function stalk(rings,sides){
  const position=[],index=[]
  for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
    position.push(j/sides*Math.PI*2,1/Math.cos(Math.PI/sides),i/rings)
    if(i<rings&&j<sides){const p=i*(sides+1)+j,q=p+sides+1;index.push(p,p+1,q,q,p+1,q+1)}
  }
  return new T.InstancedBufferGeometry().setAttribute('position',new T.Float32BufferAttribute(position,3)).setIndex(index)
}
// The same bending as form() in leaf.vert: a point of the flat blade on the bent one.
const nodes=[.1127,.5,.8873],weights=[.27778,.44444,.27778]
export function form({fold,roll,curl,droop,wave,phase,twist},x,y,out){
  const u=Math.abs(x),k=roll*(1+.5*Math.sin(phase*1.7+3*y))
  let across=0,up=0,on=0,down=0
  for(let i=0;i<3;i++){
    const s=u*nodes[i],a=fold*s/(s+.025)+k*2.4*s,l=y*nodes[i],b=curl*l+droop*l*l*l
    across+=weights[i]*Math.cos(a);up+=weights[i]*Math.sin(a)
    on+=weights[i]*Math.cos(b);down+=weights[i]*Math.sin(b)
  }
  across*=x;up=up*u+wave*u*u*6*Math.sin(y*(7+3*Math.sin(phase*5))+phase+(x>0?2:0))
  const w=twist*y,c=Math.cos(w),s=Math.sin(w),b=curl*y+droop*y*y*y
  const px=across*c-up*s,pz=across*s+up*c
  return out.set(px,on*y+pz*Math.sin(b),pz*Math.cos(b)-down*y)
}
