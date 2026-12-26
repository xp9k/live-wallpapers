import {clamp,mix} from './body.js'

// The big tree behind the board, for those who climb it.
// The trunk: height on the painting, its left and right edge.
export const trunk=[[120,1156,1194],[147,1159,1197],[172,1163,1207],[190,1163,1212],[206,1160.5,1212],[223,1163,1213.5],[238,1165.7,1217],[259,1167.3,1221],[279,1170,1226],[302,1174,1229],[329,1178.6,1237.5],[350,1181,1240]]
export function edges(y){
  const n=trunk.length-1,i=y>trunk[n][0]?n:Math.max(1,trunk.findIndex(t=>t[0]>=y)),a=trunk[i-1],b=trunk[i],t=clamp((y-a[0])/(b[0]-a[0]))
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)]
}
// Takes away what the trunk hides of somebody at x, y behind it. side: -1 or 1 when only what looks out
// on the left or on the right may be seen, 0 for both.
export function behind(b,x,y,scale,side=0){
  const path=new Path2D(),at=(px,py)=>[(px-x)/scale,(py-y)/scale],row=k=>trunk.map(one=>at(one[k]+(k===1?-1.2:1.2),one[0])),[top,low]=[trunk[0],trunk[trunk.length-1]]
  const left=side>0?[at(900,60),at(900,440)]:[at(top[1]-1.2,60),...row(1),at(low[1]-1.2,440)],right=side<0?[at(1500,60),at(1500,440)]:[at(top[2]+1.2,60),...row(2),at(low[2]+1.2,440)]
  for(const p of left)path.lineTo(...p)
  for(const p of right.reverse())path.lineTo(...p)
  path.closePath()
  for(const c of [b.g,b.m]){c.globalCompositeOperation='destination-out';c.fill(path);c.globalCompositeOperation='source-over'}
}
