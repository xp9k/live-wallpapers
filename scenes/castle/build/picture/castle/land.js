// What lies behind the castle: its hill, a snowy fir forest, mountains.
import {Kit,TAU,clamp,dice,fbm,mix,noise,smooth} from './kit.js'
import {clockTower,lantern} from './plan.js'

// Mountains: place on the picture (points from the left), distance, height in metres, width.
const peaks=[[30,1700,330,900],[205,2000,520,1050],[345,2500,520,1000],[480,2300,400,800],[600,2700,560,1200],[770,2900,520,1100],[905,2300,500,980],[1015,2700,720,1250],[1190,2100,470,1000],[1330,1900,440,1000]]
  .map(([p,d,h,w])=>({x:(p-640)/820*d,z:-d,h,w}))
const ridged=(x,y,z,n=4)=>{let sum=0,a=1,all=0,last=1;for(let o=0;o<n;o++){const q=noise(x,y,z),v=(1-Math.sqrt(q*q+.004))**2;sum+=a*v*last;all+=a;last=clamp(v*1.4);a*=.46;x=x*2.07+7.3;y=y*2.07+1.9}return sum/all}
// Old mountains: broad backs with spurs running down, worn soft by ice.
function high(x,z){
  const wx=x+150*noise(x*.0016,z*.0016+4),wz=z+150*noise(x*.0016+8,z*.0016)
  let h=0
  for(const p of peaks){const d=Math.hypot(wx-p.x,(wz-p.z)*.85)/p.w;if(d<1){
    // Ribs and gullies run down from every top.
    const a=Math.atan2(wx-p.x,wz-p.z)*2.3+p.x*.01,edge=v=>Math.max(0,1-Math.sqrt(v*v+.006)),rib=edge(noise(a,d*2.4+p.w*.01))**1.6+.5*edge(noise(a*2.6,d*5+3))**1.6
    const s=(1-d)**1.35*p.h*(.84+.2*rib*smooth(0,.16,d));h=Math.max(h,s)+Math.min(h,s)*.2}}
  return h*(.86+.24*ridged(x*.0021+2,z*.0021,.5))+(4+h*.035)*fbm(x*.011,z*.011,.5,3)+(1+h*.012)*fbm(x*.036,z*.036,.5,2)
}
// The land from the wall of the courtyard to the mountains.
export function land(x,z){
  const d=-z,knoll=(a,b,h,w)=>h*Math.exp(-((x-a)**2+(z-b)**2)/w/w)
  let h=-1+smooth(52,75,d)*3
  h+=knoll(3,-112,12.5,30)+knoll(-34,-100,11,22)+knoll(34,-104,11,22)
  h+=smooth(150,520,d)*(26+22*noise(x*.006,z*.006+2))+smooth(330,1100,d)*46*(1+.5*noise(x*.003+5,z*.003))
  h+=1.6*fbm(x*.045,z*.045,.5,4)*smooth(55,80,d)+smooth(380,800,d)*high(x,z)
  return h
}
const mixed=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
// Points of the picture that the buildings in front cover in any case: nothing behind them is made.
const covered=(p,y)=>p>1168||p>785&&y>392-(p-785)*.54||y>400||p>708&&p<762&&y>120&&y<365||p>552&&p<610&&y>200&&y<380||p<78&&y>330||Math.abs(p-418)<(y-90)*.17
export function background(){
  const kit=new Kit(.2),roll=dice(12)
  relief(53,420,300,440,(x,y,z,steep)=>(steep-1.35-.5*noise(x*.2,z*.2))*1.2,.5)
  relief(380,3200,960,920,(x,y,z,steep)=>(Math.min(steep,1.5)-1.12-.55*fbm(x*.008,y*.014,z*.008+.5,3)-.95*fbm(x*.05+y*.012,y*.009,z*.05+.5,3)-.4*noise(x*.012,y*.075+x*.01,z*.012+.5)-.3*smooth(240,70,y))*8,3.2)
  forest()
  return kit

  // A net that follows the picture: columns of equal width, rows closer where we are near.
  // What the land itself hides is left out. bare: metres by which the rock stands out of the snow, below 0
  // the snow is so much deeper; both are drawn, their border is where they meet.
  function relief(d0,d1,rows,columns,bare,most){
    const w=columns+1,P=new Float32Array(w*(rows+1)*3),N=new Float32Array(w*(rows+1)*3),seen=new Uint8Array(w*(rows+1)),top=new Float32Array(w).fill(1e9)
    for(let j=0;j<=rows;j++){const d=d0*(d1/d0)**(j/rows);for(let i=0;i<w;i++){const o=(j*w+i)*3,x=(mix(-12,1292,i/columns)-640)/820*d,y=land(x,-d);P[o]=x;P[o+1]=y;P[o+2]=-d
      const s=492-820*(y-2.3)/d;if(s<top[i]+.8){seen[j*w+i]=covered(mix(-12,1292,i/columns),s+8)?0:1;top[i]=Math.min(top[i],s)}}}
    // A row seldom meets a crest exactly: put its point on the true sky line, or the crest gets teeth.
    const high1=(i,j)=>{const o=(j*w+i)*3;return (P[o+1]-2.3)/-P[o+2]}
    for(let j=1;j<rows;j++)for(let i=0;i<w;i++)if(seen[j*w+i]&&high1(i,j)>=high1(i,j-1)&&high1(i,j)>high1(i,j+1)){
      const o=(j*w+i)*3,da=-P[o-w*3+2],db=-P[o+w*3+2];let best=high1(i,j)
      for(let k=1;k<12;k++){const d=mix(da,db,k/12),x=(mix(-12,1292,i/columns)-640)/820*d,y=land(x,-d);if((y-2.3)/d>best){best=(y-2.3)/d;P[o]=x;P[o+1]=y;P[o+2]=-d}}
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<w;i++){
      const o=(j*w+i)*3,a=(j*w+Math.max(0,i-1))*3,b=(j*w+Math.min(columns,i+1))*3,c=(Math.max(0,j-1)*w+i)*3,e=(Math.min(rows,j+1)*w+i)*3
      const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[e]-P[c],vy=P[e+1]-P[c+1],vz=P[e+2]-P[c+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)
      N[o]=x/l;N[o+1]=y/l;N[o+2]=z/l
    }
    const out=new Float32Array(w*(rows+1));for(let i=0;i<out.length;i++)if(seen[i]||seen[i+1]||seen[i+w]||seen[i-w]||seen[i-1]||seen[i+w+1]||seen[i-w-1]||seen[i-w+1]||seen[i+w-1]){const o=i*3,ny=N[o+1];out[i]=clamp(bare(P[o],P[o+1],P[o+2],Math.sqrt(Math.max(0,1-ny*ny))/Math.max(.05,ny)),-most,most)}
    // Soft steps only, or the crests would get teeth.
    for(let pass=0;pass<1;pass++){const old=out.slice();for(let j=1;j<rows;j++)for(let i=1;i<columns;i++){const o=j*w+i;out[o]=(old[o]*2+old[o-1]+old[o+1]+old[o-w]+old[o+w])/6}}
    for(const skin of ['rock','snow']){
      const s=skin==='snow'?-1:1,map=new Map(),p=[],n=[],index=[],tints=[]
      const corner=i=>{let k=map.get(i);if(k===undefined){k=map.size;map.set(i,k);p.push(P[i*3],P[i*3+1]+(s<0?-out[i]:0),P[i*3+2]);n.push(N[i*3],N[i*3+1],N[i*3+2]);tints.push(s>0?fbm(P[i*3]*.006,P[i*3+1]*.05,P[i*3+2]*.006+.5,3)*1.6+.9*noise(P[i*3]*.05,P[i*3+1]*.02,P[i*3+2]*.05):0)}return k}
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
        const a=j*w+i,b=a+1,c=a+w,d=c+1
        if(!seen[a]&&!seen[b]&&!seen[c]&&!seen[d])continue
        for(const t of [[a,b,d],[a,d,c]])if(Math.max(...t.map(q=>out[q]*s))>-most*.2)index.push(...t.map(corner))
      }
      kit.use(skin);kit.mesh(p,n,index,tints)
    }
    // Where a crest runs aslant over the rows there are notches between its points: close them from top to top.
    const crest=(i,j)=>j>0&&j<rows&&seen[j*w+i]&&high1(i,j)>=high1(i,j-1)&&high1(i,j)>high1(i,j+1)
    for(let j=1;j<rows;j++)for(let i=0;i<columns;i++)if(crest(i,j))for(let k=0;k<30;k++){
      const m=j+(k%2?-1:1)*Math.ceil(k/2);if(!crest(i+1,m)||Math.abs(high1(i,j)-high1(i+1,m))>.0028)continue
      const a=j*w+i,b=m*w+i+1,snow=out[a]+out[b]<0,q=(o,down)=>[P[o*3],P[o*3+1]+Math.max(0,-out[o])-down,P[o*3+2]],n=o=>[N[o*3],N[o*3+1],N[o*3+2]]
      kit.use(snow?'snow':'rock');kit.mesh([...q(a,9),...q(b,9),...q(b,0),...q(a,0)],[...n(a),...n(b),...n(b),...n(a)],[0,1,2,0,2,3],[0,0,0,0]);break
    }
  }

  function forest(){
    // Near trees behind the walls: [place on the picture, distance, height].
    for(const [p,d,h] of [[16,74,18],[58,86,22],[104,70,16],[139,90,26],[171,102,23],[196,79,18],[233,74,13],[262,120,24],[300,128,27],[528,88,15],[549,96,19],[672,126,17],[694,132,20],[655,138,21],[714,140,18],[818,88,17],[934,104,22],[962,112,20],[1012,98,18]]){
      const x=(p-640)/820*d;tree(x,land(x,-d)-.6,-d,h,2)}
    const hides=(p,d,y,h)=>[-.12,0,.12].every(k=>covered(p+k*h*820/d,492-820*(y+h*(k?.45:1)-2.3)/d+9))
    // The wood on the slopes, thinner towards the rocks, smaller with the distance.
    let count=0
    for(let n=0;n<90000&&count<3200;n++){
      const d=130*(2000/130)**Math.sqrt(roll()),p=roll.in(-10,1290),x=(p-640)/820*d,z=-d
      const clear=noise(x*.013+3,z*.013)+.4*noise(x*.05,z*.05);if(clear<-.12+.3*smooth(900,2000,d))continue
      if(Math.hypot(x-lantern.at[0],z-lantern.at[1])<20||Math.hypot(x-clockTower.at[0],z-clockTower.at[1])<14)continue
      const y=land(x,z);if(y>170+200*smooth(700,1500,d)+130*noise(x*.006,z*.006))continue
      if(Math.abs(land(x+3,z)-y)+Math.abs(land(x,z+3)-y)>5.6)continue
      const tall=roll.in(11,24)*(d>600?.8:1);if(hides(p,d,y,tall))continue
      tree(x,y-.5,z,tall,d<220?1:d<750?0:-1);count++
    }
  }
  // A fir under snow. fine: 2 near, 1 middle, 0 far, -1 only a jagged cone.
  function tree(x,y,z,h,fine){
    const r=h*roll.in(.14,.2),lean=roll.in(-.015,.015)*h,start=roll()*9,tiers=fine===2?34:fine===1?15:fine===0?10:6,round=fine===2?14:fine===1?9:fine===0?7:5,grow=roll()*30,axis=t=>[x+lean*t*t,y+h*t,z]
    if(fine>0){kit.use('bark');kit.rod([axis(0),axis(.5),axis(.97)],t=>h*.012*(1-t*.96),{sides:5})}
    for(let k=0;k<tiers;k++){
      const t=.06+.925*(k/(tiers-1))**.9,reach=(r*(1-t)**.82*(k%2?1:.86)+h*.005)*(1+.22*noise(t*7+grow,grow)),c=axis(t),drop=h*.9/tiers*(1.15+.3*(1-t))
      for(let i=0;i<round;i++){
        const a=start+k*1.27+i/round*TAU+roll.in(-.2,.2);if(Math.cos(a)<-.35||roll()<.05)continue          // the back is not seen, some boughs are gone
        const l=reach*roll.in(.72,1.12),e=[Math.sin(a),0,Math.cos(a)],s=[Math.cos(a),0,-Math.sin(a)],w=l*(fine===2?.3:fine?.36:.55)*roll.in(.85,1.15),sag=drop*roll.in(.8,1.15)
        const at=(u,v,up=0)=>[c[0]+e[0]*l*u+s[0]*w*v,c[1]-sag*(u**1.35)*.95+up-Math.abs(v)*sag*.22,c[2]+e[2]*l*u+s[2]*w*v]
        const load=clamp(.62+.75*noise(k*.7+start,i*1.3+x)+.12*t),tone=roll.in(-1,1)
        if(fine>0){
          // A bough: twigs on both sides of its rib, the tip, on each a ridge of snow; some have dropped it.
          const twigs=fine===2?6:3,spray=(u0,v0,u1,v1,dip,wide)=>{
            const p=at(u0,v0),q=at(u1,v1,-dip),m=at(mix(u0,u1,.55),mix(v0,v1,.55),-dip*.35),du=(v1-v0)*wide*.5*w/l,dv=(u1-u0)*wide*.5*l/w,a=[0,1,2].map(i=>m[i]-e[i]*l*du+s[i]*w*dv),b=[0,1,2].map(i=>m[i]+e[i]*l*du-s[i]*w*dv)
            kit.use('forest',tone+roll.in(-.3,.3));kit.poly([p,b,q]);kit.poly([p,q,a])
            if(roll()>load*1.15)return
            // The ridge: two slopes, narrower than the twig, lumpy.
            const k=roll.in(.5,.95),g=h*roll.in(.0035,.0075),lift=i=>i+h*.0012,A=mixed(m,a,k),B=mixed(m,b,k),t=mixed(p,q,roll.in(.8,1)),o=mixed(p,q,.06),r=[m[0],lift(m[1])+g,m[2]];o[1]=lift(o[1])+g*.5;t[1]=lift(t[1]);A[1]=lift(A[1]);B[1]=lift(B[1])
            kit.use('snow');kit.poly([o,B,r]);kit.poly([B,t,r]);kit.poly([o,r,A]);kit.poly([A,r,t])
          }
          for(let q=0;q<twigs;q++)for(const m of [-1,1]){const u=(q+.25+roll.in(-.15,.15)+(m>0?.3:0))/twigs*.86,far=(1-u*.72)*roll.in(.75,1.15)
            spray(u,0,u+.34*far,m*far*1.05,sag*roll.in(.1,.34),fine===2?.34:.5)}
          spray(.02,0,.6,0,0,.13);spray(.55,0,1.04,roll.in(-.08,.08),sag*.05,.3)
        }else{
          const p=[at(0,0,sag*.1),at(.72,-1),at(1,0),at(.72,1)];kit.use('forest',tone);kit.poly([...p].reverse());kit.poly(p)
          if(load>.42){const lift=h*.007,g=.2+.55*load;kit.use('snow');kit.poly([at(.08,0,sag*.1+lift),at(.66,-g,lift),at(.96*load+.02,0,lift),at(.66,g,lift)])}
        }
      }
    }
    if(fine>=0){kit.use('forest');kit.rod([axis(.95),axis(1.012)],t=>h*.0028*(1.15-t),{sides:4})}
  }
}
