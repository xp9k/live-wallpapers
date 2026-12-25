// The build of the palm. Metres from the foot of the trunk, y up, z towards the viewer.
const rad=Math.PI/180
export const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// The same numbers every time the scene is built.
export function dice(seed){return (low=0,high=1)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return low+(high-low)*seed/4294967296}}

// The trunk leans towards the light, then turns up. h: height above the foot.
export const tall=3.52
export function stem(h){
  const k=h/tall
  return [-(.5*h-.62*h*k*.5),h,-.2*k*k]
}
export const girth=h=>.098+.024*Math.exp(-h/1.1)+.125*Math.exp(-h/.2)

// Points along a frond where its bend is calculated, closer together at the foot of the stalk.
export const nodes=17,knot=j=>(j/(nodes-1))**1.35

// Fronds appear one after another, 137.5 degrees apart: the spear in the middle stands upright,
// each older one has sunk and turned out farther, the last hang dead along the trunk.
//   turn: compass angle, 0 to the right, 90 to the viewer; rise: angle above the horizon where the
//   stalk leaves the crown; sag: how far the frond has bent down at its tip; curl: sideways bend
//   power: how much of the bend is left for the tip; snap: a broken stalk hangs from there on
//   roll: turn about its own axis; age: 0 spear .. 1 dead; from: height of its foot in the crown
export const fronds=(()=>{
  const any=dice(4711),list=[],count=30
  for(let i=0;i<count;i++){
    const age=i/(count-1),turn=(i*137.508+40)%360
    list.push({age,turn,
      rise:86-101*age**.95+any(-10,10)*smooth(0,.15,age)-(i>count-4?20:0),
      sag:(26+62*smooth(0,.4,age)-10*smooth(.6,1,age))*any(.62,1.32),
      power:any(1.05,2.3),curl:any(-34,34)*smooth(.02,.25,age),snap:i===19||i===24?any(.4,.6):2,
      roll:any(-1,1)*(8+26*smooth(.15,.5,age)),
      length:(i<3?[1.35,1.8,2.2][i]:2.5+.45*smooth(.08,.3,age)-.35*smooth(.75,1,age))*any(.93,1.07),
      from:.46*(1-age)**1.2-.03,
      // Stiffness as the rate of its slowest swing, radians a second.
      rate:(6.9-1.9*smooth(0,.4,age)-.5*smooth(.7,1,age))*any(.9,1.12),
      dry:i>count-4?1:i>count-7?any(.25,.6):i>count-12?any(0,.25):0,
      // Leaves differ in shade, and some begin to yellow from the tip.
      shade:any(-.13,.09),worn:any()**2*.5*smooth(.05,.2,age)})
  }
  return list
})()

// Resting place and frame at the knots of a frond, without wind: {at, along, side, up} each.
export function rest(one){
  const [cx,cy,cz]=stem(tall),turn=one.turn*rad,out=[Math.cos(turn),0,Math.sin(turn)]
  const at=[cx+out[0]*.07,cy+one.from,cz+out[2]*.07],list=[]
  // All stalks leave the crown upwards and lean out within the first hand's breadths.
  const angles=s=>{
    const start=Math.max(one.rise,68),rise=start+(one.rise-start)*smooth(0,.13,s)
    return [(rise-one.sag*s**one.power-48*smooth(one.snap-.03,one.snap+.03,s))*rad,turn+one.curl*s*s*rad]
  }
  const parts=12
  for(let j=0;j<nodes;j++){
    const s=knot(j),[e,a]=angles(s),roll=one.roll*smooth(.1,.75,s)*rad
    const along=[Math.cos(e)*Math.cos(a),Math.sin(e),Math.cos(e)*Math.sin(a)],flat=[-Math.sin(a),0,Math.cos(a)]
    const top=cross(flat,along),c=Math.cos(roll),d=Math.sin(roll)
    const side=flat.map((v,k)=>v*c+top[k]*d)
    list.push({s,at:at.slice(),along,side,up:cross(side,along)})
    if(j<nodes-1){
      const step=(knot(j+1)-s)/parts
      for(let i=0;i<parts;i++){
        const [e,a]=angles(s+(i+.5)*step),l=one.length*step
        at[0]+=l*Math.cos(e)*Math.cos(a);at[1]+=l*Math.sin(e);at[2]+=l*Math.cos(e)*Math.sin(a)
      }
    }
  }
  return list
}
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// Leaflets of all fronds, three vectors each:
//   leafSeat: frond, place along it, side -1 or 1, length
//   leafHold: angle to the stalk, lift above the plane of the frond, width, bend under load
//   leafSelf: tone 0 fresh .. 1 dead, twist to the tip, chance, place of a break (above 1: none)
export function leaflets(pairs){
  const any=dice(90210),seat=[],hold=[],self=[]
  fronds.forEach((one,k)=>{
    const {age}=one,first=age<.05?.12:.2+.05*any(),count=Math.round(pairs*Math.min(1,one.length/2.9))
    for(const side of [-1,1]){
      const wave=any(0,6)
      for(let i=0;i<count;i++){
        const q=(i+.5+any(-.3,.3))/count
        if(any()<.025+.12*one.dry)continue
        const s=first+(1-first)*q**.94
        const size=(.46+.54*smooth(0,.26,q))*(1-.66*smooth(.42,1,q)**1.15)
        // Leaflets stand in loose bunches, as the wind has combed them.
        const bunch=Math.sin(q*31+wave)+.6*Math.sin(q*67+2.1*wave)
        const open=1-.8*smooth(.09,0,age) // the spear is still folded
        const torn=any()<.07?any(.45,.8):1
        const length=.74*size*Math.min(1,one.length/2.8)*any(.84,1.08)*torn
        seat.push(k,s,side,length)
        hold.push((64-22*smooth(0,.6,q)-20*smooth(.6,1,q)+3*bunch+any(-6,6))*(1-.35*smooth(.3,.05,age))*open*rad,
          (38-30*smooth(.1,.55,age)-14*smooth(.6,1,age)+4*bunch+any(-11,11))*open*rad,
          (.0135+.006*size)*any(.8,1.15)*(1-.3*one.dry),
          (.35+1.15*smooth(.05,.5,age)+.5*one.dry)*any(.6,1.5)*(.45+.55*size))
        const spoilt=any()<.05?any(.25,.6):0
        self.push(Math.min(1,Math.max(0,age<.09?.16*age/.09+any(0,.06):.3+.14*age+one.shade+any(-.07,.07)+.85*one.dry+spoilt+one.worn*smooth(.6,1,q))),
          any(-1,1)*(.35+.9*one.dry),any(),any()<.045+.1*one.dry?any(.3,.75):2)
      }
    }
  })
  return {seat:new Float32Array(seat),hold:new Float32Array(hold),self:new Float32Array(self),count:seat.length/4}
}
