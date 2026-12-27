// A winter wind from the left that strengthens in gusts travelling over the courtyard. One field in
// JavaScript and GLSL for everything that the air moves: gust() in points of the picture, a sum of
// plane waves, and airAt() in metres of space for what moves by its own weight. All
// rates are whole hundredths, so the field returns after "period" seconds without a jump: a clock
// that runs for days would be too coarse for the video card.
export const period=200*Math.PI
// The field repeats itself outside the picture, in a room that is a margin larger on every side.
export const room={left:-160,top:-90,width:1600,height:900}
// Mean strength. With the waves it is about .2 in a lull and 1.5 in a squall.
export const calm=.8
// Waves: strength, rate, how many across and down the room, phase, strength up and down.
// The first two are locked, so that a squall comes at once and goes slowly. It crosses the picture
// in about five seconds; the third beats with them, no two squalls are the same.
const waves=[
  [.29,1.1,1,0,0,.03],[.12,2.2,2,0,0,0],[.16,.83,1,0,2.1,.02],
  [.09,1.37,1,1,4,.09],[.07,1.93,2,-1,.8,.10],[.04,4.31,3,1,2.6,.05]
]
const turn=2*Math.PI
export function gust(x,y,t){
  return waves.reduce((sum,[a,rate,across,down,phase])=>sum+a*Math.sin(rate*t-turn*(across*x/room.width+down*y/room.height)+phase),calm)
}
// Speed of the air in metres per second at gust 1, three metres above the ground: at the wind .6 of the
// settings, and how steeply it grows with them. Heavy snow comes with a stronger wind of its own.
// weather: {wind, storm} as world.now in picture.js, or the settings. Everything between flows over.
const weathers=[[0,1,1.1,1.5],[.08,.9,.85,1.6],[.2,1,1.1,1.55],[.46,1.2,2,1.3],[.74,1.6,4.6,.95],[1,2,8.5,.7]]     // storm, push of picture.js, speed, power
const names=['none','light','some','heavy','blizzard','storm']
let known=[-1,-1,0]
export function air({wind,storm,snowfall}){
  if(storm===undefined){const one=weathers[Math.max(0,names.indexOf(snowfall))];storm=one[0];wind*=one[1]}
  if(known[0]===wind&&known[1]===storm)return known[2]
  let i=1
  while(i<weathers.length-1&&weathers[i][0]<storm)i++
  const a=weathers[i-1],b=weathers[i],s=Math.max(0,Math.min(1,(storm-a[0])/(b[0]-a[0]))),at=k=>a[k]+(b[k]-a[k])*s
  known=[wind,storm,at(2)*(Math.max(0,wind)/at(1)/.6)**at(3)]
  return known[2]
}

// ---- The air in space, metres of layout.js, for whatever moves by its own weight: airAt.
// Large gusts that travel over the courtyard: strength along x, rate, waves along x and z, phase. They
// blow level and turn a little to the side, so that no air is made or lost: across = -a*kx/kz.
const gusts=[
  [.20,.80,.115,.150,0],[.08,1.60,.230,.300,0],[.17,.83,.115,-.150,2.2],
  [.14,.47,.070,.170,4.1],[.12,.52,.070,-.210,1.1],[.09,1.73,.260,-.330,5.0]
]
// Eddies of 10 metres down to one: strength along x and z, rate, waves along x, y, z, phase. Up and
// down follows from the rest: no air is lost here either, and at the ground none goes up or down.
const eddies=[
  [.085,.070,1.93,.55,.70,.35,.3],[.070,.020,2.71,.80,.62,-.75,2.9],[.060,.050,3.52,1.10,1.30,.90,4.4],[.045,-.030,4.87,1.70,1.40,-1.50,1.7],
  [.035,.030,5.23,2.60,2.90,2.10,5.6],[.028,-.020,7.31,4.10,3.50,-3.60,.9],[.020,.018,10.13,6.60,7.00,5.80,3.6]
].map(one=>[...one,(one[0]*one[3]+one[1]*one[5])/one[4]])
const rough=.04,scale3=Math.log(1+3/rough)
// What stands in the way: middle, radius at the foot, foot and top, share that it holds back, strength of its lee.
// The fir is a cone that lets a part of the wind through; then the piers and the gargoyles on their plinths.
const bodies=[
  [-6.5,-24,4.7,1.2,15,.50,.50,1],[-8.16,-11,.62,0,4.6,.9,.72,0],[8.32,-11,.62,0,6.6,.9,.72,0],[-6.42,-11.4,.7,0,2.6,.85,.6,0],[6.42,-11.4,.7,0,2.6,.85,.6,0]
]
// The long wall of the hall: its corner, the way along it, the way out of it; length, height of the eaves and the ridge.
const wall=[14.4,-29.4,-.33,-.944,-.944,.33,20.6,8.4,14.6]
// The left wing of the gallery: x of its courtyard side at two z, height of the ridge.
const wing=[-24.2,-46.4,-17.4,-19,7.7]
const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const {sin,cos,exp,log,max,min,sqrt}=Math
// Speed of the air at a point, metres per second, x to the right, y up, z to the viewer. weather: as for air().
// The shelter and the lee of the walls and of the fir itself are in it. Without wind it is still.
export function airAt(x,y,z,t,weather,out=[0,0,0]){
  const speed=air(weather)
  if(speed<=0){out[0]=out[1]=out[2]=0;return out}
  y=max(y,0)
  const turning=.14*sin(.07*t+.4)+.09*sin(.19*t+2)+.05*sin(.43*t+5)
  let u=calm*cos(turning),v=0,w=calm*sin(turning)
  for(let i=0;i<gusts.length;i++){
    const [a,rate,kx,kz,phase]=gusts[i],s=a*sin(rate*t-kx*x-kz*z+phase)
    u+=s;w-=s*kx/kz
  }
  // Slower near the ground.
  const height=log(1+y/rough)/scale3
  u*=height;w*=height
  for(let i=0;i<eddies.length;i++){
    const [a,c,rate,kx,ky,kz,phase,b]=eddies[i],q=rate*t-kx*x-kz*z+phase,s=sin(q)*cos(ky*y)
    u+=a*s;w+=c*s;v+=b*cos(q)*sin(ky*y)
  }
  // Behind the left wing the air is slow up to its ridge.
  const behind=x-(wing[0]+(z-wing[1])/(wing[3]-wing[1])*(wing[2]-wing[0]))
  const shelter=1-.48*step(-1.5,3,behind)*exp(-max(behind-9,0)/20)*(1-step(.6*wing[4],1.35*wing[4],y))*step(-52,-47,z)*(1-step(-20,-16,z))
  u*=shelter;w*=shelter
  // What meets the wall of the hall goes along it and up, over the eaves and the roof.
  const px=x-wall[0],pz=z-wall[1],along=px*wall[2]+pz*wall[3],away=px*wall[4]+pz*wall[5]
  const beside=step(-2,1.5,along)*(1-step(wall[6]-1.5,wall[6]+2,along)),low=1-step(wall[7],wall[8],y)
  const meets=max(0,-(u*wall[4]+w*wall[5])),near=beside*exp(-max(away,0)/2.6)*step(-7,-4.5,away)
  u+=wall[4]*meets*near*low*.92;w+=wall[5]*meets*near*low*.92
  v+=meets*near*(.62*step(0,wall[7],y)*(1-step(wall[8],wall[8]+5,y)))
  // Round the bodies as round a pillar, with a slow lee that swings from side to side.
  for(let i=0;i<bodies.length;i++){
    const [bx,bz,foot,from,top,holds,lee,cone]=bodies[i]
    if(y>top+.6)continue
    const R=foot*(cone?max(0,1-max(0,y-from)/(top-from))*step(.2,from+.2,y):1-step(top-.3,top+.5,y))+.001,fast=sqrt(u*u+w*w)+1e-5
    const ex=u/fast,ez=w/fast,ax=x-bx,az=z-bz,dx=ax*ex+az*ez,dz=az*ex-ax*ez,rr=dx*dx+dz*dz
    if(rr>R*R*900)continue
    const a=holds*R*R/max(rr,R*R),q=step(.5*R,1.1*R,sqrt(rr)),far=1/max(rr,1e-4),s=dx/R
    const wave=sin((cone?.62:2.37)*t-.8*s+i*2),m=dz/R-.35*wave*step(0,3,s),wide=.9+.1*max(s,0)
    const slow=lee*exp(-m*m/(wide*wide))*step(-.3,1.2,s)*exp(-max(s,0)/7)
    const f=(1-a*(1+((dx*dx-dz*dz)*far-1)*q))*(1-slow),g=-a*2*dx*dz*far*q+.22*slow*wave
    u=fast*(ex*f-ez*g);w=fast*(ez*f+ex*g)
  }
  out[0]=u*speed;out[1]=v*speed;out[2]=w*speed
  return out
}

const n=value=>value.toFixed(7)
export const airflow=`
float gust(vec2 p){
  float t=breeze.y;
  return ${n(calm)}${waves.map(([a,rate,across,down,phase])=>`
    +${n(a)}*sin(${n(rate)}*t-dot(p,vec2(${n(turn*across/room.width)},${n(turn*down/room.height)}))+${n(phase)})`).join('')};
}
// Push of the air at a point, about .8 to the right in the mean, with slow eddies.
vec2 wind(vec2 p){
  float t=breeze.y;
  return breeze.x*gust(p)*vec2(1.+.25*sin(t*1.93+p.y*.021-p.x*.013),.22*sin(t*2.37+p.x*.017+p.y*.009));
}
// Flutter of a single twig or lantern, -1..1, by a random number 0..1 of its own.
float flutter(float seed){
  float t=breeze.y;
  return .6*sin(t*(5.+floor(seed*4.))+seed*41.)+.4*sin(t*(8.+floor(seed*5.))+seed*17.);
}
// How far a painted place moves, in points: soft 0..1 is how far it gives way, turn 0..1 the moment
// of its rhythm. It leans with the gust and rocks back. Both change slowly from place to place, so
// that the picture is carried along and never stretched.
vec2 sway(vec2 p,float soft,float turn){
  float t=breeze.y,g=gust(p),a=turn*6.283;
  vec2 lean=vec2(3.2,.7)*(g-.45),rock=g*vec2(1.5*sin(t*1.7+a),.8*sin(t*2.3+a*1.6+1.));
  return soft*breeze.x*(lean+rock);
}
// The same as air() and airAt() above, for the weather of the moment.
const vec4 weathers[${weathers.length}]=vec4[](${weathers.map(one=>`vec4(${one.map(n)})`)});
float airSpeed(){
  int i=1;
  while(i<${weathers.length-1}&&weathers[i].x<storm)i++;
  vec4 a=weathers[i-1],b=weathers[i],c=mix(a,b,clamp((storm-a.x)/(b.x-a.x),0.,1.));
  return breeze.x<=0.?0.:c.z*pow(breeze.x/c.y/.6,c.w);
}
void airGust(inout vec3 v,vec3 p,float a,float rate,vec2 k,float phase_){float s=a*sin(rate*breeze.y-dot(k,p.xz)+phase_);v.x+=s;v.z-=s*k.x/k.y;}
void airEddy(inout vec3 v,vec3 p,vec3 a,float rate,vec3 k,float phase_){
  float q=rate*breeze.y-dot(k.xz,p.xz)+phase_,s=sin(q)*cos(k.y*p.y);
  v+=vec3(a.x*s,a.y*cos(q)*sin(k.y*p.y),a.z*s);
}
void airBody(inout vec3 v,vec3 p,vec4 stand,vec3 look,float cone,float n){
  float foot=stand.z,from=stand.w,top=look.x;
  if(p.y>top+.6)return;
  float R=foot*(cone>.5?max(0.,1.-max(0.,p.y-from)/(top-from))*smoothstep(.2,from+.2,p.y):1.-smoothstep(top-.3,top+.5,p.y))+.001;
  float fast=length(v.xz)+1e-5;
  vec2 e=v.xz/fast,o=p.xz-stand.xy;
  float dx=dot(o,e),dz=o.y*e.x-o.x*e.y,rr=dx*dx+dz*dz;
  if(rr>R*R*900.)return;
  float a=look.y*R*R/max(rr,R*R),q=smoothstep(.5*R,1.1*R,sqrt(rr)),far=1./max(rr,1e-4),s=dx/R;
  float wave=sin((cone>.5?.62:2.37)*breeze.y-.8*s+n*2.),m=dz/R-.35*wave*smoothstep(0.,3.,s),wide=.9+.1*max(s,0.);
  float slow=look.z*exp(-m*m/(wide*wide))*smoothstep(-.3,1.2,s)*exp(-max(s,0.)/7.);
  float f=(1.-a*(1.+((dx*dx-dz*dz)*far-1.)*q))*(1.-slow),g=-a*2.*dx*dz*far*q+.22*slow*wave;
  v.xz=fast*(e*f+vec2(-e.y,e.x)*g);
}
// Strength of the travelling gust at a place, 1 on average, about 0 to 2: squalls go with it.
float airPush(vec3 p){
  float t=breeze.y;
  return 1.+(${gusts.map(([a,rate,kx,kz,phase])=>`${n(a)}*sin(${n(rate)}*t-dot(vec2(${n(kx)},${n(kz)}),p.xz)+${n(phase)})`).join('+')})/${n(calm)};
}
vec3 airAt(vec3 p){
  float speed=airSpeed(),t=breeze.y;
  if(speed<=0.)return vec3(0.);
  p.y=max(p.y,0.);
  float turning=.14*sin(.07*t+.4)+.09*sin(.19*t+2.)+.05*sin(.43*t+5.);
  vec3 v=vec3(${n(calm)}*cos(turning),0.,${n(calm)}*sin(turning));
  ${gusts.map(([a,rate,kx,kz,phase])=>`airGust(v,p,${n(a)},${n(rate)},vec2(${n(kx)},${n(kz)}),${n(phase)});`).join('\n  ')}
  v.xz*=log(1.+p.y/${n(rough)})/${n(scale3)};
  ${eddies.map(([a,c,rate,kx,ky,kz,phase,b])=>`airEddy(v,p,vec3(${n(a)},${n(b)},${n(c)}),${n(rate)},vec3(${n(kx)},${n(ky)},${n(kz)}),${n(phase)});`).join('\n  ')}
  float behind=p.x-(${n(wing[0])}+(p.z-(${n(wing[1])}))*${n((wing[2]-wing[0])/(wing[3]-wing[1]))});
  v.xz*=1.-.48*smoothstep(-1.5,3.,behind)*exp(-max(behind-9.,0.)/20.)*(1.-smoothstep(${n(.6*wing[4])},${n(1.35*wing[4])},p.y))*smoothstep(-52.,-47.,p.z)*(1.-smoothstep(-20.,-16.,p.z));
  vec2 o=p.xz-vec2(${n(wall[0])},${n(wall[1])}),n=vec2(${n(wall[4])},${n(wall[5])});
  float along=dot(o,vec2(${n(wall[2])},${n(wall[3])})),away=dot(o,n);
  float beside=smoothstep(-2.,1.5,along)*(1.-smoothstep(${n(wall[6]-1.5)},${n(wall[6]+2)},along)),low=1.-smoothstep(${n(wall[7])},${n(wall[8])},p.y);
  float meets=max(0.,-dot(v.xz,n)),near=beside*exp(-max(away,0.)/2.6)*smoothstep(-7.,-4.5,away);
  v.xz+=n*meets*near*low*.92;
  v.y+=meets*near*.62*smoothstep(0.,${n(wall[7])},p.y)*(1.-smoothstep(${n(wall[8])},${n(wall[8]+5)},p.y));
  ${bodies.map(([bx,bz,foot,from,top,holds,lee,cone],i)=>`airBody(v,p,vec4(${[bx,bz,foot,from].map(n)}),vec3(${[top,holds,lee].map(n)}),${n(cone)},${n(i)});`).join('\n  ')}
  return v*speed;
}
`
