// Snow and ice as real bodies: cushions on ledges, sheets on roofs, icicles.
import {TAU,add,clamp,cross,dice,fbm,mix,noise,smooth,sub,unit} from './kit.js'

// The round edge of a cushion: 0 at its rim, 1 inside.
export const swell=t=>t<=0?0:t>=1?1:Math.sqrt(t*(2-t))
// A cushion on a flat top, corners x0,z0 and x1,z1.
export function cap(kit,x0,z0,x1,z1,y,{thick=.12,over=.03,seed=0,rough=.28,cell=kit.px*3.2,lean=0}={}){
  kit.use('snow')
  const edge=Math.min(thick*1.25,(x1-x0)/2+over,(z1-z0)/2+over),a=x0-over,b=x1+over,c=z0-over,d=z1+over
  const spread=(p,q)=>{const list=[],l=q-p,inner=l-2*edge,k=Math.max(1,Math.round(inner/cell)),e=clamp(Math.round(edge/cell*1.6),3,8);for(let i=0;i<e;i++)list.push(p+edge*(i/e)**1.7);for(let i=0;i<=k;i++)list.push(p+edge+inner*i/k);for(let i=e-1;i>=0;i--)list.push(q-edge*(i/e)**1.7);return list}
  const X=spread(a,b),Z=spread(c,d).reverse(),f=1/(thick*3.2)
  kit.net(X.length-1,Z.length-1,(u,v)=>{
    const x=X[Math.round(u*(X.length-1))],z=Z[Math.round(v*(Z.length-1))]
    // Distance from the rim, round at the corners.
    const dx=edge-Math.min(x-a,b-x),dz=edge-Math.min(z-c,d-z),near=dx>0&&dz>0?edge-Math.hypot(dx,dz):edge-Math.max(dx,dz)
    const wave=noise(x*f+seed*3.7,z*f+seed*1.3,.5),fine=noise(x*f*3.1+seed,z*f*3.1,.5)
    const h=thick*swell((near+wave*edge*.16*clamp(near/edge*4))/edge)*(1+rough*(wave*.7+fine*.22))*(1+lean*((x-a)/(b-a)-.5))
    // The rim curls under, so that nobody looks below it.
    if(near<=0)return [clamp(x,x0+.015,x1-.015),y-.035,clamp(z,z0+.015,z1-.015)]
    return [x+wave*over*.7,y+h,z+fine*over*.7]
  })
}
// Snow on a ledge: points along its inner edge, outs: directions out of the wall, depth of the ledge.
// Here and there it has fallen off. soft: it thins out towards its ends and gaps.
export function ledge(kit,points,outs,{depth=.15,thick=.09,over=.02,seed=0,gaps=.3,cell=kit.px*4,bank=1.35,soft=false}={}){
  kit.use('snow')
  const at=[0]
  for(let i=1;i<points.length;i++)at.push(at[i-1]+Math.hypot(...sub(points[i],points[i-1])))
  const length=at[at.length-1],n=Math.max(2,Math.round(length/cell)),freq=1/Math.max(.35,thick*5)
  let k=0
  const list=Array.from({length:n+1},(_,i)=>{const s=length*i/n;while(k<at.length-2&&s>at[k+1])k++;const t=clamp((s-at[k])/((at[k+1]-at[k])||1));return [add(points[k],sub(points[k+1],points[k]),t),unit(add(outs[k],sub(outs[k+1],outs[k]),t)),s]})
  kit.net(n,6,(u,v)=>{
    const [p,o,s]=list[Math.round(u*n)],w=noise(s*freq+seed*5.1,seed*2.3),fine=noise(s*freq*3.3+seed,seed*1.7+4),end=soft?smooth(0,1,Math.min(s,length-s)/(thick*(4+1.5*fine))):swell(Math.min(s,length-s)/(thick*1.2))
    const has=smooth(-.75+gaps*.9-(soft?.15:0),-.45+gaps*.9+(soft?.2:0),w+fine*(soft?.12:.3)+.12)*end,h=thick*(1+.4*w+(soft?.05:.15)*fine)*has,t=[1,1,.95,.82,.6,.3,0][Math.round(v*6)]*(soft?.25+.75*Math.sqrt(has):1),q=v<.2&&v>0?.18:swell(1-t)
    if(v===0)return add(add(p,o,depth-.02),[0,1,0],-.03)
    return add(add(p,o,t*(depth+over*(1+w)*has)),[0,1,0],h*(q*mix(bank,1,Math.min(1,t*2.4)))-(1-has)*.02)
  })
}
// A ledge along a line of the ground plan, outside on its right hand (as Kit.moulding).
export function ledgeLine(kit,way,y,options={}){
  if(options.soft){
    // One long cushion that goes round the corners.
    const points=[],outs=[],n=way.length-1
    for(let i=0;i<n;i++){
      const a=way[i],b=way[i+1],d=unit([b[0]-a[0],0,b[1]-a[1]]),o=[-d[2],0,d[0]],e=.05
      points.push([a[0]+d[0]*(i?e:0),y,a[1]+d[2]*(i?e:0)],[b[0]-d[0]*(i<n-1?e:0),y,b[1]-d[2]*(i<n-1?e:0)]);outs.push(o,o)
    }
    ledge(kit,points,outs,options);return
  }
  for(let i=0;i<way.length-1;i++){
    const a=way[i],b=way[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),o=[-(b[1]-a[1])/l,0,(b[0]-a[0])/l]
    ledge(kit,[[a[0],y,a[1]],[b[0],y,b[1]]],[o,o],{...options,seed:(options.seed??0)+i*1.7})
  }
}
// Snow on any surface: at(u,v) is the bare surface, depth(u,v,point) its thickness, below 0 it is bare there.
export function coat(kit,nu,nv,at,depth,{round=false,up=.35,flip=false}={}){
  kit.use('snow')
  nu=Math.round(nu);nv=Math.round(nv)
  const w=nu+1,P=[],put=(i,j)=>P[clamp(j,0,nv)*w+(round?(i+nu)%nu:clamp(i,0,nu))]
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(at(i/nu,j/nv))
  const bare=new Uint8Array(P.length)
  const Q=P.map((p,n)=>{
    const i=n%w,j=(n-i)/w,h=depth(i/nu,j/nv,p),k=unit(cross(sub(put(i+1,j),put(i-1,j)),sub(put(i,j+1),put(i,j-1)))),s=flip?-1:1
    if(h<=0)bare[n]=1
    const o=unit([k[0]*s,k[1]*s+up,k[2]*s])
    return add(p,o,h>0?h:Math.max(h,-.03))
  })
  kit.net(nu,nv,(u,v)=>Q[Math.round(v*nv)*w+Math.round(u*nu)],{round,flip,keep:(i,j)=>!(bare[j*w+i]&&bare[j*w+i+1]&&bare[(j+1)*w+i]&&bare[(j+1)*w+i+1])})
}
// A cushion on a sloping top of a buttress: from its low front edge y0, z0 to the back y1, z1.
export function drape(kit,x0,x1,y0,z0,y1,z1,{thick=.12,seed=0,cell=kit.px*4,over=.02}={}){
  const w=x1-x0+over*2,l=Math.hypot(y1-y0,z1-z0),e=thick*1.3
  coat(kit,Math.max(6,w/cell),Math.max(5,l/cell),(u,v)=>[mix(x0-over,x1+over,u),mix(y0,y1,v),mix(z0+over,z1,v)],(u,v)=>thick*swell((Math.min(u,1-u)*w+.004)/e)*swell((v*l+.004)/e)*(1+.35*noise(u*w*3+seed*3.1,v*l*3+seed)+.12*noise(u*w*9,v*l*9+seed)),{up:.6})
}
// Icicles along a line, in groups. long: the longest one.
export function icicles(kit,a,b,{long=.5,step=.09,seed=1,share=.7}={}){
  const roll=dice(seed),l=Math.hypot(...sub(b,a)),n=Math.floor(l/step)
  kit.use('ice')
  for(let i=0;i<n;i++){
    const t=(i+roll())/n,s=t*l,group=smooth(-.25,.65,noise(s*.9+seed*3.3,seed*1.9)+.25*noise(s*4+seed,7))
    if(roll()>share*(.25+group))continue
    const h=long*(.12+.88*group)*roll.in(.35,1),r=clamp(h*.055,.008,.028)*roll.in(.8,1.3),p=add(a,sub(b,a),t),lean=roll.in(-.03,.03)
    kit.net(5,4,(u,v)=>{const q=v**1.15,k=r*(1-q)*(1+.18*Math.sin(v*17+i))+.0015,c=u*TAU;return [p[0]+Math.sin(c)*k+lean*h*q,p[1]+.01-h*q,p[2]+Math.cos(c)*k]},{round:true,flip:true})
  }
}
