// A hanging sheet of old cotton: a net of weights. Every vertical thread is solved at once from
// the rod to the hem, so the cloth is heavy but never stretches; horizontal threads tie the
// vertical ones together. The time step is fixed: the motion does not depend on the frame rate.
const beat=1/120, gravity=9.81*beat*beat
// Air per second of relative speed: through the lace, against it at higher speed, along it, and
// the still air between the folds.
const breath=.13, push=.16, drag=.08, calm=.5
const rub=.15                       // friction of the threads: neighbours even out their speed
const crease=.012                   // how firmly old folds keep their shape
const nodes=[7,5]                  // the wind is sampled on this grid and blended in between
const eddies=1.2, swirl=.8         // the folds break the wind up: how much, and metres of air per eddy
const puff=(n,step)=>{const s=Math.sin(n*127.1+step*311.7)*43758.5453;return (s-Math.floor(s))*2-1}

// rows: from the rod to the hem, the threads of the resting cloth as {x,y,z} with their distance
// width. drop: distance of two rows. whole(u,v) is 0 where the cloth is torn away, u across and v
// down, both 0..1. floor(y): solid things reach this z. window: left, right, front
// and back of the hole in the wall, lamp: the way to the sun, patch: the place it lights in the
// room (both change with the hour: {value}), eye: who looks at it.
export function sheet({rows:rest,drop,whole,floor,window,lamp,patch,eye}){
  const columns=rest[0].x.length, rows=rest.length, count=columns*rows
  const make=()=>new Float32Array(count)
  let x=make(),y=make(),z=make(),px=make(),py=make(),pz=make()
  const vx=make(),vy=make(),vz=make(),fx=make(),fy=make(),fz=make(),light=make().fill(1)
  // Shares of a correction for both ends of a horizontal thread, the bend of the resting cloth
  // and how far threads may pass each other along the rod.
  const left=make(),right=make(),bend=make(),bendX=make(),bendZ=make(),near=make()
  rest.forEach((row,j)=>{
    for(let i=0,k=j*columns;i<columns;i++,k++){
      x[k]=row.x[i];y[k]=row.y[i];z[k]=row.z[i]
      if(!j)light[k]=0
      else if(whole(i/(columns-1),j/(rows-1))<.5)light[k]=3
    }
  })
  // Torn threads pull nothing; the empty net beside a strip only follows it.
  for(let j=1;j<rows;j++)for(let i=0;i<columns-1;i++){
    const k=j*columns+i, a=light[k]===1, b=light[k+1]===1
    const tied=Math.min(...[.25,.5,.75].map(s=>whole((i+s)/(columns-1),j/(rows-1))))>.4
    left[k]=a===b?(a&&!tied?0:.5):a?0:1
    right[k]=a===b?left[k]:1-left[k]
    near[k]=Math.min(.12*rest[j].width,x[k+1]-x[k]-.3*rest[j].width)
  }
  for(let j=1;j<rows;j++)for(let i=0;i<columns-2;i++){
    const k=j*columns+i
    bend[k]=left[k]&&right[k]&&left[k+1]&&right[k+1]?crease:0
    bendX[k]=(x[k]+x[k+2])/2-x[k+1];bendZ[k]=(z[k]+z[k+2])/2-z[k+1]
  }
  // Folds that lie against each other: every thread with the nearest ones of the folds beside it,
  // the way from one to the other at rest and how close they may come.
  const pairs=[],ways=[]
  for(let j=1;j<rows;j++)for(let i=0,o=j*columns;i<columns-4;i++){
    let best=-1,close=.018
    for(let n=i+4;n<columns;n++){
      const away=Math.hypot(x[o+n]-x[o+i],z[o+n]-z[o+i])
      if(away<close){close=away;best=n}
    }
    if(best>0){pairs.push(o+i,o+best);ways.push((x[o+best]-x[o+i])/close,(z[o+best]-z[o+i])/close,close*.45)}
  }
  const beside=Int32Array.from(pairs),between=Float32Array.from(ways)
  // The folds of an old curtain stay where they are although gravity would pull every thread
  // straight: these forces keep the cloth in balance in its resting shape.
  const holdX=make(),holdZ=make()
  for(let i=0;i<columns;i++){
    for(let k=i+columns;k<count;k+=columns){
      const a=k-columns
      y[k]=y[a]-Math.sqrt(drop*drop-(x[k]-x[a])**2-(z[k]-z[a])**2)
    }
    for(let k=count-columns+i,below=0;k>=columns;k-=columns){
      const a=k-columns,b=k+columns,own=1/light[k]
      const pullOf=p=>((b<count?below*(p[b]-p[k]):0)-(below+own)*(p[k]-p[a]))/(own*drop)*gravity
      holdX[k]=-pullOf(x);holdZ[k]=-pullOf(z)
      below+=own
    }
  }
  px.set(x);py.set(y);pz.set(z)
  const top=y[0], ground=Array.from({length:rows},(_,j)=>Math.max(...[-1,-.5,0,.5,1].map(s=>floor(top-(j+s)*drop))))
  const pivot=make(),pull=make(),dot=make(),dx=make(),dy=make(),dz=make()
  const [across,down]=nodes, gale=new Float32Array((across+1)*(down+1)*3), row=new Float32Array((across+1)*3)
  const place=Float32Array.from({length:columns},(_,i)=>Math.min(across-1e-4,i/(columns-1)*across))
  const speed={x:0,y:0,z:0}
  let drift=0                      // how far the air has carried its eddies

  // The air comes through the cloth, not along it: every node has puffs of its own, or a wave
  // would run across the folds.
  function stirred(n){
    const at=drift+n*.618, step=Math.floor(at), f=at-step, p=puff(n,step-1), a=puff(n,step), b=puff(n,step+1), c=puff(n,step+2)
    return a+.5*f*(b-p+f*(2*p-5*a+4*b-c+f*(3*(a-b)+c-p)))
  }
  // Speeds are kept in metres per time step.
  function feel(wind,dt){
    // Two and a half puffs for every eddy.
    drift+=Math.abs(speed.z)*dt/swirl*2.5
    for(let b=0,n=0;b<=down;b++)for(let a=0;a<=across;a++,n+=3){
      const k=Math.round(b/down*(rows-1))*columns+Math.round(a/across*(columns-1))
      wind(x[k],y[k],z[k],speed)
      const stir=eddies*speed.z
      gale[n]=(speed.x+1.4*stir*stirred(n))*beat
      gale[n+1]=speed.y*beat
      gale[n+2]=(speed.z+stir*stirred(n+2))*beat
    }
  }
  // Forces of the air and of the neighbours, good for two time steps.
  function blow(){
    const stride=(across+1)*3, soft=breath*beat, hard=push, along=drag*beat, still=calm*beat
    for(let j=1;j<rows;j++){
      const g=Math.min(down-1e-4,j/(rows-1)*down), b0=Math.floor(g), f=g-b0
      for(let n=0;n<stride;n++)row[n]=gale[b0*stride+n]*(1-f)+gale[(b0+1)*stride+n]*f
      const below=j<rows-1?columns:0
      for(let i=0,k=j*columns;i<columns;i++,k++){
        const l=i?k-1:k, r=i<columns-1?k+1:k, a=k-columns, b=k+below
        const ux=x[r]-x[l],uy=y[r]-y[l],uz=z[r]-z[l],wx=x[b]-x[a],wy=y[b]-y[a],wz=z[b]-z[a]
        const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx, size=1/(nx*nx+ny*ny+nz*nz+1e-18)
        const sx=vx[k],sy=vy[k],sz=vz[k], n=Math.floor(place[i]), e=place[i]-n, m=n*3
        const rx=row[m]+(row[m+3]-row[m])*e-sx, ry=row[m+1]+(row[m+4]-row[m+1])*e-sy, rz=row[m+2]+(row[m+5]-row[m+2])*e-sz
        const through=rx*nx+ry*ny+rz*nz, press=through*size*(soft+hard*Math.abs(through)*Math.sqrt(size))
        fx[k]=press*nx+along*rx-still*sx+rub*(.25*(vx[l]+vx[r]+vx[a]+vx[b])-sx)+holdX[k]
        fy[k]=press*ny+along*ry-still*sy+rub*(.25*(vy[l]+vy[r]+vy[a]+vy[b])-sy)-gravity
        fz[k]=press*nz+along*rz-still*sz+rub*(.25*(vz[l]+vz[r]+vz[a]+vz[b])-sz)+holdZ[k]
      }
    }
  }
  function fly(){
    for(let k=columns;k<count;k++){
      px[k]=x[k]+vx[k]+fx[k]
      py[k]=y[k]+vy[k]+fy[k]
      pz[k]=z[k]+vz[k]+fz[k]
    }
    // The old state stays in p, the new one is worked on.
    let swap=x;x=px;px=swap;swap=y;y=py;py=swap;swap=z;z=pz;pz=swap
  }
  function tie(){
    for(let j=1;j<rows;j++){
      const width=rest[j].width
      for(let i=0,k=j*columns;i<columns-1;i++,k++){
        const a=left[k],b=right[k],s=bend[k]
        if(s>0){
          const cx=(x[k]+x[k+2])*.5-x[k+1]-bendX[k],cy=(y[k]+y[k+2])*.5-y[k+1],cz=(z[k]+z[k+2])*.5-z[k+1]-bendZ[k]
          x[k]-=s*cx;y[k]-=s*cy;z[k]-=s*cz
          x[k+1]+=2*s*cx;y[k+1]+=2*s*cy;z[k+1]+=2*s*cz
          x[k+2]-=s*cx;y[k+2]-=s*cy;z[k+2]-=s*cz
        }
        if(a+b>0){
          const ex=x[k+1]-x[k],ey=y[k+1]-y[k],ez=z[k+1]-z[k]
          const c=1-width/Math.sqrt(ex*ex+ey*ey+ez*ez+1e-12)
          x[k]+=a*c*ex;y[k]+=a*c*ey;z[k]+=a*c*ez
          x[k+1]-=b*c*ex;y[k+1]-=b*c*ey;z[k+1]-=b*c*ez
        }
      }
    }
  }
  // All links of a vertical thread together: a tridiagonal system for every column.
  function hang(){
    for(let k=columns;k<count;k++){
      const a=k-columns, ex=x[k]-x[a],ey=y[k]-y[a],ez=z[k]-z[a]
      const long=Math.sqrt(ex*ex+ey*ey+ez*ez), s=1/long
      dx[k]=ex*s;dy[k]=ey*s;dz[k]=ez*s
      if(a<columns){pivot[k]=light[k];pull[k]=drop-long}
      else{
        const c=light[a]*(dx[k]*dx[a]+dy[k]*dy[a]+dz[k]*dz[a]), q=c/pivot[a]
        dot[k]=c
        pivot[k]=light[a]+light[k]-c*q
        pull[k]=drop-long+pull[a]*q
      }
    }
    for(let k=count-1;k>=columns;k--){
      const b=k+columns, w=light[k]
      if(b<count){
        const below=pull[b], own=pull[k]=(pull[k]+dot[b]*below)/pivot[k]
        x[k]+=w*(own*dx[k]-below*dx[b]);y[k]+=w*(own*dy[k]-below*dy[b]);z[k]+=w*(own*dz[k]-below*dz[b])
      }else{
        const own=pull[k]/=pivot[k]
        x[k]+=w*own*dx[k];y[k]+=w*own*dy[k];z[k]+=w*own*dz[k]
      }
    }
  }
  function touch(){
    for(let n=0,m=0;n<beside.length;n+=2,m+=3){
      const a=beside[n],b=beside[n+1],gap=between[m+2]-(x[b]-x[a])*between[m]-(z[b]-z[a])*between[m+1]
      if(gap<=0)continue
      const ex=gap*.5*between[m],ez=gap*.5*between[m+1]
      x[a]-=ex;z[a]-=ez;x[b]+=ex;z[b]+=ez
    }
  }
  // Threads keep their order along the rod, so folds may close but never pass through each
  // other, and nothing enters the wall, the casing or the sill.
  function meet(){
    for(let j=1;j<rows;j++){
      const low=ground[j]
      for(let i=0,k=j*columns;i<columns;i++,k++){
        if(i<columns-1){
          const gap=near[k]-(x[k+1]-x[k])
          if(gap>0){x[k]-=gap*.5;x[k+1]+=gap*.5}
        }
        if(z[k]<low){z[k]=low;x[k]+=(px[k]-x[k])*.4;y[k]+=(py[k]-y[k])*.4}
        vx[k]=x[k]-px[k];vy[k]=y[k]-py[k];vz[k]=z[k]-pz[k]
      }
    }
  }
  // Light that reaches the threads of one row past the other folds. Seen from above the row is
  // a line: three rays to the window, one to the sun and one to the sunlit place in the
  // room count how often they cross it. One more follows the look of the eye: does it end in the
  // window?
  const every=3, looks=Math.ceil((rows-1)/every), share=()=>new Float32Array(columns*looks)
  const glass=share(),room=share(),sight=share(),sun=share(), maps=[glass,room,sight,sun], found=maps.map(share)
  const past=[1,.5,.27,.13,.06,.03,.01], behind=.1, reach=20
  const [open,shut,brim,back]=window
  function clear(o,ax,az,dx,dz){
    let before=0,layers=0
    for(let k=o;k<o+columns;k+=2){
      const qx=x[k]-ax,qz=z[k]-az,side=dx*qz-dz*qx
      if(before*side<0&&qx*dx+qz*dz>0)layers++
      before=side
    }
    return past[Math.min(6,layers)]
  }
  // How much of the room a thread sees between the crests of the folds on both sides.
  function openness(o,i){
    const ax=x[o+i],az=z[o+i]
    let low=0,high=0
    for(let k=Math.max(0,i-reach);k<Math.min(columns,i+reach);k+=2){
      const rise=z[o+k]-az,side=x[o+k]-ax
      if(rise<=0)continue
      const slope=rise/Math.max(.002,Math.abs(side))
      if(side<0){if(slope>low)low=slope}else if(slope>high)high=slope
    }
    return (1/Math.sqrt(1+low*low)+1/Math.sqrt(1+high*high))/2
  }
  const edge=t=>t<0?0:t>1?1:t
  function look(j){
    const o=j*columns, m=(j-1)/every*columns, toSun=lamp.value, lit=patch.value
    // Every second thread is enough; the ones in between take the mean.
    for(let i=0;i<columns;i+=2){
      const ax=x[o+i],az=z[o+i],deep=az+behind,wider=deep/(az-brim)
      // Sines of the angles to both sides of the window, and to what the wall leaves of it.
      const sine=to=>to/Math.sqrt(to*to+deep*deep)
      const low=sine(open-ax),high=sine(shut-ax)
      const from=ax<open?sine((open-ax)*wider):low, to=ax>shut?sine((shut-ax)*wider):high
      let fromGlass=0
      if(to>from)for(let r=.5;r<3;r++){
        const s=from+(to-from)*r/3
        fromGlass+=clear(o,ax,az,s/Math.sqrt(1-s*s),-1)*(to-from)/(high-low)/3
      }
      const seesRoom=openness(o,i)
      const fromRoom=seesRoom*Math.sqrt(seesRoom)*(.75+.25*clear(o,ax,az,lit.x-ax,lit.z-az))
      // The crest of a fold also catches the light that comes past the casing, the valley behind
      // it lies in the dark: the fold has an edge.
      const lean=(ax-eye.x)/(eye.z-az),crest=.055*edge((az-.1)/.022)
      const seen=edge((ax+lean*(az-brim)-open+crest)/.026+1)*edge((shut-ax-lean*(az-back))*20+.5)
      const wide=dx=>(clear(o,ax,az,dx-.05,-1)+2*clear(o,ax,az,dx,-1)+clear(o,ax,az,dx+.05,-1))/4
      const values=[fromGlass,fromRoom,seen&&seen*wide(lean),wide(-toSun.x/toSun.z)**2]
      for(let n=0;n<4;n++){
        const map=found[n], k=m+i
        map[k]=values[n]
        if(i)map[k-1]=(map[k]+map[k-2])/2
        if(i===columns-2)map[k+1]=map[k]
      }
    }
  }
  // The light follows the folds without haste: a shadow that crosses the cloth never flashes.
  // The eye sees the first ray best, so the roots of the shares take the even steps.
  function settle(part){
    for(let n=0;n<4;n++)for(let k=0,to=found[n],map=maps[n];k<map.length;k++){
      const root=Math.sqrt(map[k])
      map[k]=(root+(Math.sqrt(to[k])-root)*part)**2
    }
  }
  let owed=0, turn=1, odd=false, sunX, sunZ
  function relight(){
    sunX=lamp.value.x;sunZ=lamp.value.z
    for(let j=1;j<rows;j+=every)look(j)
    settle(1)
  }
  relight()
  function play(){
    if(odd=!odd)blow()
    fly();tie();hang();touch();meet()
  }
  // Plays dt seconds of wind(x,y,z,out).
  function step(dt,wind){
    owed+=dt
    if(owed<beat)return
    const beats=Math.floor(owed/beat)
    feel(wind,beats*beat)
    for(let n=0;n<beats;n++)play()
    owed-=beats*beat
    // One row of looks for every sixtieth of a second.
    for(let n=0;n<beats;n+=2){
      look(turn)
      turn=turn+every<rows?turn+every:1
    }
    settle(1-Math.exp(-beats*beat/.28))
  }
  // Writes the state between the last two time steps: x,y,z for all threads, then the shares of
  // window, room, sight and sun in a second block of the same size.
  function pose(out){
    // A new hour changes the light at once.
    if(Math.abs(lamp.value.x-sunX)+Math.abs(lamp.value.z-sunZ)>.02)relight()
    const b=owed/beat, a=1-b
    for(let j=0,k=0,n=0;j<rows;j++){
      const g=Math.min(Math.max(0,(j-1)/every),looks-1.001), c=Math.floor(g), f=g-c
      for(let i=0,m=c*columns,s=(j+rows)*columns*4;i<columns;i++,k++,m++,n+=4,s+=4){
        out[n]=px[k]*a+x[k]*b;out[n+1]=py[k]*a+y[k]*b;out[n+2]=pz[k]*a+z[k]*b
        out[s]=glass[m]*(1-f)+glass[m+columns]*f
        out[s+1]=room[m]*(1-f)+room[m+columns]*f
        out[s+2]=sight[m]*(1-f)+sight[m+columns]*f
        out[s+3]=sun[m]*(1-f)+sun[m+columns]*f
      }
    }
  }
  return {step,pose}
}
