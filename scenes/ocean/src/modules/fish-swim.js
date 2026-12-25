import {view,at as place} from './layout.js'
import {height,normal} from './terrain.js'
import {surge,pulse,heading} from './current.js'
import {water} from './medium.js'
import {random,mix,smooth} from './noise.js'
import {names} from './fish-bodies.js'

// How the fish live. Every fish wants to go somewhere, turns towards it by bending its body and swims forwards:
// nothing slides sideways. The habits differ: swarms stream to and fro over their coral and pick food, pairs
// and single fish roam from colony to colony and peck, clownfish stay with their anemone, a school passes by.
const most=480,cell=.45,pi=Math.PI
// size: metres without the tail, cruise and dart: m/s, turn: radians/s, beat: lengths per stroke of the tail,
// row: share of the work that the breast fins do, down: how steeply it pecks.
const manners={
  butterfly:{size:[.125,.14],cruise:.32,dart:.6,turn:3,beat:.7,row:.6,down:.35},
  anthias:{size:[.066,.09],cruise:.27,dart:.65,turn:5,beat:.75,row:.3,down:0},
  male:{size:[.095,.115],cruise:.33,dart:.8,turn:4.4,beat:.75,row:.3,down:0},
  chromis:{size:[.052,.075],cruise:.21,dart:.6,turn:5,beat:.75,row:.45,down:0},
  clown:{size:[.07,.088],cruise:.19,dart:.35,turn:5,beat:.45,row:.6,down:0},
  tang:{size:[.14,.17],cruise:.46,dart:.8,turn:2.6,beat:.8,row:.7,down:.6},
  idol:{size:[.14,.16],cruise:.34,dart:.5,turn:2.5,beat:.75,row:.5,down:.4},
  parrot:{size:[.25,.31],cruise:.46,dart:.7,turn:1.9,beat:.8,row:1,down:.75},
  sergeant:{size:[.1,.13],cruise:.31,dart:.7,turn:3.8,beat:.75,row:.4,down:0},
  wrasse:{size:[.12,.16],cruise:.45,dart:.7,turn:3.2,beat:.8,row:1,down:.6},
  fusilier:{size:[.21,.27],cruise:.95,dart:1.4,turn:2.2,beat:.85,row:0,down:0}}
const amounts={none:[],few:[2,16,2,12,4,2,1,1,0,2,18],some:[2,38,8,30,8,4,1,1,9,4,55],many:[2,78,14,50,12,6,2,2,16,8,110],most:[4,130,22,80,16,8,2,3,25,10,180]}
export const crowd=amount=>names.map((name,k)=>(amounts[amount]??amounts.some)[k]??0)

export function swimming({spots,obstacles,spotsOf,light}){
  const field=()=>new Float32Array(most)
  const x=field(),y=field(),z=field(),yaw=field(),pitch=field(),roll=field(),spin=field(),speed=field(),climb=field()
  const phase=field(),beat=field(),stroke=field(),open=field(),pull=field(),size=field(),tint=field(),tone=field()
  // Where it wants to be, what it looks at, how others push it.
  const gx=field(),gy=field(),gz=field(),lx=field(),ly=field(),lz=field(),px=field(),py=field(),pz=field()
  const timer=field(),brave=field(),caught=field(),mood=new Uint8Array(most),kind=new Uint8Array(most),group=new Uint8Array(most),own=new Int16Array(most),lead=new Int16Array(most)
  const calm=0,darting=1,feeding=2
  const head=new Int32Array(4096),next=new Int32Array(most),out={x:0,y:0,z:0},slope=[0,1,0]
  let count=0,rand=random(1),tick=0,along=0,now=0,groups=[]

  // Colonies by square metres, for a quick look at what is in the way.
  const near=new Map(),key=(a,b)=>Math.floor(a)*64+Math.floor(b)
  obstacles.forEach((o,k)=>{
    for(let a=Math.floor(o.x-o.rx-.3);a<=o.x+o.rx+.3;a++)for(let b=Math.floor(o.z-o.rz-.3);b<=o.z+o.rz+.3;b++){
      const id=key(a,b)
      if(!near.has(id))near.set(id,[])
      near.get(id).push(k)
    }
  })
  const obstacleOf=spot=>obstacles.findIndex(o=>o.x===spot.x&&o.z===spot.z)
  const visible=(o,rim=.44)=>Math.abs(o.x)<rim*view.width*o.s&&o.y+o.h*.7>view.eye[1]-.34*o.s
  const between=(a,b)=>a+(b-a)*rand()

  // A closed way through the open water in the middle, metres: how far along it, where.
  const way=[],lap=200
  for(let i=0,sum=0;i<=lap;i++){
    const a=i/lap*2*pi,q=[.1+3.9*Math.sin(a)+.5*Math.sin(2*a+.6),2.4+.35*Math.sin(a+1.1)+.2*Math.sin(3*a),-7.2+2.8*Math.cos(a)+.4*Math.cos(3*a)]
    q[1]=Math.max(q[1],height(q[0],q[2])+.9)
    if(i)sum+=Math.hypot(q[0]-way[i-1][0],q[1]-way[i-1][1],q[2]-way[i-1][2])
    way.push([...q,sum])
  }
  for(let turn=0;turn<6;turn++)for(let i=0;i<lap;i++){const a=way[(i+lap-1)%lap],b=way[(i+1)%lap];way[i][1]=Math.max(way[i][1],.5*(a[1]+b[1]))}
  way[lap][1]=way[0][1]
  const round=way[lap][3],spot=[0,0,0,0,0,0]
  // Place and direction on it.
  function follow(d){
    d=(d%round+round)%round
    let low=0,high=lap
    while(high-low>1){const m=low+high>>1;if(way[m][3]<=d)low=m;else high=m}
    const a=way[low],b=way[high],l=b[3]-a[3]||1,u=(d-a[3])/l
    for(let k=0;k<3;k++){spot[k]=a[k]+(b[k]-a[k])*u;spot[k+3]=(b[k]-a[k])/l}
    return spot
  }

  // Swarms: middle in the picture, distance, height over the ground, reach.
  const swarm=(u,s,up,r,share=1,coral=null)=>{
    const [cx,,cz]=coral?[coral.x,0,coral.z]:place(u,0,s)
    return {act:'swarm',x:cx,y:coral?coral.y+coral.h+up:height(cx,cz)+up,z:cz,r,share,coral,own:coral?obstacleOf(coral):-1}
  }
  function habits(){
    const horns=spotsOf('staghorn').filter(o=>o.hero&&o.s>2.4&&o.s<5&&visible(o)).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))
    const homes=spotsOf('anemone').filter(o=>o.s>1.8&&o.s<9&&visible(o,.5))
    const grounds=(test,...kinds)=>spots.filter(o=>kinds.includes(o.kind)&&visible(o,.46)&&test(o))
    const hard=['boulder','brain','cluster','table','leaf','staghorn','tree']
    const left=grounds(o=>o.x<-.3&&o.s>1.5&&o.s<3.1,...hard),all=grounds(o=>o.s>2&&o.s<5.5,...hard),wide=grounds(o=>o.s>2.6&&o.s<8,...hard)
    const rocks=grounds(o=>o.s>2.6&&o.s<7.5,'boulder','brain')
    const spotsIn=list=>list.map(([u,v,s])=>place(u,v,s))
    const free=spotsIn([[.2,.52,1.5],[.36,.6,2.1],[.15,.38,1.9],[.47,.46,2.5],[.55,.62,2.2],[.27,.64,1.6],[.63,.4,3],[.4,.32,2.7]])
    const middle=spotsIn([[.42,.42,2.4],[.32,.34,3.2],[.58,.5,2.8],[.68,.34,3.6],[.48,.6,2.2]])
    const deep=spotsIn([[.35,.3,3.2],[.55,.42,3.8],[.66,.3,4],[.45,.5,4.6]])
    return {
      butterfly:[{act:'rove',food:left,free,rest:.7}],
      anthias:[swarm(.7,2.35,.8,[.62,.42,.55],.62),swarm(.69,5.2,.95,[1.2,.5,.9],.38)],
      male:[swarm(.7,2.4,1,[.65,.4,.55],.7),swarm(.69,5.5,1.2,[1.1,.45,.9],.3)],
      chromis:horns.length?[swarm(0,0,.34,[.42,.24,.36],.68,horns[0]),swarm(0,0,.36,[.5,.26,.4],.32,horns[Math.min(2,horns.length-1)])]:[swarm(.6,3,.7,[.5,.3,.4])],
      clown:homes.length?homes.map(o=>({act:'home',home:o,own:obstacleOf(o),share:1/homes.length})):[swarm(.7,3.7,.2,[.3,.1,.2])],
      tang:[{act:'rove',food:wide,free:deep,rest:.35}],
      idol:[{act:'rove',food:all,free:middle,rest:.5}],
      parrot:[{act:'rove',food:rocks.length?rocks:all,free:middle.slice(2),rest:.55}],
      sergeant:[swarm(.27,4.2,1.2,[.9,.4,.7])],
      wrasse:[{act:'rove',food:all,free:middle,rest:.25}],
      fusilier:[{act:'school'}]}
  }
  const life=habits()

  // A new place in the swarm, denser in the middle.
  function slot(i,g){
    for(let turn=0;turn<6;turn++){
      const a=rand()*2*pi,b=rand()*2-1,r=Math.cbrt(rand())*(.7+.3*rand()),c=Math.sqrt(1-b*b)
      gx[i]=g.x+g.r[0]*r*c*Math.cos(a);gy[i]=g.y+g.r[1]*r*b;gz[i]=g.z+g.r[2]*r*c*Math.sin(a)
      gy[i]=Math.max(gy[i],height(gx[i],gz[i])+.2+size[i])
      if(!blocked(gx[i],gy[i],gz[i],1.1))break
    }
  }
  function blocked(a,b,c,wide){
    for(const k of near.get(key(a,c))??[]){
      const o=obstacles[k],dx=(a-o.x)/o.rx,dy=(b-o.y)/o.ry,dz=(c-o.z)/o.rz
      if(dx*dx+dy*dy+dz*dz<wide*wide)return true
    }
    return false
  }
  // The next place to visit: a coral to peck at or open water.
  function visit(i,g){
    const m=manners[names[kind[i]]],off=size[i]*.62
    for(let turn=0;turn<8;turn++){
      if(!g.food.length||rand()<g.rest){
        const p=g.free[Math.floor(rand()*g.free.length)]
        gx[i]=p[0]+between(-.2,.2);gy[i]=p[1]+between(-.12,.12);gz[i]=p[2]+between(-.2,.2);mood[i]=calm
      }else{
        // On the side of the coral that shows, or to the left and right of it.
        const o=g.food[Math.floor(rand()*g.food.length)],a=between(-.35,1.35)*pi,r=o.r*.92+off,up=o.y+o.h*between(.45,.95)
        gx[i]=o.x+Math.cos(a)*r;gz[i]=o.z+Math.abs(Math.sin(a))*r;gy[i]=up+Math.sin(m.down)*off
        lx[i]=o.x+Math.cos(a)*o.r*.8;lz[i]=o.z+Math.abs(Math.sin(a))*o.r*.8;ly[i]=up;mood[i]=feeding
      }
      gy[i]=Math.max(gy[i],height(gx[i],gz[i])+.05+size[i]*.4)
      const way=Math.hypot(gx[i]-x[i],gz[i]-z[i])
      if(!blocked(gx[i],gy[i],gz[i],1.02)&&(way>.8&&way<4||turn>5))break
    }
    timer[i]=0
  }
  function around(i,g){
    const o=g.home,a=rand()*2*pi,r=o.r*between(.15,1.25)
    gx[i]=o.x+Math.cos(a)*r;gz[i]=o.z+Math.sin(a)*r*.8+o.r*.3;gy[i]=o.y+o.h*between(.95,1.35)+rand()*.1
    gy[i]=Math.max(gy[i],height(gx[i],gz[i])+.03+size[i]*.3)
  }
  // All fish anew for a moment, already busy.
  function seed(amount,t){
    rand=random(4711+Math.floor(t/9)*131);count=0;tick=0;now=t;groups=[]
    along=t*pace()-13
    crowd(amount).forEach((number,k)=>{
      const own_=life[names[k]],first=groups.length,m=manners[names[k]]
      groups.push(...own_)
      for(let n=0;n<number;n++){
        const i=count++
        let which=0
        if(own_[0].share){let rest=(n+.5)/number;while(which<own_.length-1&&(rest-=own_[which].share)>0)which++}
        if(own_[0].act==='home')which=(n>>1)%own_.length
        const g=own_[which]
        kind[i]=k;group[i]=first+which;own[i]=g.own??-1
        size[i]=between(...m.size)*(names[k]==='clown'&&n&1?.78:1)
        tint[i]=between(-.12,.12);tone[i]=between(.9,1.1);brave[i]=rand()
        phase[i]=rand()*6;stroke[i]=rand()*6;yaw[i]=rand()*2*pi;pitch[i]=roll[i]=spin[i]=climb[i]=beat[i]=px[i]=py[i]=pz[i]=0
        open[i]=.6;pull[i]=.2;caught[i]=0;speed[i]=m.cruise*.3;timer[i]=rand()*4;mood[i]=calm;lead[i]=-1
        if(g.act==='rove'){
          x[i]=0;y[i]=1;z[i]=-3
          if(names[k]==='butterfly'&&n&1)lead[i]=i-1
          visit(i,g);x[i]=gx[i];y[i]=gy[i];z[i]=gz[i]
          visit(i,g);const u=rand();x[i]=mix(x[i],gx[i],u);y[i]=Math.max(mix(y[i],gy[i],u),height(x[i],z[i])+.2);z[i]=mix(z[i],gz[i],u)
          if(lead[i]>=0){x[i]=x[i-1]-.2;y[i]=y[i-1]+.05;z[i]=z[i-1]-.12}
        }else if(g.act==='school'){
          // Its own place in the school: ahead or behind, aside, above. A second group follows half a round
          // later: one of them is nearly always in the picture.
          const long=Math.sqrt(number/55)
          gx[i]=(rand()+rand()+rand()-1.5)*3.8*long+(n%9<4?round*.48:0);gy[i]=(rand()+rand()-1)*.62*Math.sqrt(long);gz[i]=(rand()+rand()-1)*.95*long
          const p=follow(along+gx[i])
          x[i]=p[0]-p[5]*gz[i];y[i]=p[1]+gy[i];z[i]=p[2]+p[3]*gz[i];yaw[i]=Math.atan2(-p[5],p[3]);speed[i]=pace()
        }else{
          if(g.act==='home')around(i,g);else slot(i,g)
          x[i]=gx[i];y[i]=gy[i];z[i]=gz[i]
          yaw[i]=Math.atan2(heading[1],-heading[0])+between(-.7,.7)
        }
      }
    })
  }
  const pace=()=>mix(.95,.72,light.now.night)

  // Neighbours keep their distance; the push is worked out for half of the fish at a time.
  function crowding(){
    head.fill(-1)
    for(let i=0;i<count;i++){const h=hash(Math.floor(x[i]/cell),Math.floor(y[i]/cell),Math.floor(z[i]/cell));next[i]=head[h];head[h]=i}
    for(let i=tick&1;i<count;i+=2){
      let ax=0,ay=0,az=0
      const fx=x[i]/cell,fy=y[i]/cell,fz=z[i]/cell,a=Math.floor(fx-.5),b=Math.floor(fy-.5),c=Math.floor(fz-.5)
      for(let n=0;n<8;n++)for(let j=head[hash(a+(n&1),b+(n>>1&1),c+(n>>2))];j>=0;j=next[j]){
        if(j===i)continue
        const dx=x[i]-x[j],dy=y[i]-y[j],dz=z[i]-z[j],r=Math.min(cell*.5,(size[i]+size[j])*.95),d=dx*dx+dy*dy+dz*dz
        if(d>=r*r||d<1e-9)continue
        const l=Math.sqrt(d),k=(1-l/r)/l
        ax+=dx*k;ay+=dy*k;az+=dz*k
      }
      px[i]=ax;py[i]=ay;pz[i]=az
    }
  }
  const hash=(a,b,c)=>(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&4095

  function move(dt){
    now+=dt;tick++
    const night=light.now.night,slow=1-.2*night,force=.055*Math.min(1.6,pulse.value.x),cx=force*heading[0],cz=force*heading[1],top=water.seaLevel.value-.65
    along+=pace()*dt
    crowding()
    for(let i=0;i<count;i++){
      const g=groups[group[i]],m=manners[names[kind[i]]],L=size[i]
      let wx=0,wy=0,wz=0,limit=m.cruise*slow,face=false,down=0,skip=own[i],pass=false
      timer[i]-=dt
      if(g.act==='swarm'){
        // The whole swarm streams to and fro; within it everyone goes on as soon as it arrives.
        const a=.42*now+group[i]*1.9,tx=gx[i]+g.r[0]*.62*Math.sin(a),ty=gy[i]+g.r[1]*.3*Math.sin(1.7*a+1),tz=gz[i]+g.r[2]*.5*Math.cos(.8*a)
        if(timer[i]<=0||(tx-x[i])**2+(ty-y[i])**2+(tz-z[i])**2<.012){
          slot(i,g)
          mood[i]=rand()<.25?darting:calm
          timer[i]=between(1.2,mood[i]===darting?2:4)/slow
        }
        // Now and then all of them dive between the branches of their coral.
        const o=g.coral,wave=o?(now/31+(o.seed%97)/97)%1:0,dive=o&&wave>.86&&wave<.97
        if(dive){
          const a=i*2.4,r=o.r*(.25+.6*brave[i])
          wx=(o.x+Math.cos(a)*r-x[i])*4;wy=(o.y+o.h*(.45+.4*tone[i]*brave[i])-y[i])*4;wz=(o.z+Math.sin(a)*r-z[i])*4
          limit=m.dart;pass=true
        }else{
          const k=mood[i]===darting?2.8:1.9
          wx=(tx-x[i])*k;wy=(ty-y[i])*k;wz=(tz-z[i])*k
          if(mood[i]===darting)limit=m.dart*slow
        }
      }else if(g.act==='home'){
        if(timer[i]<=0){around(i,g);timer[i]=between(.6,1.9)/slow}
        const k=2.4
        wx=(gx[i]-x[i])*k;wy=(gy[i]-y[i])*k;wz=(gz[i]-z[i])*k
      }else if(g.act==='school'){
        const p=follow(along+gx[i]),own_=gz[i]*(1+.2*Math.sin(.21*now+gx[i])),high=gy[i]*(1+.25*Math.sin(.17*now+gx[i]*.7))-.7*night,v=pace(),k=.7
        wx=p[3]*v+(p[0]-p[5]*own_-x[i])*k;wy=p[4]*v+(p[1]+high-y[i])*k;wz=p[5]*v+(p[2]+p[3]*own_-z[i])*k
        limit=v*1.45
      }else{
        const j=lead[i]
        if(j>=0){
          // The second of a pair keeps close behind the first.
          const c=Math.cos(yaw[j]),s=Math.sin(yaw[j])
          gx[i]=x[j]-c*.2+s*.13;gy[i]=y[j]+.03;gz[i]=z[j]+s*.2+c*.13
          lx[i]=lx[j];ly[i]=ly[j];lz[i]=lz[j];mood[i]=mood[j]
        }
        const dx=gx[i]-x[i],dy=gy[i]-y[i],dz=gz[i]-z[i],far=Math.hypot(dx,dy,dz)
        // In open water it passes the place at full speed and swims on, at a coral it stops to peck.
        const k=j<0&&mood[i]===calm?limit/Math.max(far,.05):j<0?1.8:2.6
        if(j>=0)limit*=1.35
        wx=dx*k;wy=dy*k;wz=dz*k
        if(j<0&&mood[i]===calm&&far<.4)visit(i,g)
        // Held up by a coral it soon looks for another way.
        caught[i]=j<0&&far>.16&&speed[i]<.4*limit?caught[i]+dt:0
        if(caught[i]>.8){caught[i]=0;visit(i,g)}
        if(far<.16){
          if(timer[i]<=0&&timer[i]>-50&&j<0){if(timer[i]>-dt*1.5&&mood[i]!==calm||rand()<dt*.35||timer[i]<-9)visit(i,g)}
          if(mood[i]===feeding){face=true;down=m.down}
        }else if(j<0)timer[i]=between(1.2,3)
      }
      const room=pass?.25:1
      wx+=px[i]*1.5*room;wy+=py[i]*1.2*room;wz+=pz[i]*1.5*room
      // The bottom and the corals ahead.
      const fx=Math.cos(yaw[i]),fz=-Math.sin(yaw[i]),reach=.1+L+speed[i]*.7,clear=L*.33+.03
      const ahead=height(x[i]+fx*reach,z[i]+fz*reach)+clear+.05-y[i]
      if(ahead>0){
        wy+=ahead*2.2
        if(ahead>.12){normal(x[i]+fx*reach*.6,z[i]+fz*reach*.6,.12,slope);const k=Math.min(.6,ahead)*1.1;wx+=slope[0]*k;wz+=slope[2]*k}
      }
      let ox=0,oy=0,oz=0
      if(!pass)for(const k of near.get(key(x[i]+fx*reach*.5,z[i]+fz*reach*.5))??[]){
        if(k===skip)continue
        const o=obstacles[k],rx=o.rx+clear,ry=o.ry+clear,rz=o.rz+clear
        for(let n=0;n<2;n++){
          const dx=x[i]+fx*reach*n-o.x,dy=y[i]-o.y,dz=z[i]+fz*reach*n-o.z,q=dx*dx/(rx*rx)+dy*dy/(ry*ry)+dz*dz/(rz*rz)
          if(q>=1.35)continue
          const ax=dx/(rx*rx),ay=dy/(ry*ry),az=dz/(rz*rz),l=Math.hypot(ax,ay,az)||1,push=(1.35-q)*(n?.45:.7)*(limit+.15)
          wx+=ax/l*push;wy+=Math.max(ay/l,.25)*push;wz+=az/l*push
          if(!n&&q<1){const h=.45*dt*(1-q)+.05*dt;ox=ax/l*h;oy=Math.max(0,ay/l)*h;oz=az/l*h}
        }
      }
      // Not into the lens, not through the surface.
      if(z[i]>-1.05)wz-=(z[i]+1.05)*2
      if(y[i]>top)wy-=(y[i]-top)*2
      const want=Math.hypot(wx,wy,wz),cut=want>limit?limit/want:1
      wx*=cut;wy*=cut;wz*=cut

      // Through the water: against the current it has to swim to stay where it is.
      const sx=wx-cx,sz=wz-cz,still=Math.hypot(sx,sz)
      let aim=face?Math.atan2(-(lz[i]-z[i]),lx[i]-x[i]):still>.012?Math.atan2(-sz,sx):yaw[i]
      let e=aim-yaw[i];e-=2*pi*Math.round(e/(2*pi))
      // Slow fish turn lazily, a small error is not worth a stroke.
      const agile=m.turn*(.35+.65*Math.min(1,still/m.cruise)),turn=Math.max(-agile,Math.min(agile,e*(face?2.2:3)))*smooth(.02,.2,Math.abs(e))
      spin[i]+=(turn-spin[i])*(1-Math.exp(-dt*7))
      yaw[i]+=spin[i]*dt
      const c=Math.cos(yaw[i]),s=-Math.sin(yaw[i]),forth=Math.max(0,sx*c+sz*s)*(Math.abs(e)>1.6?.3:1),faster=forth>speed[i]
      const before=speed[i]
      speed[i]+=(forth-speed[i])*(1-Math.exp(-dt*(faster?5:1.8)))
      climb[i]+=(wy-climb[i])*(1-Math.exp(-dt*3.5))
      // What the breast fins can still correct without turning.
      let ex=sx-c*speed[i],ez=sz-s*speed[i]
      const el=Math.hypot(ex,ez),fine=el>.03?.03/el:1
      x[i]+=(c*speed[i]+cx+ex*fine)*dt+ox;z[i]+=(s*speed[i]+cz+ez*fine)*dt+oz;y[i]+=climb[i]*dt+oy
      const ground=height(x[i],z[i])+clear
      if(y[i]<ground)y[i]+=Math.min(ground-y[i],.6*dt)
      const peck=face&&down?-down-.16*Math.max(0,Math.sin(5.2*now+i*2.3)*Math.sin(.9*now+i)):0
      pitch[i]+=((face?peck:Math.max(-.6,Math.min(.6,Math.atan2(climb[i],Math.max(speed[i],.14))*.8)))-pitch[i])*(1-Math.exp(-dt*4))
      roll[i]+=(spin[i]*Math.min(.35,speed[i]*.7)+(names[kind[i]]==='fusilier'?.16*Math.sin(.9*now+i*1.7):0)-roll[i])*(1-Math.exp(-dt*5))

      // The strokes: by the tail when it is quick, by the breast fins when it hovers or belongs to those who row.
      const quick=speed[i]/L,gain=Math.max(0,speed[i]-before)/dt,rows=m.row*smooth(5,2.2,quick),glide=quick>1.2?.62+.38*Math.sin(.8*now+i*1.9):1
      const often=Math.min(5.5,.75+quick/m.beat),strong=(.22+.5*Math.min(1,quick*.3)+Math.min(.45,gain*.35)+Math.min(.3,Math.abs(spin[i])*.12))*(1-.72*rows*smooth(.4,1.2,quick))*glide
      beat[i]+=(strong-beat[i])*(1-Math.exp(-dt*5))
      phase[i]+=2*pi*often*dt
      stroke[i]+=2*pi*(m.row===1?1.5+quick*.35:2.1+.5*brave[i])*slow*dt
      const spread=m.row===1?.75:mix(.95,.12,smooth(.6,2.6,quick))
      open[i]+=(spread-open[i])*(1-Math.exp(-dt*4))
      pull[i]+=((m.row===1?.85:.42*smooth(3,.8,quick)+.04)-pull[i])*(1-Math.exp(-dt*4))
    }
  }
  return {
    get count(){return count},
    // Everything for a moment from nothing: the same moment always gives the same picture.
    seek(t,amount){seed(amount,t-2.5);for(let k=0;k<50;k++)move(.05)},
    step(dt){const n=Math.min(20,Math.max(1,Math.ceil(dt/.05)));for(let k=0;k<n;k++)move(dt/n)},
    // The numbers of one fish for its body; the water carries it to and fro.
    read(i,to,at){
      surge(x[i],y[i],z[i],out)
      to[at]=x[i]+out.x*.6;to[at+1]=y[i]+out.y*.6;to[at+2]=z[i]+out.z*.6;to[at+3]=size[i]
      to[at+4]=yaw[i];to[at+5]=pitch[i];to[at+6]=roll[i];to[at+7]=Math.max(-.55,Math.min(.55,spin[i]*.17))
      to[at+8]=phase[i]%(2*pi);to[at+9]=beat[i];to[at+10]=open[i];to[at+11]=stroke[i]%(2*pi)
      to[at+12]=tint[i];to[at+13]=tone[i];to[at+14]=pull[i];to[at+15]=smooth(2,5,speed[i]/size[i])
    },
    kind,x,y,z,yaw,size
  }
}
