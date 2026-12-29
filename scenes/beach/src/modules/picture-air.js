import {heavens} from './heavens.js'

// Air over the sea, worked out on the processor whenever the hour moves on: small tables of the
// light that Rayleigh and Mie scattering and ozone make of sun and moon. Lengths are kilometres.
const ground=6360,top=6440,turbid=1.2
const rayleigh=[.005802,.013558,.0331],mie=.003996*turbid,mieOut=.00444*turbid,ozone=[.00065,.001881,.000085]
const {exp,sqrt,max,min,cos,sin,PI,abs}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
// Distance from radius r along the cosine m to a sphere around the centre of the Earth.
const reach=(r,m,sphere)=>{const d=r*r*(m*m-1)+sphere*sphere;return d<0?-1:-r*m+sqrt(d)}
const meets=(r,m)=>m<0&&r*r*(m*m-1)+ground*ground>0
const thin=(h,c)=>rayleigh[c]*exp(-h/8)+mieOut*exp(-h/1.2)+ozone[c]*max(0,1-abs(h-25)/15)

// Share of light that comes from outside to a height, by the cosine to the zenith. The columns
// crowd at the horizon, where it changes most.
const heights=24,angles=64,outside=new Float32Array(heights*angles*3)
const flat=r=>-sqrt(max(0,1-(ground/r)**2))
for(let i=0;i<heights;i++)for(let j=0;j<angles;j++){
  const r=ground+.001+(top-ground)*(i/(heights-1))**2,low=flat(r),m=low+(1-low)*(j/(angles-1))**2
  const way=reach(r,m,top),steps=60,depth=[0,0,0]
  for(let k=0;k<steps;k++){
    const a=way*(k/steps)**2,b=way*((k+1)/steps)**2,s=(a+b)/2,h=sqrt(r*r+s*s+2*r*s*m)-ground
    for(let c=0;c<3;c++)depth[c]+=thin(h,c)*(b-a)
  }
  for(let c=0;c<3;c++)outside[(i*angles+j)*3+c]=exp(-depth[c])
}
function passed(r,m,out){
  const low=flat(r)
  // The disc of the sun sinks through the horizon, it does not switch off.
  const seen=clamp((m-low+.0046)/.0092)
  if(!seen)return out.fill(0)
  const y=sqrt(clamp((r-ground)/(top-ground)))*(heights-1),x=sqrt(clamp((m-low)/(1-low)))*(angles-1)
  const i=min(heights-2,y|0),j=min(angles-2,x|0),v=y-i,u=x-j,at=(i*angles+j)*3
  for(let c=0;c<3;c++)out[c]=seen*((outside[at+c]*(1-u)+outside[at+3+c]*u)*(1-v)+(outside[at+angles*3+c]*(1-u)+outside[at+angles*3+3+c]*u)*v)
  return out
}
// Light that was scattered more than once, as if it came from everywhere: by height and by the
// height of the sun, after Hillaire.
const layers=10,suns=32,often=new Float32Array(layers*suns*3)
{
  const t=[0,0,0]
  for(let i=0;i<layers;i++)for(let j=0;j<suns;j++){
    const r=ground+.01+(top-ground-1)*(i/(layers-1))**2,to=-.35+1.35*j/(suns-1),once=[0,0,0],back=[0,0,0],n=48
    for(let k=0;k<n;k++){
      const m=1-2*(k+.5)/n,turn=k*2.399963,side=sqrt(1-m*m),low=meets(r,m)
      const way=low?-r*m-sqrt(r*r*(m*m-1)+ground*ground):reach(r,m,top),steps=16,through=[1,1,1]
      const face=m*to+side*cos(turn)*sqrt(max(0,1-to*to))
      for(let q=0;q<steps;q++){
        const s=way*(q+.5)/steps,rr=sqrt(r*r+s*s+2*r*s*m),h=rr-ground
        passed(rr,(r*to+s*face)/rr,t)
        for(let c=0;c<3;c++){
          const out=thin(h,c),gives=rayleigh[c]*exp(-h/8)+mie*exp(-h/1.2),a=exp(-out*way/steps),part=through[c]*gives*(1-a)/out
          once[c]+=part*t[c]/(4*PI)/n
          back[c]+=part/n
          through[c]*=a
        }
      }
      if(low){
        const rr=ground,up=(r*to+way*face)/rr
        passed(rr+.001,up,t)
        for(let c=0;c<3;c++)once[c]+=through[c]*t[c]*max(0,up)*.12/PI/n
      }
    }
    for(let c=0;c<3;c++)often[(i*suns+j)*3+c]=once[c]/(1-back[c])
  }
}
function again(r,m,out){
  const y=sqrt(clamp((r-ground)/(top-ground-1)))*(layers-1),x=clamp((m+.35)/1.35)*(suns-1)
  const i=min(layers-2,y|0),j=min(suns-2,x|0),v=y-i,u=x-j,at=(i*suns+j)*3
  for(let c=0;c<3;c++)out[c]=(often[at+c]*(1-u)+often[at+3+c]*u)*(1-v)+(often[at+suns*3+c]*(1-u)+often[at+suns*3+3+c]*u)*v
  return out
}

// The table of a sky: columns by the angle from the azimuth of the light, 0 to PI, rows by the
// square root of the height over the horizon. One part for air and one for haze: the shader
// knows how strongly haze shines around the light.
export const size={width:24,height:36}
function heaven(m,power,air,haze){
  const t=[0,0,0],s2=[0,0,0],steps=18,r=ground+.004,side=sqrt(max(0,1-m*m))
  for(let i=0;i<size.height;i++){
    const e=(i/(size.height-1))**2*PI/2,up=sin(e+.0006),flatPart=cos(e),way=reach(r,up,top)
    for(let j=0;j<size.width;j++){
      const face=up*m+flatPart*side*cos(PI*j/(size.width-1)),phase=3/(16*PI)*(1+face*face)
      const at=(i*size.width+j)*4,through=[1,1,1],a=[0,0,0],b=[0,0,0]
      for(let k=0;k<steps;k++){
        const from=way*(k/steps)**2,to=way*((k+1)/steps)**2,s=(from+to)/2,rr=sqrt(r*r+s*s+2*r*s*up),h=rr-ground
        const mu=(r*m+s*face)/rr
        passed(rr,mu,t)
        again(rr,mu,s2)
        const dr=exp(-h/8),dm=mie*exp(-h/1.2)
        for(let c=0;c<3;c++){
          const out=thin(h,c),step=exp(-out*(to-from)),part=through[c]*(1-step)/out
          a[c]+=part*(rayleigh[c]*dr*phase*t[c]+(rayleigh[c]*dr+dm)*s2[c])
          b[c]+=part*dm*t[c]
          through[c]*=step
        }
      }
      for(let c=0;c<3;c++){air[at+c]=a[c]*power;if(haze)haze[at+c]=b[c]*power}
    }
  }
}
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2]
// Radiance of a white sheet that faces the sun at noon is 1. The moon is brighter than in
// nature: eyes used to the dark see it like this.
const bright=PI/lum(passed(ground+.004,sin(48.6*PI/180),[0,0,0])),moonlight=8e-4,starlight=[.40e-4,.72e-4,1.35e-4]

// The three skies of an hour one above another: air and haze of the sun, air of the moon. They take
// the processor some milliseconds.
const cells=size.width*size.height*4,raw=new Float32Array(cells*3)
function tables(now,output){
  const part=k=>output.subarray(k*cells,(k+1)*cells)
  heaven(now.sun.to[1],bright,part(0),part(1))
  if(now.moon.power>0)heaven(now.moon.to[1],bright*moonlight*now.moon.power,part(2))
  else part(2).fill(0)
}
// During a two-minute day the hour changes every frame. Only integrate the
// atmosphere at the ends of a three-minute interval, then interpolate in
// linear light. The actual lamp, its shadow and the clouds still move each frame.
const samples=[]
function cycleTables(hour,settings){
  const tick=hour*20,first=Math.floor(tick),blend=tick-first
  for(let i=first;i<=first+1;i++){
    const sample=samples[i%2]??={data:new Float32Array(raw.length)}
    if(sample.tick===i&&sample.phase===settings.moon)continue
    // The scattering tables depend on elevation, independent of azimuth.
    tables(heavens(i/20,settings),sample.data)
    sample.tick=i
    sample.phase=settings.moon
  }
  const a=samples[first%2].data,b=samples[(first+1)%2].data
  for(let i=0;i<raw.length;i++)raw[i]=a[i]+(b[i]-a[i])*blend
}
let done
function skies(hour,settings){
  const asked=[hour,settings.sunrise,settings.moon,settings.timeMode].join()
  if(done?.asked===asked)return done
  const now=heavens(hour,settings),n=cells
  const sunUp=now.sun.to[1],moonUp=now.moon.to[1],moon=now.moon.power
  if(settings.timeMode==='cycle')cycleTables(hour,settings)
  else tables(now,raw)
  const t=[0,0,0],direct=c=>c.map(v=>v*bright/PI)
  // Eyes in the dark see the light of the moon cool.
  const cool=c=>c.map((v,k)=>v**.55*[.74,.98,1.32][k]*moonlight*moon)
  const sun=direct(passed(ground+.004,sunUp,t)),night=cool(direct(passed(ground+.004,moonUp,t)))
  // The clouds are a kilometre higher and see the sun longer.
  const cloudSun=direct(passed(ground+1.6,sunUp,t)),cloudMoon=cool(direct(passed(ground+1.6,moonUp,t)))
  // Light of the whole sky on level ground, and the mean of its lower part before the viewer.
  const sky=[...starlight],low=[...starlight]
  let all=0,near=0
  for(let i=0;i<size.height-1;i++){
    const e=((i+.5)/(size.height-1))**2*PI/2,de=((i+1)**2-i*i)/(size.height-1)**2,w=sin(e)*cos(e)*de,v=e<.5?cos(e)*de:0
    for(let j=0;j<size.width;j++){
      const at=(i*size.width+j)*4,face=sunUp*sin(e)+cos(e)*sqrt(1-sunUp**2)*cos(PI*j/(size.width-1)),glow=forward(face)
      all+=w;near+=v
      for(let c=0;c<3;c++){
        const l=raw[at+c]+raw[n+at+c]*glow+raw[2*n+at+c]
        sky[c]+=l*w;low[c]+=l*v
      }
    }
  }
  for(let c=0;c<3;c++){sky[c]=(sky[c]-starlight[c])/all+starlight[c];low[c]=(low[c]-starlight[c])/near+starlight[c]}
  return done={asked,now,sunUp,moonUp,sun,night,cloudSun,cloudMoon,sky,low}
}
// Everything that the shaders have to know about the light of an hour in the given weather, see
// weather.js. table: Float32Array for the three skies.
export function daylight(hour,settings,{cover,thick},table){
  const {now,sunUp,moonUp,sun,night,cloudSun,cloudMoon,...open}=skies(hour,settings)
  // A closed deck hides sun and moon and spreads a part of all light from above evenly, without its colour.
  const bare=(1-cover)**2,above=[0,1,2].map(c=>sun[c]*max(0,sunUp)+night[c]*max(0,moonUp)+open.sky[c])
  const grey=lum(above),dim=.52-.36*thick,deck=above.map((v,c)=>(grey+.35*(v-grey))*dim*[.93,1,1.02][c])
  const under=(clear,part)=>clear.map((v,c)=>v+(deck[c]*part-v)*min(1,cover*1.15))
  const sky=under(open.sky,.80-.18*thick),low=under(open.low,.92-.2*thick)
  // Each hour is exposed for its own light, but a little less than fully: evening stays evening.
  // So does the balance of white: eye and camera take back half of a colour that lies on everything.
  const fall=c=>bare*(sun[c]*max(.12,sunUp)+night[c]*max(.12,moonUp))+sky[c],all3=[0,1,2].map(fall),key=lum(all3)+1.1*lum(low)
  // Under a closed deck one soft curve leads from noon to a night without a moon, a storm stays darker.
  const clear=1.95*(1/(key+1.2e-4))**.56,closed=(.96-.48*thick)*(grey/.81)**.3/lum(deck)
  const gain=clear**(1-cover)*closed**cover,whole=lum(all3),balance=all3.map(v=>(whole/v)**.08),mean=lum(all3.map((v,c)=>v*balance[c]))/whole
  const gains=balance.map(v=>gain*v/mean),scale=(c,part=1)=>c.map((v,k)=>v*gains[k]*part)
  for(let i=0;i<table.length;i++)table[i]=i%4<3?raw[i]*gains[i%4]:0
  return {now,gain,lamp:scale(now.solar?sun:night,bare),cloudLamp:scale(now.solar?cloudSun:cloudMoon),sky:scale(sky),low:scale(low),
    stars:scale(starlight),deck:scale(deck)}
}
// Cornette-Shanks: how haze throws the light of a lamp forward.
const g=.78
const forward=x=>3/(8*PI)*(1-g*g)*(1+x*x)/((2+g*g)*(1+g*g-2*g*x)**1.5)
