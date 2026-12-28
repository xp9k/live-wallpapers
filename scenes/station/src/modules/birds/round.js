import {sample} from './brush.js'

// Round bodies for drawings of one animal from all sides. A body is a ball pulled into shape; what is
// painted on it is given as seen from the side and wraps round it. Points are forward, up, to its right.
const rad=Math.PI/180,{sin,cos,sqrt,hypot,max}=Math
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// The eye looks from 13 degrees above. turn: 0 the animal looks to the right, 90 at the viewer, -90 away.
export function eye(turn){
  const c=cos(turn*rad),s=sin(turn*rad),C=cos(13*rad),S=sin(13*rad),right=[c,0,-s],up=[-s*S,C,-c*S],near=[s*C,S,c*C]
  return {right,up,near,see:p=>[dot(p,right),dot(p,up)]}
}
// A joint: its place, then turned to the side (yaw, + to its right) and up (pitch) in degrees.
export function joint(o,pitch=0,yaw=0,size=1){
  const c=cos(pitch*rad),s=sin(pitch*rad),C=cos(yaw*rad),S=sin(yaw*rad)
  const f=[c*C,s,c*S],u=[-s*C,c,-s*S],r=[-S,0,C]
  const turn=p=>[0,1,2].map(i=>p[0]*f[i]+p[1]*u[i]+p[2]*r[i])
  return {turn,back:v=>[dot(v,f),dot(v,u),dot(v,r)],at:p=>turn(p).map((v,i)=>o[i]+v*size)}
}
// front, back, high, wide: half sizes from the middle [forward, up]. slim: [a, b] how the height goes down
// to the back, 1+a*X-b*X*X; thin: the same for the width; sag: how far the back end hangs.
export function ball({middle=[0,0],front,back,high,wide,slim=[0,0],thin=slim,sag=0},{turn,back:local,at},{see,right,up,near}){
  const grow=([a,b],X)=>1+a*X-(X<0?b*X*X:0),slope=([a,b],X)=>a-(X<0?2*b*X:0)
  const drop=X=>X<0?-sag*X*X:0,dropping=X=>X<0?-2*sag*X:0
  const place=([X,Y,Z])=>at([middle[0]+X*(X>0?front:back),middle[1]+drop(X)+Y*high*grow(slim,X),Z*wide*grow(thin,X)])
  // The outermost point in a direction of the picture.
  function edge(mx,my){
    const [a,b,c]=local([0,1,2].map(i=>mx*right[i]+my*up[i]))
    let X=0,Y=0,Z=0
    // By far the most work of a drawing: plain numbers, no lists.
    for(let n=0;n<7;n++){
      const p=(X>0?front:back)*a+(dropping(X)+Y*high*slope(slim,X))*b+Z*wide*slope(thin,X)*c,q=high*grow(slim,X)*b,r=wide*grow(thin,X)*c,l=sqrt(p*p+q*q+r*r)||1
      X=p/l;Y=q/l;Z=r/l
    }
    return see(place([X,Y,Z]))
  }
  // A place of the side view on the surface: where it is on the picture. Behind the edge it goes to the edge.
  function lift(f,u,side){
    let X=(f-middle[0])/(f>middle[0]?front:back)
    if(Math.abs(X)>.999)X=Math.sign(X)*.999
    let Y=(u-middle[1]-drop(X))/high/grow(slim,X)
    const l=hypot(X,Y)
    if(l>1){X/=l;Y/=l}
    return surface(X,Y,side*sqrt(max(0,1-X*X-Y*Y)))
  }
  function surface(X,Y,Z){
    const nu=Y/high/grow(slim,X),nr=Z/wide/grow(thin,X)
    const nf=(X-(dropping(X)+Y*high*slope(slim,X))*nu-Z*wide*slope(thin,X)*nr)/(X>0?front:back)
    const normal=turn([nf,nu,nr]),facing=dot(normal,near)/hypot(...normal)
    return {facing,point:facing>=0?see(place([X,Y,Z])):null,mx:dot(normal,right),my:dot(normal,up)}
  }
  // The outline of a painted form, "over": how far it goes past the edge of the body.
  function around(all,over){
    if(!all.some(one=>one.point))return []
    const loop=all.map(one=>{
      if(one.point)return one.point
      const l=hypot(one.mx,one.my)||1,p=edge(one.mx/l,one.my/l)
      return [p[0]+one.mx/l*over,p[1]+one.my/l*over]
    })
    // All forms run the same way round, then forms that overlap make one.
    return [loop.reduce((sum,[x,y],i)=>{const [a,b]=loop[(i+1)%loop.length];return sum+x*b-a*y},0)<0?loop.reverse():loop]
  }
  const arc=(from,to,n)=>Array.from({length:n},(_,i)=>{const a=(from+(to-from)*i/(n-1))*rad;return edge(cos(a),sin(a))})
  return {lift,edge,
    outline:()=>arc(0,350,36),
    // The part of the painted form on one side (1 right, -1 left) that the eye sees, or nothing.
    patch:(text,side,over=0)=>around(sample(text).map(([f,u])=>lift(f,u,side)),over),
    // A stroke along the back from forward a to b, "aside" degrees from its middle.
    stroke(a,b,aside,side){
      const list=Array.from({length:5},(_,i)=>{
        const f=a+(b-a)*i/4,X=(f-middle[0])/(f>middle[0]?front:back)
        return lift(f,middle[1]+drop(X)+sqrt(1-X*X)*cos(aside*rad)*high*grow(slim,X),side)
      }).filter(one=>one.facing>.12).map(one=>one.point)
      return list.length>2?list:null
    },
    // Share of a form that the eye sees.
    seen(text,side){const all=sample(text);return all.filter(([f,u])=>lift(f,u,side).point).length/all.length},
    line(text,side){
      const list=sample(text,false).map(([f,u])=>lift(f,u,side)).filter(one=>one.facing>.06).map(one=>one.point)
      return list.length>2?list:null
    },
    // A round spot, r is its share of the ball.
    spot(f,u,r,side){
      const X=(f-middle[0])/(f>middle[0]?front:back),Y=(u-middle[1])/high,Z=side*sqrt(1-X*X-Y*Y),l=hypot(X,Z)
      return around(Array.from({length:14},(_,i)=>{
        const c=r*cos(i/7*Math.PI),s=r*sin(i/7*Math.PI),p=[X+c*Z/l-s*X*Y/l,Y+s*l,Z-c*X/l-s*Z*Y/l],k=hypot(...p)
        return surface(p[0]/k,p[1]/k,p[2]/k)
      }),0)
    },
    // The lower part, in the shade: a sickle as thick as "deep".
    under(deep){
      const low=arc(-172,-8,18)
      return [[...low.map(([x,y])=>[x,y-1]),...low.map(([x,y],i)=>[x*1,y+deep*(.55+.45*sin(i/17*Math.PI))]).reverse()]]
    }}
}
// The outline round some points.
export function hull(points){
  const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=list=>{
    const o=[]
    for(const q of list){
      while(o.length>1){const [a,b]=o.slice(-2);if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])>0)break;o.pop()}
      o.push(q)
    }
    return o.slice(0,-1)
  }
  return [...half(p),...half(p.reverse())]
}
