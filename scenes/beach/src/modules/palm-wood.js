import * as T from '../../../../build/libs/three/three.module.min.js'
import {stem,girth,tall,dice,smooth,cross} from './palm-shape.js'

const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k)

// Trunk, heart of the crown, nuts, husks and roots in one mesh.
export function wood(){
  const any=dice(1888),place=[],face=[],map=[],tint=[],kind=[],index=[]
  // A bent tube. points: its middle line, wide(k): radius at 0..1, flat: thickness over width,
  // out: the way its flat side looks, turns: repeats of the picture around and along.
  function tube({points,wide,around=6,flat=1,out=[0,0,1],turns=[1,1],colour,type,open=1,ground=false}){
    const n=points.length,first=place.length/3
    let side
    for(let i=0;i<n;i++){
      const t=unit(add(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)],-1)),k=i/(n-1)
      side=unit(cross(side?cross(t,side):out,t))
      const up=cross(t,side),r=wide(k),shade=typeof colour==='function'?colour(k):colour
      for(let j=0;j<=around;j++){
        const a=j/around*2*Math.PI,c=Math.cos(a),s=Math.sin(a)
        place.push(...add(add(points[i],side,r*c),up,r*s*flat))
        face.push(...unit(add(side.map(v=>v*c),up,s/flat)))
        map.push(j/around*turns[0],k*turns[1])
        tint.push(...shade)
        kind.push(type,typeof open==='function'?open(k):open)
        if(i&&j){const a=first+i*(around+1)+j,b=a-around-1;index.push(b-1,b,a-1,b,a,a-1)}
      }
    }
  }
  const line=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1)))
  // A strand that leaves a point in a direction and sinks under its weight.
  const strand=(from,way,length,sag,n=7)=>{
    const w=unit(way)
    let at=from.slice()
    return line(n,k=>{
      const here=at.slice()
      at=add(at,unit(add(w,[0,-1,0],sag*k*k*2)),length/(n-1))
      return here
    })
  }

  // The trunk stands a little deep in the sand. The picture of the bark has its foot at the bottom.
  const low=-.12
  tube({points:line(190,k=>stem(low+(tall+.06-low)*k)),wide:k=>girth(Math.max(0,low+(tall+.06-low)*k)),around:44,
    out:[0,0,1],colour:k=>{const d=.72+.28*smooth(0,.06,k-.035);return [d,d,d]},type:0,
    open:k=>(.45+.55*smooth(.03,.14,k))*(1-.72*smooth(.74,1,k))})

  // The heart: sheaths of woven fibre around the young stalks.
  const top=stem(tall),brown=(k=1)=>[.30*k,.19*k,.105*k]
  tube({points:line(12,k=>add(top,[0,-.06+.62*k,0])),wide:k=>.155*(1-k)**.55*(1+.12*Math.sin(k*9))+.012,around:18,turns:[3,1.6],colour:brown(.62),type:1,open:.3})
  for(let i=0;i<34;i++){
    // Torn flaps of the sheaths hang between the feet of the stalks.
    const a=i*2.4+any(-.4,.4),o=[Math.cos(a),0,Math.sin(a)],high=any(-.05,.34),from=add(add(top,o,.1+.05*any()),[0,high,0])
    tube({points:strand(from,add(o.map(v=>v*any(.5,1)),[0,any(-.1,.9),0]),any(.14,.36),any(.8,2.6),8),wide:k=>any(.85,1.15)*.036*Math.sin(Math.PI*Math.min(1,.18+.8*k))**.8*(1-.5*k),
      flat:.16,out:o,turns:[.5,any(.7,1.3)],around:6,colour:brown(any(.6,1.15)),type:1,open:.42})
  }
  // Dry sheaths of old flowers: hollow boats with a point.
  for(const [a,high,rise,length] of [[2.5,.02,.55,.62],[.55,.06,.8,.55],[5.3,.03,.5,.5]]){
    const o=[Math.cos(a),0,Math.sin(a)]
    tube({points:strand(add(add(top,o,.12),[0,high,0]),add(o,[0,rise,0]),length,.55,10),wide:k=>.034*Math.sin(Math.PI*(.12+.86*k))**.9+.002,flat:.45,out:o,
      turns:[1,2],around:8,colour:brown(.8),type:1,open:.6})
  }
  // Stalks of flowers and fruit with their thin branches.
  const nuts=[]
  for(const [a,length,count] of [[2.05,.42,7],[.95,.40,5],[3.6,.36,0],[5.75,.4,3]]){
    const o=[Math.cos(a),0,Math.sin(a)],main=strand(add(add(top,o,.12),[0,-.02,0]),add(o,[0,.75,0]),length,1.1,9)
    tube({points:main,wide:k=>.012*(1-.6*k)+.002,colour:[.26,.22,.09],type:2,open:.55})
    for(let i=0;i<20;i++){
      const from=main[3+Math.floor(any(0,5.99))],b=a+any(-1.5,1.5)
      tube({points:strand(from,[Math.cos(b),any(-.3,.5),Math.sin(b)],any(.16,.38),any(.9,2.2),7),wide:k=>.0034*(1-.5*k),around:4,colour:any()<.5?[.24,.17,.09]:[.28,.25,.10],type:2,open:.65})
    }
    for(let i=0;i<count;i++){
      const from=main[4+i%4],b=a+(i/count-.45)*2.6,far=.05+.075*(i%3)
      nuts.push([add(from,[Math.cos(b)*far,-.07-.085*(i%4)-any(0,.03),Math.sin(b)*far+.02]),any(.066,.09),b+any(-.5,.5)])
    }
  }
  // How much of the sky the other nuts, the trunk and the crown above leave to a point of a nut.
  const free=(p,n,own)=>{
    let sum=.76+.2*n[1]
    for(const [at,r] of nuts){
      if(at===own)continue
      const d=add(at,p,-1),l=Math.hypot(...d)
      sum*=1-Math.min(.85,(r/l)**2*Math.max(0,.25+.75*(d[0]*n[0]+d[1]*n[1]+d[2]*n[2])/l))
    }
    const inner=add(stem(p[1]),p,-1),l=Math.hypot(...inner)
    return Math.max(.05,sum*(1-Math.min(.8,.14/Math.max(.14,l)*Math.max(0,(inner[0]*n[0]+inner[2]*n[2])/l))))
  }
  for(const [at,r,a] of nuts){
    const first=place.length/3,rows=12,around=16,lean=[Math.cos(a)*.25,1,Math.sin(a)*.25],up=unit(lean),x=unit(cross(up,[0,0,1])),z=cross(x,up)
    const green=any(),skin=[.15+.15*green,.20+.03*green,.045]
    for(let i=0;i<=rows;i++)for(let j=0;j<=around;j++){
      const e=i/rows*Math.PI,b=j/around*2*Math.PI,k=Math.cos(e),s=Math.sin(e)*(1+.055*Math.cos(3*b))*(1+.10*k)
      const d=add(add(x.map(v=>v*s*Math.cos(b)),z,s*Math.sin(b)),up,k*1.2)
      const spot=add(at,d,r),n=unit(add(add(x.map(v=>v*s*Math.cos(b)),z,s*Math.sin(b)),up,k/1.2))
      place.push(...spot);face.push(...n)
      map.push(j/around+a,i/rows+a)
      const cap=smooth(.9,.97,k),tip=smooth(-.8,-1,k)
      tint.push(...skin.map((v,c)=>(v*(1-.5*tip)*(.85+.15*k))*(1-cap)+[.20,.13,.07][c]*cap));kind.push(2,free(spot,n,at))
      if(i&&j){const a=first+i*(around+1)+j,b=a-around-1;index.push(b-1,a-1,b,b,a-1,a)}
    }
  }

  // Roots: a dense skirt around the foot, then strands that creep over the mound, dive into the
  // sand and come up again. Heights count from the ground.
  for(let i=0;i<330;i++){
    const skirt=i<170,a=any(0,2*Math.PI),far=skirt?any(.05,.20):.22+.95*any()**2.2*(1+.3*Math.sin(a*2+.6))
    const thick=skirt?any(.0035,.009):any(.003,.0085)*(1.15-.4*Math.min(1,far)),high=skirt?any(.0,.17):any(-.01,.05),start=girth(Math.max(0,high))-.012
    const wave=any(0,6),deep=any(.003,.016),swing=skirt?.35:any(.5,1.5),n=skirt?6:18
    // Each strand looks for its own way: its direction wanders more the farther it gets.
    let b=a+any(-.8,.8),spin=0,x=Math.cos(a)*start,z=Math.sin(a)*start
    const points=line(n,k=>{
      const here=[x,skirt?high*(1-k)**1.5-.035*k:high*(1-k)**6+.3*thick+deep*Math.sin(k*(4+wave)+wave)*(1-.4*k)-.012*k,z]
      spin=.6*spin+any(-1,1)*swing*.42
      b+=spin*(.3+k)
      x+=Math.cos(b)*far/n;z+=Math.sin(b)*far/n
      return here
    })
    const c=any(.5,1.25),grey=any(0,.5)
    tube({points,wide:k=>thick*(1-.65*k),around:5,colour:[.23*c,(.145+.05*grey)*c,(.085+.09*grey)*c],type:3,turns:[.12,skirt?.3:1.2],open:skirt?.45:.7})
  }

  const geometry=new T.BufferGeometry(),put=(name,list,size)=>geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(list),size))
  put('position',place,3);put('normal',face,3);put('uv',map,2);put('woodTint',tint,3);put('woodKind',kind,2)
  geometry.setIndex(new T.BufferAttribute(new Uint32Array(index),1))
  return geometry
}
