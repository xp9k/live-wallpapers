import {ease,mix,turned} from './body.js'

// Work on the near hind leg before mirroring. The folded shin
// brings the hock under the ear. The toes brush the fur on the way down.
export function scratchFoot(p,sit,lift,stroke,away,{ruff,foot,ankle,swing}){
  const yaw=(p.look[0]-p.turn[0])*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw)
  const local=(f,u,z)=>[c*f-s*z,u,s*f+c*z]
  const at=turned([0,0],0,p.look[1],p.look[2],p.head[3],local)
  const offset=at(ruff[0]-.27*stroke,ruff[1]+foot*.57*stroke,ruff[2])
  const toe=p.toeN,heel=p.heelN,hock=p.hockN,arc=Math.sin(lift*Math.PI)
  for(let i=0;i<3;i++)toe[i]=mix(sit.toeN[i],p.head[i]+offset[i],lift)
  // After the downstroke the toes clear the coat before coming back up.
  toe[0]-=foot*(.36*arc+.19*away*lift)
  toe[2]+=swing*arc+foot*.68*away*lift

  // The foot reaches upwards from the hock, with a small inward curl
  // at the digits. Solve back from contact to preserve both lengths.
  const link=(joint,end,start,tip,length,pitch,turn)=>{
    const x=tip[0]-start[0],y=tip[1]-start[1],z=tip[2]-start[2]
    const a=mix(Math.atan2(y,Math.hypot(x,z)),pitch,lift)
    const b=mix(Math.atan2(z,x),turn,lift),span=length*Math.cos(a)
    joint[0]=end[0]-span*Math.cos(b)
    joint[1]=end[1]-length*Math.sin(a)
    joint[2]=end[2]-span*Math.sin(b)
  }
  link(heel,toe,sit.heelN,sit.toeN,foot,.72+.15*stroke,-.68+.12*away)
  link(hock,heel,sit.hockN,sit.heelN,ankle,1.08+.14*stroke,-.48)
}

// Local axes of the paw, after mirroring. Use the same frame for the
// silhouette and the seams between digits. Positive y is the furry back.
export function pawFrame(heel,toe,side,roll){
  const x=toe[0]-heel[0],y=toe[1]-heel[1],z=toe[2]-heel[2],l=Math.hypot(x,y,z)
  const f=[x/l,y/l,z/l],a=1.82*ease(roll),up=[0,Math.cos(a),Math.sin(a)*(side==='N'?1:-1)]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const normal=cross(f,up),width=Math.hypot(...normal),w=normal.map(v=>v/width),u=cross(w,f)
  return (along,height,across=0,r=0)=>[
    toe[0]+f[0]*along+u[0]*height+w[0]*across,
    toe[1]+f[1]*along+u[1]*height+w[1]*across,
    toe[2]+f[2]*along+u[2]*height+w[2]*across,r]
}
