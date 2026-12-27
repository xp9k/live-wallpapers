// Stones close to the eye, as a mason leaves them: a flat margin round a rougher field, edges with pieces
// struck off, and the old mortar between them. Skin 'dressed': the tint of a corner holds a whole number,
// 256 times the number of the stone + 64 times the zone + the distance to the edge in steps of 1.5 mm.
import {add,clamp,dice,fbm,mix,noise,smooth} from './kit.js'
// Zones: 0 field, 1 margin along an upright edge, 2 margin along a level edge, 3 broken.
const code=(id,zone,edge)=>(id*256+zone*64+clamp(Math.floor(edge/.0015),0,63)+.5)/32767*2-1
const letters=['lr','bt','fn']

// faces: letters of the sides that are drawn (l r b t f n), coarse: those of them that hardly show.
// margin: width of the border, 0 without one. boss: how far the field stands out. chips: how many pieces are gone, big: the largest.
export function dressed(kit,x0,y0,z0,x1,y1,z1,{faces='nr',coarse='',seed=0,margin=.028,boss=.007,round=.006,chips=4,big=.03,cell=.0095,rough=.003}={}){
  const lo=[x0,y0,z0],hi=[x1,y1,z1],roll=dice(Math.floor(seed*7919)+3),id=Math.floor(seed*37.7)%126,r=Math.min(round,...lo.map((v,i)=>(hi[i]-v)/2.1)),s=seed*3.71
  const shown=axis=>[0,1].filter(k=>(faces+coarse).includes(letters[axis][k])),bites=[]
  // A blow takes a shell off: a ball, most of it outside, cuts into an edge between two sides that we see.
  const edges=[];for(let u=0;u<3;u++)for(let v=u+1;v<3;v++)for(const a of shown(u))for(const b of shown(v))edges.push([u,v,a,b])
  // Its upper and lower edges are open to blows as well, though nobody sees the bed itself.
  for(const v of [0,2])for(const b of shown(v))for(const a of [0,1])if(!shown(1).includes(a))edges.push([1,v,a,b])
  for(let i=0;i<chips&&edges.length;i++){
    const [u,v,a,b]=edges[Math.floor(roll()*edges.length)],w=3-u-v,deep=i?big*roll.in(.12,.45):big*roll.in(.5,1),R=deep*roll.in(3,9)+.02,k=roll.in(.35,1),l=roll.in(.35,1),q=Math.hypot(k,l),c=[0,0,0]
    c[w]=mix(lo[w],hi[w],roll()<.4?(roll()<.5?0:1):roll());c[u]=(a?hi[u]:lo[u])+(a?1:-1)*k/q*(R-deep);c[v]=(b?hi[v]:lo[v])+(b?1:-1)*l/q*(R-deep)
    bites.push([c,R])
  }
  const row=(a,b,step)=>{
    const l=b-a,m=margin&&l>margin*3?margin:0,first=m?[0,r*.4,r,(r+m)/2,m-.003,m+.004]:[0,r*.4,r,r+cell*.8],end=first[first.length-1]
    if(l<end*2.2){const n=Math.max(2,Math.round(l/step));return Array.from({length:n+1},(_,i)=>l*i/n)}
    const n=Math.max(1,Math.round((l-2*end)/step)),list=[...first];for(let i=1;i<n;i++)list.push(end+(l-2*end)*i/n)
    return [...list,...first.map(v=>l-v).reverse()]
  }
  kit.use('dressed')
  for(let axis=0;axis<3;axis++)for(let side=0;side<2;side++){
    const name=letters[axis][side],fine=faces.includes(name);if(!fine&&!coarse.includes(name))continue
    const u=(axis+1)%3,v=(axis+2)%3,step=fine?cell:cell*4,U=row(lo[u],hi[u],step),V=row(lo[v],hi[v],step),w=U.length,lu=hi[u]-lo[u],lv=hi[v]-lo[v],tints=new Float32Array(w*V.length)
    // Which of the two directions of this side is upright?
    const turned=u===1
    let o=0
    const put=(i,j)=>{
      const a=U[i],b=V[j],da=Math.min(a,lu-a),db=Math.min(b,lv-b),e=Math.min(da,db),p=[0,0,0];p[axis]=side?hi[axis]:lo[axis];p[u]=lo[u]+a;p[v]=lo[v]+b
      const q=p.map((c,k)=>clamp(c,lo[k]+r,hi[k]-r)),d=p.map((c,k)=>c-q[k]),l=Math.hypot(...d)||1,n=d.map(c=>c/l),[x,y,z]=p
      const field=margin?smooth(margin-.003,margin+.004,e):smooth(0,.03,e)
      let out=rough*(fbm(x*7+s,y*7+s,z*7+.3,3)+.5*noise(x*1.7+s,y*1.7,z*1.7+.6))+field*(boss*(.7+.45*noise(x*11+s,y*11,z*11+.2))+rough*.8*noise(x*34,y*34+s,z*34+.4))
      out-=.005*smooth(.014,.0,e)*Math.max(0,noise(x*17+s,y*17,z*17+.5)+.15)
      let at=q.map((c,k)=>c+n[k]*(r+out)),zone=margin&&e<margin?((da<db)!==turned?1:2):0
      // A free corner is rubbed pale, only against another stone it is dark: to that edge the skin counts.
      const free=(axis,k)=>faces.includes(letters[axis][k])?.011:0,near=Math.min(a+free(u,0),lu-a+free(u,1),b+free(v,0),lv-b+free(v,1))
      for(const [c,R] of bites){
        const t=[at[0]-c[0],at[1]-c[1],at[2]-c[2]],far=Math.hypot(...t),own=R+.0045*fbm(x*31+s,y*31,z*31+.7,3)
        if(far<own){at=add(c,t,own/far);if(own-far>.0015)zone=3}
      }
      tints[j*w+i]=code(id,zone,near)
      return at
    }
    kit.net(w-1,V.length-1,(a,b)=>put(Math.round(a*(w-1)),Math.round(b*(V.length-1))),{flip:!side,tone:(a,b)=>tints[Math.round(b*(V.length-1))*w+Math.round(a*(w-1))]})
  }
}
// What closes the joints of a footing from behind: dark stone, for lime below the ground is taken for the path.
export function behind(kit,x0,y0,z0,x1,y1,z1){kit.use('dressed',code(41,0,0));kit.box(x0,y0,z0,x1,y1,z1,0,'btf')}
// Old mortar on one side of a wall of such stones, a little behind their faces; here and there it has fallen out.
// at(a,b,deep) gives the place: a along, b upwards, deep behind the face.
export function mortar(kit,wide,y0,y1,at,{seed=0,cell=.012,flip=false}={}){
  kit.use('rubble',-1)
  kit.net(wide/cell,(y1-y0)/cell,(u,v)=>{
    const a=u*wide,b=mix(y0,y1,v),lost=smooth(.28,.5,fbm(a*2.3+seed,b*2.3,seed*.7+.3,3))
    return at(a,b,.019+.008*fbm(a*19,b*19+seed,.4,3)+.045*lost)
  },{flip})
}
