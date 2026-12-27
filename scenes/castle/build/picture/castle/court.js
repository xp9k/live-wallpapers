// The courtyard: snow with trodden paths, footprints and drifts, flagstones, a frozen fountain.
import {Kit,TAU,add,clamp,dice,fbm,mix,noise,smooth} from './kit.js'
import {fir,fountain,gallery,hall,hallAt,piers,statues} from './plan.js'
import {profiles,roll as bulge} from './masonry.js'
import {cap,coat,icicles,ledge,swell} from './snow.js'

const [fx,fz]=fountain.at
// Distance of a point from a line of points, and how far along it lies.
const along=(line,x,z)=>{
  let best=1e9,at=0,sum=0
  for(let i=0;i<line.length-1;i++){
    const [a,b]=line[i],[c,d]=line[i+1],u=c-a,v=d-b,l=u*u+v*v,t=clamp(((x-a)*u+(z-b)*v)/l),e=Math.hypot(x-a-u*t,z-b-v*t)
    if(e<best){best=e;at=sum+t*Math.sqrt(l)}
    sum+=Math.sqrt(l)
  }
  return [best,at]
}
const curve=(p,n=8)=>{const out=[];for(let i=0;i<p.length-1;i++)for(let k=0;k<n;k++){const t=k/n,[a,b,c,d]=[p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(p.length-1,i+2)]];out.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}out.push(p[p.length-1]);return out}
const wing=(()=>{const [a,b]=[gallery.near,gallery.corner],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return (s,o)=>[a[0]+(b[0]-a[0])*s/l-(b[1]-a[1])*o/l,a[1]+(b[1]-a[1])*s/l+(b[0]-a[0])*o/l]})()
const ringRound=(r,from,to,n=16)=>Array.from({length:n+1},(_,i)=>{const a=mix(from,to,i/n);return [fx+Math.sin(a)*r,fz+Math.cos(a)*r]})
// Doors: open bays of the gallery (7 behind, 4 on the left), the porch of the hall.
const backDoor=i=>[gallery.corner[0]+(gallery.right[0]-gallery.corner[0])*(i+.5)/9,gallery.right[1]]
const porch=hallAt(hall.length-19.1,2.4)
export const paths=[
  {line:curve([[-.4,-2],[.3,-8],[.1,-14],[1.1,-19],[fx-.4,fz+3.7]]),width:.95},
  {line:ringRound(3.55,-Math.PI,Math.PI,40),width:.72},
  {line:curve([[fx+.6,fz-3.4],[4.2,-34],[3.6,-40],[backDoor(7)[0],backDoor(7)[1]+.9]]),width:.8},
  {line:curve([[fx+3.4,fz-.6],[8.6,-27.6],[porch[0],porch[1]]]),width:.85},
  {line:curve([[fx-2.6,fz-2.6],[-2.4,-31.5],[-9,-35.5],[-16,-36.5],wing(16.65,.9)]),width:.62}
]
const tracks=[curve([[fx-3.3,fz+1.4],[-1.1,-23.6],[-2.4,-21.2]]),curve([[4.4,-7.4],[3.2,-12],[4.4,-17],[8.2,-21.5],[porch[0]-.6,porch[1]+.8]]),curve([[-4.6,-8],[-3.6,-12.6],[-3.9,-17]])]
// Single steps: [x, z, direction, length, width, depth].
const steps=(()=>{
  const roll=dice(77),list=[],walk=(line,step,off,size,depth,spread=0)=>{
    let sum=0,next=0,side=1
    for(let i=0;i<line.length-1;i++){const [a,b]=line[i],[c,d]=line[i+1],l=Math.hypot(c-a,d-b),u=(c-a)/l,v=(d-b)/l
      while(next<sum+l){const t=next-sum,o=side*off+roll.in(-spread,spread)+roll.in(-.03,.03);list.push([a+u*t-v*o,b+v*t+u*o,Math.atan2(u,v)+roll.in(-.12,.12)+side*.1,size[0]*roll.in(.92,1.06),size[1]*roll.in(.92,1.06),depth*roll.in(.75,1.15)]);side=-side;next+=step*roll.in(.88,1.12)}
      sum+=l}}
  for(const p of paths)for(let n=0;n<Math.round(p.width*9);n++)walk(p.line,.68,.12,[.145,.056],.042,p.width*.72)
  for(const t of tracks)walk(t,.7,.13,[.15,.06],.12)
  // A hare went across the snow in front: groups of four small prints.
  const hare=curve([[-5.2,-9.4],[-2.6,-10.6],[1.9,-10.2],[5.4,-13.4],[6.6,-18]])
  for(let i=4;i<hare.length-1;i+=1){const [a,b]=hare[i],[c,d]=hare[i+1],q=Math.atan2(c-a,d-b),s=Math.sin(q),e=Math.cos(q);for(const [f,o,l] of [[.16,.06,.06],[.17,-.07,.06],[-.06,.018,.032],[-.18,-.02,.032]])list.push([a+s*f+e*o,b+e*f-s*o,q,l,l*.5,.07])}
  return list
})()
const cells=new Map(),key=(x,z)=>Math.floor(x*2)*4096+Math.floor(z*2)
for(const s of steps)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=key(s[0]+i*.5,s[1]+j*.5);let c=cells.get(k);if(!c)cells.set(k,c=[]);if(!c.includes(s))c.push(s)}
const hallWall=[hallAt(0),hallAt(hall.length)],gable=[hall.corner,[hall.corner[0]+11*Math.cos(hall.turn),hall.corner[1]-11*Math.sin(hall.turn)]]
// Height of the snow. 0 is where it lies untouched.
export function ground(x,z){
  const free=smooth(fir.clear-.6,fir.clear+1.6,Math.hypot(x-fir.at[0],z-fir.at[1]))
  let h=(.055*noise(x*.32,z*.32)+.03*noise(x*.9+5,z*.9)+.012*noise(x*2.7,z*2.7+3))*(.25+.75*free)
  // Drifts: against walls, plinths and piers, higher here and lower there.
  const drift=(d,high,wide)=>d<wide?high*(1-d/wide)**2*(.72+.5*noise(x*.55+9,z*.55)):0
  const wall=along(hallWall,x,z)[0],end=along(gable,x,z)[0],back=z-gallery.right[1],left=along([gallery.near,gallery.corner],x,z)[0]
  h+=drift(wall,.62,1.9)+drift(end,.85,2.3)+drift(Math.max(0,back),.5,1.7)+drift(left,.55,1.8)+drift(Math.max(0,Math.hypot(x-fx,z-fz)-fountain.radius-.45),.12,.6)
  for(const [a,b] of statues)h+=drift(Math.hypot(Math.max(0,Math.abs(x-a)-.96),Math.max(0,Math.abs(z-b)-.52)),.26,.9)
  for(const [a,b] of piers)h+=drift(Math.hypot(Math.max(0,Math.abs(x-a)-.61),Math.max(0,Math.abs(z-b)-.61)),.34,1)
  // Paths: trodden down, uneven at the rim, crumbs of snow thrown aside.
  let deep=0,rim=0
  for(const p of paths){
    const [d]=along(p.line,x,z),w=p.width*(1+.16*noise(x*1.1+3,z*1.1)+.1*noise(x*3.3,z*3.3))
    if(d>w+1)continue
    deep=Math.max(deep,smooth(w+.13,w-.2,d));rim=Math.max(rim,smooth(w-.02,w+.12,d)*smooth(w+.55,w+.12,d))
  }
  const lumps=fbm(x*6.2,z*6.2,.5,3)
  // Between the flagstones (see flags) the snow is trodden in and fills the joints.
  const row=(-7.4-z)/.66,line=(x+3.4-(Math.abs(Math.floor(row))%2)*.46)/.92,joint=smooth(.06,.015,Math.min(Math.abs(row-Math.round(row))*.66,Math.abs(line-Math.round(line))*.92))
  h=mix(h+rim*(.05+.05*lumps),h*.25-.187+.026*lumps+.012*noise(x*17,z*17)+.014*joint,deep)
  const near=cells.get(key(x,z))
  if(near)for(const [a,b,q,l,w,depth] of near){
    const s=Math.sin(q),c=Math.cos(q),u=((x-a)*s+(z-b)*c)/l,v=((x-a)*c-(z-b)*s)/w,waist=1-.18*Math.cos(u*3+.6),r=Math.sqrt(u*u+(v/waist)**2)
    if(r<1.55)h+=(-depth*smooth(1.04,.8,r)+depth*.2*smooth(1.0,1.12,r)*smooth(1.5,1.12,r))*(1-.45*deep)
  }
  return h
}

export function courtyard(lamps,{strings}){
  const kit=new Kit(.0105)
  // The net follows the picture: cells of equal size on it, small near to us.
  const top=526,low=726,nu=1120,nv=285,z=v=>-820*2.3/(mix(low,top,v)-492)
  kit.use('ground')
  kit.net(nu,nv,(u,v)=>{const d=z(v),x=(mix(-6,1286,u)-640)*-d/820;return [x,ground(x,d),d]})
  flags()
  basin()
  // Lanterns on wires, from the gallery to the hall.
  const high=(s,y,o=.15)=>{const [x,z]=hallAt(s,o);return [x,y,z]}
  const left=(s,y)=>{const [x,z]=wing(s,.35);return [x,y,z]}
  strings.push({from:[-8.9,5.25,gallery.right[1]+.4],to:high(14.2,7.6),sag:1.3,count:7},{from:[1.2,5.25,gallery.right[1]+.4],to:high(5.4,7.6),sag:1.1,count:6},{from:left(1.2,5.2),to:high(.35,7.6),sag:1.9,count:11})
  return kit

  // Worn flagstones look out of the paths.
  function flags(){
    const roll=dice(5)
    for(let i=0;i<17;i++)for(let j=0;j<44;j++){
      const w=.92,x=-3.4+i*w+(j%2)*w*.5,q=-7.4-j*.66
      let d=9;for(const p of paths)d=Math.min(d,along(p.line,x+w/2,q-.33)[0]-p.width)
      if(d>.1||Math.hypot(x+w/2-fx,q-.33-fz)<fountain.radius+.3)continue
      const y=-.2+roll.in(-.007,.02);kit.use('rubble',roll.in(-1,1));kit.stone(x+.007,y-.1,q-.655,x+w-.007,y,q-.005,{round:.013,rough:.006,seed:roll()*50,chip:.03,without:'bf',cell:.075})
    }
  }
  function basin(){
    kit.place([fx,ground(fx,fz+3)-.02,fz],.12,k=>{
      const r=fountain.radius,n=8,edge=q=>Array.from({length:n},(_,i)=>{const a=-(i+.5)*TAU/n,c=q/Math.cos(Math.PI/n);return [Math.sin(a)*c,Math.cos(a)*c]}).reverse(),side=q=>2*q*Math.tan(Math.PI/n),roll=dice(8)
      const each=(q,draw)=>{for(let i=0;i<n;i++){const a=i*TAU/n;k.place([Math.sin(a)*q,0,Math.cos(a)*q],a,g=>draw(g,side(q),i,a))}}
      // Step, wall of the basin with sunk panels, moulded rim.
      each(r+.42,(g,s,i)=>{for(let c=0;c<2;c++){g.use('trim',roll.in(-.8,.8));g.stone(mix(-s/2,s/2,c/2)+.004,-.1,-.5,mix(-s/2,s/2,(c+1)/2)-.004,.2,0,{round:.025,rough:.007,seed:i*3+c,chip:.04,cell:.034,without:'bf'})}
        ledge(g,[[-s/2,.2,-.44],[s/2,.2,-.44]],[[0,0,1],[0,0,1]],{depth:.44,thick:.13,seed:i*2.3,gaps:-.25})})
      each(r,(g,s,i)=>{
        g.use('limestone',roll.in(-.5,.5));g.box(-s/2,.18,-.3,s/2,.92,0,.0,'btf')
        for(let c=0;c<2;c++){const a=mix(-s/2,s/2,c/2)+.07,b=mix(-s/2,s/2,(c+1)/2)-.07;g.use('trim',roll.in(-.7,.7))
          g.box(a,.3,-.05,b,.36,.045,.012);g.box(a,.78,-.05,b,.84,.045,.012);g.box(a,.36,-.05,a+.06,.78,.045,.012);g.box(b-.06,.36,-.05,b,.78,.045,.012)
          // A carved star in every panel.
          const m=(a+b)/2;g.use('trim',.2);for(let q=0;q<8;q++){const t=q*TAU/8,e=.155,w=.032,C=Math.cos(t),S=Math.sin(t);g.poly([[m,.57,.05],[m+C*e*.4+S*w,.57+S*e*.4-C*w,.022],[m+C*e,.57+S*e,.008]]);g.poly([[m,.57,.05],[m+C*e,.57+S*e,.008],[m+C*e*.4-S*w,.57+S*e*.4+C*w,.022]])}}
        g.use('trim');g.place([-s/2,0,-.02],-TAU/16,q=>q.lathe([[.1,.2],[.1,.28],[.07,.32],[.062,.8],[.1,.86],[.1,.92]],{sides:12}))
      })
      k.use('trim',.15);k.moulding([[-.02,0],[.05,.02],[.07,.06],[.13,.09],[.16,.13],[.16,.2],[.12,.25],[-.32,.27]],edge(r),.9,{closed:true,joint:.95,random:dice(4)})
      each(r+.13,(g,s,i)=>{const u=s*.992;ledge(g,[[-u/2,1.165,-.42],[u/2,1.165,-.42]],[[0,0,1],[0,0,1]],{depth:.41,thick:.17,seed:i*3.1+4,gaps:-1,bank:.9,over:.03})
        icicles(g,[-u/2,1.0,.02],[u/2,1.0,.02],{long:.34,step:.05,seed:i+11,share:.55})})
      // Ice and blown snow in the basin.
      k.use('ice');k.net(48,8,(u,v)=>{const a=u*TAU,q=(1-v)*(r-.2);return [Math.sin(a)*q,.8+.006*noise(q*4,a*3),Math.cos(a)*q]},{round:true})
      coat(k,120,40,(u,v)=>{const a=u*TAU,q=mix(r-.2,.3,v);return [Math.sin(a)*q,.8,Math.cos(a)*q]},(u,v)=>{const a=u*TAU,x=Math.sin(a)*(1-v),y=Math.cos(a)*(1-v),f=.25+fbm(x*2.6+3,y*2.6,.5,3)*1.1+.5*smooth(.25,0,v);return f<=0?f*.1:.12*swell(f/.5)},{round:true,up:1})
      // Shaft, two bowls, a stone fir cone on the top.
      k.use('trim',-.1);k.lathe([[.42,.7],[.42,.86],[.34,.92],[.3,1.0],[.2,1.1],[.17,1.25],...bulge(.17,1.3,1.5,.09),[.15,1.55],[.14,1.7],[.2,1.8],[.28,1.86]],{sides:48})
      const bowl=(y,q,h)=>[[q*.18,y],[q*.3,y+h*.06],[q*.55,y+h*.25],[q*.8,y+h*.55],[q*.93,y+h*.8],[q*.96,y+h*.9],[q*1.0,y+h*.93],[q*1.02,y+h],[q*.99,y+h*1.07],[q*.92,y+h*1.05]]
      for(const [y,q,h,m] of [[1.84,1.08,.42,16],[2.72,.6,.27,12]]){
        k.use('trim',.1);k.net(m*8,14,(u,v)=>{const p=bowl(y,q,h),t=v*(p.length-1),i=Math.min(p.length-2,Math.floor(t)),a=u*TAU,f=1+.05*smooth(.1,.4,v)*smooth(.95,.7,v)*Math.abs(Math.cos(a*m/2)),r0=mix(p[i][0],p[i+1][0],t-i),y0=mix(p[i][1],p[i+1][1],t-i);return [Math.sin(a)*r0*f,y0,Math.cos(a)*r0*f]},{round:true})
        // Frozen water: curtains of ice from the rim, a dome of snow in the bowl.
        coat(k,96,20,(u,v)=>{const a=u*TAU,c=mix(q*1.03,.1,v);return [Math.sin(a)*c,y+h*1.05,Math.cos(a)*c]},(u,v)=>.17*swell((v+.01)/.24)*(1+.3*noise(Math.sin(u*TAU)*3,Math.cos(u*TAU)*3,v*2+.5)),{round:true,up:1})
        for(let i=0;i<48;i++){const a=i/48*TAU,b=(i+1)/48*TAU;icicles(k,[Math.sin(a)*q,y+h*.95,Math.cos(a)*q],[Math.sin(b)*q,y+h*.95,Math.cos(b)*q],{long:q*.62,step:.034,seed:q*9+i*.13,share:1})}
        for(let i=0;i<7;i++){const a=i*2.399+q,w=roll.in(.05,.12),l=(y-(q>1?.8:2.2))*roll.in(.55,.98);k.use('ice');k.net(18,22,(u,v)=>{const t=(u-.5)*2,b=a+t*w/q*(1+.8*v*v)*(1-.45*v),o=q*(1.0+.02*Math.sin(v*7+i))+.03*(1-t*t)*(1+.35*Math.sin(u*31+v*3))-v*.05;return [Math.sin(b)*o,y+h*.98-v*l,Math.cos(b)*o]},{flip:true})}
      }
      k.use('trim');k.lathe([[.12,2.2],[.1,2.3],...bulge(.09,2.32,2.44,.05),[.08,2.5],[.08,2.62],[.13,2.7]],{sides:32})
      k.lathe([[.14,2.95],[.09,3.02],[.075,3.12],[.13,3.2],[.13,3.25],[.1,3.28]],{sides:24})
      for(let row=0;row<9;row++)for(let i=0;i<9;i++){const t=row/8,a=(i+row*.5)/9*TAU,q=.165*Math.sin(Math.PI*(.2+t*.72))**.8,y=3.3+t*.42;k.use('trim',noise(i*1.3,row*1.7)*.6);k.place([Math.sin(a)*q*.72,y,Math.cos(a)*q*.72],a,g=>g.net(6,5,(u,v)=>{const s=(u-.5)*2;return [s*.052*(1-v**2.2)*(1-t*.35),v*.085-.02,q*.3+.035*v*(1.5-v)*1.4+.016*(1-s*s)]}))}
      k.use('snow');k.net(24,10,(u,v)=>{const a=u*TAU,q=.135*Math.cos(v*Math.PI/2)**.7;return [Math.sin(a)*q,3.66+.13*Math.sin(v*Math.PI/2)+.02*noise(a*2,v*3),Math.cos(a)*q]},{round:true})
    })
  }
}
