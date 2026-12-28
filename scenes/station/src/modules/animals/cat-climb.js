import {clamp,ease,mix,facing} from './body.js'
import {stroke} from './ink.js'

const rad=Math.PI/180,up=-facing(0)(0,1,0)[1]
const amount=x=>ease((x-1040)/42)
const lip=1084,fork=1096
const roofY=x=>144-(x-1068)*.15

// Keep the shadow on the two surfaces, leaving the sky between them clear.
export function branchShadow(b,{branch,done,x,y,scale}){
  const roof=[],wood=[]
  for(let i=-16;i<=16;i+=2){
    const [u,v]=branch(done+i),dx=(u-x)/scale
    if(u<=lip+1)roof.push(dx,((u>1068?roofY(u):v)-y)/scale+.4)
    if(u>=fork-1)wood.push(dx,(v-y)/scale+.4)
  }
  for(const path of [roof,wood])if(path.length>=4)b.paint(stroke(path,4.2),'rgba(26,20,44,.42)','rgba(0,0,0,.42)')
}

// Travel a little more slowly over the fork, without moving the arrival time
// on the roof. Distances for the paws and the body use the same clock.
export function limbRoad(road){
  const {on,length,first:turn}=road,sign=turn===0?1:-1
  let lo=0,hi=length
  while(hi-lo>.01){
    const mid=(lo+hi)/2
    if((on(mid)[0]-1104)*sign>0)lo=mid
    else hi=mid
  }
  const crest=(lo+hi)/2,scale=road.at(0).scale
  function at(done){
    const t=clamp(done,0,length),z=t-crest
    const distance=t-.34*z*Math.max(0,1-(z/55)**2)**3
    const a=on(distance-10),b=on(distance+10),l=on(distance-23),r=on(distance+23)
    const slope=i=>b[i]-a[i]+r[i]-l[i]
    return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,scale,
      turn,lean:Math.atan(slope(1)/slope(0))/rad,distance}
  }
  function grip(p,side,front,here,from,to,s,high){
    const paw=p[(front?'paw':'toe')+side],h=facing(turn)(...paw)[1]
    // Choose solid wood or the lip of the roof. There is air in between.
    function print(spot){
      const down=clamp(-sign*spot.lean/45)
      const offset=mix(paw[0],front?14+3*down:-11.5,amount(spot.x))
      const d=spot.distance+offset,l=on(d-3),r=on(d+3)
      let [x,y]=on(d),angle=Math.atan((r[1]-l[1])/(r[0]-l[0]))
      if(x>1068&&x<fork){
        if(x<(lip+fork)/2){x=Math.min(x,lip);y=roofY(x);angle=-.15}
        else{x=fork;y=128;angle=.1}
      }
      return [x-h*spot.scale*Math.sin(angle),y+h*spot.scale*Math.cos(angle)]
    }
    // Lift off and land along a smooth arc in the picture. Following the
    // surface normal each frame would whip the paw round the sharp corner.
    const a=print(from),b=print(to),dx=b[0]-a[0],dy=b[1]-a[1]
    // Ease at both ends, with a more even speed through the middle.
    const u=ease(s)+2*s*s*(1-s)**2*(1-2*s)
    const span=Math.hypot(dx,dy)||1
    const stepDown=a[0]>fork-1&&b[0]<lip+1
    const lift=high*Math.sin(s*Math.PI)*scale*(stepDown?.7:1)
    const x=(mix(a[0],b[0],u)-here.x-sign*dy/span*lift)/here.scale
    const y=(mix(a[1],b[1],u)-here.y+sign*dx/span*lift)/here.scale
    const c=Math.cos(here.lean*rad),sn=Math.sin(here.lean*rad)
    const f=-sign*(x*c+y*sn)-paw[0],rise=(h-y*c+x*sn)/up
    paw[0]+=f;paw[1]+=rise
    if(front){
      const wrist=p['wrist'+side],elbow=p['elbow'+side],shoulder=p['shoulder'+side]
      wrist[0]+=f*.86+high*.34;wrist[1]+=rise-high*.3
      elbow[0]+=f*.3;elbow[1]+=rise*.45;shoulder[0]+=f*.18
    }
  }
  return {...road,at,grip}
}

// On the roof every paw stays where it came down: the place that a body standing there would give it. The
// roof bends under the cat, so the way of a paw is counted on the picture and turned back into the lean of the body.
export function roofRoad(road){
  const view=facing(road.first),sign=road.first===0?1:-1
  function grip(p,side,front,here,from,to,s,high){
    const paw=p[(front?'paw':'toe')+side],[u,v]=view(...paw)
    const print=({x,y,scale,lean})=>{const c=Math.cos(lean*rad),n=Math.sin(lean*rad);return [x+(u*c-v*n)*scale,y+(u*n+v*c)*scale]}
    const a=print(from),b=print(to),t=ease(s),c=Math.cos(here.lean*rad),n=Math.sin(here.lean*rad)
    const x=(mix(a[0],b[0],t)-here.x)/here.scale,y=(mix(a[1],b[1],t)-here.y)/here.scale-high*up
    // Over a hollow of the roof the way through the air is high enough by itself.
    const f=-sign*(x*c+y*n-u),raw=(v-y*c+x*n)/up,rise=raw-Math.max(0,raw-2.2)*.7*Math.sin(s*Math.PI)
    paw[0]+=f;paw[1]+=rise
    if(front){
      const wrist=p['wrist'+side],elbow=p['elbow'+side]
      wrist[0]+=f*.82+high*.5;wrist[1]+=rise+high*.15;elbow[0]+=f*.3+high*.35;elbow[1]+=rise*.45;p['shoulder'+side][0]+=f*.1
    }
  }
  return {...road,grip}
}

// The shoulder blade slides along the ribs when reaching below the crest.
function reach(p,side,weight){
  const a=p['shoulder'+side],b=p['elbow'+side],w=p['wrist'+side]
  // Lift the shoulder with a folded wrist so the elbow keeps pointing back.
  a[1]+=weight*Math.max(0,w[1]+6-a[1])
  const dx=w[0]-a[0],dy=w[1]-a[1],d=Math.hypot(dx,dy)||1
  const slide=Math.max(0,d-13.5),bend=Math.sqrt(Math.max(0,7**2-((d-slide)/2)**2))
  a[0]+=weight*slide*dx/d;a[1]+=weight*slide*dy/d
  b[0]=mix(b[0],(a[0]+w[0])/2+dy*bend/d,weight)
  b[1]=mix(b[1],(a[1]+w[1])/2-dx*bend/d,weight)
}

export function balance(p,steps,on){
  const {turn,lean,x,going,phase,distance}=steps,weight=going*amount(x)
  if(!weight)return 0
  const slope=turn===0?lean:-lean,grade=slope/45
  const angle=(a,b)=>Math.atan2(a[1]-b[1],Math.abs(b[0]-a[0]))/rad
  const ahead=angle(on(distance+5),on(distance+30))
  const behind=angle(on(distance-30),on(distance-5))
  const arch=clamp((behind-ahead)/65,-.45,1)
  const beat=phase*4*Math.PI,load=Math.cos(beat-2.1)
  // The hindquarters drive the climb. On the way down, keep the hips
  // uphill while the shoulders take the weight of the next step.
  const move=(joint,f,u)=>{
    joint[0]=mix(joint[0],f,weight);joint[1]=mix(joint[1],u,weight)
  }
  const down=clamp(-grade),push=2*grade-down+.45*Math.sin(beat-1)
  move(p.hip,-11.5+push,16.3-.45*grade-1.5*down+load*.65-.8*arch)
  move(p.mid,push,16.4+arch*2.2-down)
  move(p.chest,10.5+push,15-.7*grade-down-load*.7)
  for(const side of ['N','F']){
    const shoulder=p['shoulder'+side]
    shoulder[0]+=push*weight
    shoulder[1]=mix(shoulder[1],p.chest[1]-.8,weight)
    reach(p,side,weight)
  }
  // Look over the edge before the shoulders cross it.
  const bend=clamp((ahead-slope)/45,-1,1)
  move(p.neck,17+1.6*grade-down,17+1.4*bend-.35*load-down)
  move(p.head,23+1.6*grade-down,19.5+3*bend-1.6*grade-.25*load-down)
  p.look[1]=mix(p.look[1],ahead*.42-9-slope,weight)

  // Follow the slope behind the hips with a small delayed curl at the tip.
  let f=p.hip[0],u=p.hip[1]
  for(let i=0;i<6;i++){
    const a=(slope-behind*.62+8+i*i*2.7+4*Math.sin(beat*.5-i*.55))*rad
    f-=5.4*Math.cos(a);u+=5.4*Math.sin(a)
    move(p['tail'+i],f,u)
  }
  return weight
}
