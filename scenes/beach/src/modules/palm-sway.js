import {breeze,wind} from './wind.js'
import {fronds,rest,nodes,knot,stem,tall} from './palm-shape.js'

// The palm as elastic beams. A frond bends up and down and sideways, slowly as a whole and faster
// with its outer half, and turns about its axis; the trunk leans with the drag of the crown. The
// force follows the square of the air speed past the moving frond, which also damps it.
const tick=1/120,lead=7
// Small eddies that the slow field of wind.js does not have: rate, share, phase of the place.
const eddies=[[3.71,.34,1.9],[5.23,.27,2.7],[6.87,.22,3.4],[8.41,.17,4.3],[11.31,.12,5.6]]
const first=s=>s**1.6,second=s=>s*s*(1.9*s-1.05)

export function swaying(foot){
  const air={x:0,y:0,z:0},crown=stem(tall)
  const own=fronds.map((one,i)=>{
    const shape=rest(one),mid=shape[11]
    // lift, side, outer lift, outer side, roll: angle at the tip and its speed
    return {one,shape,mid,phase:i*2.399,q:new Float64Array(5),v:new Float64Array(5),speed:0,
      soft:.15*(3.1/one.length)*(5.6/one.rate)**2*(one.length/3.1)**2}
  })
  const lean=new Float64Array(2),leaning=new Float64Array(2)
  let count=0,asked=0
  function advance(){
    const t=++count*tick
    breeze.value.y=t
    let dragX=0,dragZ=0
    for(const f of own){
      const {at,along,side,up}=f.mid,{q,v,one:{rate,length}}=f
      wind(foot.x+at[0],foot.y+at[1],foot.z+at[2],air)
      const calm=Math.hypot(air.x,air.y,air.z)
      let a=0,b=0,c=0
      for(const [r,share,turn] of eddies){
        const p=r*t+f.phase*turn
        a+=share*Math.sin(p);b+=share*Math.sin(p+1.7+turn);c+=share*Math.sin(p+3.9*turn)
      }
      // Air past the moving leaf, along its up and side directions.
      const reach=.42*length,dot=e=>air.x*e[0]+air.y*e[1]+air.z*e[2]
      const u=dot(up)+calm*(.42*a+.05)-v[0]*reach,w=dot(side)+calm*.36*b-v[1]*reach
      const flow=Math.hypot(u,w,dot(along)*.35),k=f.soft*flow/25
      const push=[k*u,k*w*1.1,k*.3*calm*c,k*.34*calm*(a-b),k*1.5*calm*(.55*b+.4*c)+k*.35*w]
      for(let i=0;i<5;i++){
        const n=rate*(i<2?i?1.09:1:i<4?2.9+.2*(i-2):1.75),z=i<2?.09:.13
        v[i]+=tick*(n*n*(push[i]-q[i])-2*z*n*v[i])
        q[i]+=tick*v[i]
      }
      dragX+=flow*air.x;dragZ+=flow*air.z
    }
    const n=2.7,load=.0021/own.length
    for(const [i,drag] of [dragX,dragZ].entries()){
      leaning[i]+=tick*(n*n*(load*drag-lean[i])-2*.07*n*leaning[i])
      lean[i]+=tick*leaning[i]
    }
  }
  return {
    lean,
    seek(t){
      for(const f of own){f.q.fill(0);f.v.fill(0)}
      lean.fill(0);leaning.fill(0)
      count=Math.round((t-lead)/tick)
      this.follow(t)
    },
    follow(t){
      asked=t
      const now=breeze.value.y
      while((count+1)*tick<=t+1e-6)advance()
      breeze.value.y=now
    },
    // Writes place, direction and side of every knot for the shaders, see palm.rib.glsl.
    write(data){
      const ahead=Math.max(0,Math.min(tick,asked-count*tick))
      const bow=[lean[0]+ahead*leaning[0],lean[1]+ahead*leaning[1]]
      let o=0
      for(const f of own){
        const q=f.q.map((x,i)=>x+ahead*f.v[i]),{shape,one:{length}}=f,frame=[]
        let at=shape[0].at.slice(),before
        // The foot of the frond rides on the top of the trunk and turns with it.
        const high=at[1]-crown[1],tilt=1.5/tall
        at[0]+=bow[0]*(1+tilt*high);at[2]+=bow[1]*(1+tilt*high)
        for(let j=0;j<nodes;j++){
          const {s,along,side,up}=shape[j],g=first(s),h=second(s)
          const a=q[0]*g+q[2]*h+tilt*(bow[0]*up[0]+bow[1]*up[2]),b=q[1]*g+q[3]*h+tilt*(bow[0]*side[0]+bow[1]*side[2]),r=q[4]*g
          const t=unit(along.map((v,k)=>v+a*up[k]+b*side[k]))
          const w=side.map((v,k)=>v+r*up[k]),d=w[0]*t[0]+w[1]*t[1]+w[2]*t[2],n=unit(w.map((v,k)=>v-d*t[k]))
          if(j){
            // The step of the resting frond turned by the bend of its middle keeps the length.
            const past=shape[j-1],step=(s-past.s)*length,m=unit(before.map((v,k)=>v+t[k]))
            at=at.map((v,k)=>v+m[k]*step)
          }
          before=t
          frame.push([at,t,n,j<nodes-1?(knot(j+1)-s)*length:0])
        }
        for(const part of [0,1,2])for(const [at,t,n,step] of frame){
          const from=[at,t,n][part]
          data[o++]=from[0];data[o++]=from[1];data[o++]=from[2];data[o++]=[f.one.dry,step,0][part]
        }
      }
    }}
}
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
