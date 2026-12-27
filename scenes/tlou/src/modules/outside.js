import * as T from '../../../../build/libs/three/three.module.min.js'
import {view} from './layout.js'
import {daylight} from './surface.js'
import {breeze,airflow} from './wind.js'
import lens from '../shaders/garden.lens.glsl'
import air from '../shaders/garden.glsl'
import skyVertex from '../shaders/sky.vert'
import skyFragment from '../shaders/sky.frag'
import plantVertex from '../shaders/garden.plants.vert'
import plantFragment from '../shaders/garden.plants.frag'
import houseVertex from '../shaders/garden.house.vert'
import houseFragment from '../shaders/garden.house.frag'
import groundVertex from '../shaders/garden.ground.vert'
import groundFragment from '../shaders/garden.ground.frag'

// Share in the light of the whole sky, then the colours at the horizon, twelve degrees up
// and overhead, for day, golden hour, twilight and night. Only their ratios count: the
// brightness always follows daylight.skyTint, because that is what lights the room.
const skies=[
  [1.25,[.8,.86,.68],[.44,.64,.74],[.17,.33,.6]],
  [.32,[2.45,1.13,.38],[1.08,.86,.92],[.4,.54,.92]],
  [.11,[1.34,1.03,1.2],[.68,.9,1.6],[.3,.48,1.3]],
  [.034,[.72,1.05,1.7],[.27,.49,1.08],[.07,.17,.54]]]
const rows=['airLow','airMid','airTop']
const {PI,cos,sin,sqrt,floor,max,min}=Math
const HAZE=320
// The same garden grows every time and for every quality.
function dice(seed){
  return (a=1,b=0)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return b+(a-b)*seed/4294967296
  }
}
// The ground behind a column of the original picture, so many metres from the lens.
function behind(column,distance){
  const side=(column-view.width/2)/view.focal*distance,c=cos(view.yaw),s=sin(view.yaw)
  return [view.eye[0]+c*side+s*distance,view.eye[2]+s*side-c*distance]
}
const ground=(x,z)=>{
  const far=min(1,max(0,Math.hypot(x-2.7,z)-5)/40)
  return -1.15+far*(.22*sin(x*.11+1.3)*cos(z*.09)+.12*sin(x*.31+z*.23))
}

// Three soft fields of noise that repeat without a seam.
function noiseMap(roll){
  const size=256,data=new Uint8Array(size*size*4)
  for(let channel=0;channel<3;channel++){
    const sum=new Float32Array(size*size)
    for(let octave=0,cells=4*2**channel,gain=1;octave<5;octave++,cells*=2,gain*=.52){
      const knots=Float32Array.from({length:cells*cells},()=>roll())
      const span=size/cells
      for(let y=0;y<size;y++){
        const v=y/span,j=floor(v),b=v-j,q=b*b*(3-2*b),low=j*cells,high=(j+1)%cells*cells
        for(let x=0;x<size;x++){
          const u=x/span,i=floor(u),a=u-i,p=a*a*(3-2*a),next=(i+1)%cells
          const top=knots[low+i]+(knots[low+next]-knots[low+i])*p,down=knots[high+i]+(knots[high+next]-knots[high+i])*p
          sum[y*size+x]+=gain*(top+(down-top)*q)
        }
      }
    }
    for(let i=0;i<sum.length;i++)data[i*4+channel]=max(0,min(255,(sum[i]/2-.5)*340+128))
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
// Six tiles: three bunches of leaves, a tuft of grass, the ear of a grass and a white umbel.
// Red says how much a leaf turns to the light.
function leafMap(roll){
  const size=256,sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
  sheet.width=size*3;sheet.height=size*2
  const tone=k=>`rgb(${floor(255*k)},0,0)`
  function blade(x,y,length,width,turn,shade){
    pen.save()
    pen.translate(x,y);pen.rotate(turn)
    pen.beginPath();pen.moveTo(0,0)
    pen.quadraticCurveTo(length*.35,-width,length,0)
    pen.quadraticCurveTo(length*.35,width,0,0)
    pen.fillStyle=tone(shade);pen.fill()
    pen.restore()
  }
  // Broad leaves, small leaves, a loose twig.
  for(const [tile,count,length,spread] of [[0,75,38,84],[1,190,20,92],[2,48,30,96]]){
    const x=(tile+.5)*size,y=size/2
    for(let i=0;i<count;i++){
      const a=roll(2*PI),r=spread*sqrt(roll())*(.75+.25*cos(a*3+tile))
      const l=length*roll(1.15,.7),k=min(1,.15+.75*i/count*roll(1.3,.5)+roll(.25))
      blade(x+cos(a)*r-cos(a)*l*.4,y+sin(a)*r-sin(a)*l*.4,l,l*roll(.5,.32),a+roll(1.1,-1.1),k)
    }
  }
  // The blades start on an oval patch of ground, the front ones lower.
  for(let i=0;i<130;i++){
    const a=roll(PI),x=size*.5+roll(66,-66)*sin(a),y=2*size-46+34*i/130-14*(1-sin(a)),h=roll(190,60),tip=x+roll(66,-66)*h/160,w=roll(3.2,1.3)
    pen.beginPath();pen.moveTo(x-w*.4,y)
    pen.quadraticCurveTo(x-w,y-h*.6,tip,y-h)
    pen.quadraticCurveTo(x+w,y-h*.6,x+w*.4,y)
    pen.fillStyle=tone(.15+.75*i/130*roll(1.1,.4));pen.fill()
  }
  pen.lineCap='round'
  function hair(x0,y0,x1,y1,width,shade){
    pen.beginPath();pen.moveTo(x0,y0);pen.quadraticCurveTo(x1,(y0*2+y1)/3,x1,y1)
    pen.lineWidth=width;pen.strokeStyle=tone(shade);pen.stroke()
  }
  for(let i=0;i<95;i++){
    const k=roll(),x=size*1.5,y=2*size-24-k*190,out=(8+34*Math.sin(PI*min(1,k*1.15+.08)))*roll(1,-1)
    hair(x,y,x+out,y-roll(34,16),1.3,.5)
    blade(x+out,y-roll(24,10),roll(17,9),roll(4.5,2.5),-PI/2+out*.012+roll(.5,-.5),roll(1,.4))
  }
  for(let i=0;i<16;i++){
    const a=(i+.5)/16*2-1,x=size*2.5+a*88,y=2*size-150-34*(1-a*a)+roll(8,-8)
    hair(size*2.5,2*size-22,x,y,2,.35)
    for(let k=0;k<17;k++){
      pen.beginPath();pen.arc(x+roll(15,-15),y+roll(6,-9),roll(4.4,2.4),0,2*PI)
      pen.fillStyle=tone(roll(1,.55));pen.fill()
    }
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  map.premultiplyAlpha=true
  return map
}

// Everything that grows is a list of leaf bunches and stems. Each plant leans as a whole.
function planting(roll){
  const bits=[],plants=[]
  const colour=(a,b)=>{const k=roll();const light=roll(1.15,.85);return a.map((v,i)=>(v+(b[i]-v)*k)*light*roll(1.05,.95))}
  function plant(x,z,height,flex){
    plants.push({x,y:ground(x,z)+height*.7,z,flex,pace:3.4/sqrt(height),push:[0,0],was:[0,0],speed:[0,0]})
    return plants.length-1
  }
  function stem(from,to,r0,r1,bend,id,h0,h1,sun,sky,tint){
    bits.push({spot:[...from,r0],form:[-1,r1,bend,id],crown:[to[0]-from[0],to[1]-from[1],to[2]-from[2],h0],lump:[sun,sky,0,h1],tint})
  }
  // A crown is made of boughs, each with its own round bunch of leaves.
  function tree({at:[x,z],height,wide,boughs,leaves,tile=0,size,trunk=.3,low=.32,tints}){
    const id=plant(x,z,height,.012*height),base=ground(x,z),r=wide/2,ry=height*(1-low)/2,cy=base+height-ry
    const fork=[x+roll(.03,-.03)*height,base+height*(low+.12),z]
    const bark=[.09,.075,.055]
    if(trunk){
      stem([x,base-.1,z],fork,height*.024,height*.016,roll(.02,-.02)*height,id,0,low+.12,.25,.4,bark)
      for(let i=0;i<5;i++)tuft(x+.35*cos(i*1.26),z+.35*sin(i*1.26),roll(.5,.3),roll(.9,.6),id,meadow)
    }
    for(let i=0;i<boughs;i++){
      const y=1-2*(i+.5)/boughs,a=i*2.39996+roll(.7),ring=sqrt(1-y*y)
      const depth=roll(.74,.5),q=[cos(a)*ring*depth,y*depth*.95,sin(a)*ring*depth]
      const c=[x+q[0]*r,cy+q[1]*ry,z+q[2]*r],h=(c[1]-base)/height
      const rb=roll(.52,.36)*min(r,ry*1.2)
      if(trunk)stem(fork,c,height*.009,height*.004,roll(.03,-.03)*height,id,low+.12,h,.2,.35,bark)
      const skin=colour(...tints)
      for(let k=0;k<leaves;k++){
        const v=1-2*(k+.5)/leaves,b=k*2.39996+roll(1),w=sqrt(1-v*v),d=roll(1,.45)
        const l=[cos(b)*w*d,v*d,sin(b)*w*d]
        const p=[c[0]+l[0]*rb,c[1]+l[1]*rb*.8,c[2]+l[2]*rb]
        const own=[(p[0]-x)/r,(p[1]-cy)/ry,(p[2]-z)/r],norm=max(1,Math.hypot(...own))
        bits.push({spot:[...p,(size??rb*1.05)*roll(1.25,.8)],form:[tile===0&&roll()<.3?2:tile,roll(2*PI),roll(1,.75),id],
          crown:[...own.map(value=>value/norm),max(0,(p[1]-base)/height)],lump:[...l,0],tint:skin.map(value=>value*roll(1.12,.88))})
      }
    }
  }
  function tuft(x,z,height,wide,id,tints){
    const y=ground(x,z)
    bits.push({spot:[x,y-wide*.12,z,wide],form:[3,roll(.3,-.3),height/wide,id],crown:[0,.9,0,.15],lump:[0,.9,0,0],tint:colour(...tints)})
  }
  // An upright card on top of a stalk: an ear or an umbel.
  function head(tip,tile,size,tilt,id,tint){
    bits.push({spot:[...tip,size],form:[tile,tilt,1,id],crown:[0,.5,0,1],lump:[0,.5,0,0],tint})
  }
  return {bits,plants,plant,stem,tree,tuft,head,colour}
}
const green=[[.03,.058,.01],[.075,.11,.02]],olive=[[.08,.105,.028],[.14,.145,.042]],sunny=[[.17,.2,.06],[.27,.26,.09]],grey=[[.055,.075,.032],[.1,.115,.055]]
const straw=[[.34,.31,.17],[.5,.46,.28]],meadow=[[.05,.08,.018],[.125,.135,.045]]

function garden(roll){
  const g=planting(roll)
  // What the window shows, measured in the original picture: column, metres from the lens.
  const seen=[
    // Tall trees beside the building, almost dissolved in the haze.
    [1890,90,8.4,6,12,sunny],[1995,108,7.4,4.6,11,sunny],[1760,80,8.6,8,10,olive],[2880,72,7.2,6,12,olive],[3090,60,8.4,8,10,green],
    // Small trees and shrubs across the meadow.
    [2070,50,1.6,3,8,grey],[2160,54,1.45,2.6,7,grey],[2262,46,1.6,1.5,7,grey],[2375,58,1.3,3.2,7,grey],[2660,44,1.9,3.2,9,grey],[1960,42,2,3.4,9,grey],[2520,50,1.6,3,7,olive],
    // Shrubs near the house.
    [2110,21,.95,2.1,9,green],[2235,26,.95,2,8,green],[1940,18,1.7,2.4,9,green],[2690,15,1.1,1.9,9,grey],[2600,19,1.05,2,8,green],[2840,17,1.6,2.2,9,green],[2400,24,1,2.4,8,green]]
  for(const [column,distance,height,wide,boughs,tints] of seen){
    const shrub=height<2.6
    g.tree({at:behind(column,distance),height,wide,boughs,leaves:shrub?15:17,tile:roll()<.45?1:0,trunk:shrub?0:.3,low:shrub?.02:.24,tints})
  }
  // Dry stalks and long blades between the window and the shrubs.
  const clumps=Array.from({length:7},(_,i)=>g.plant(...behind(2000+i*130,6+i%3),1.4,.045+.007*(i%4)))
  for(let i=0;i<110;i++){
    const column=i<66?roll(2980,2540):roll(2540,1880),distance=roll(9.5,4.6)
    const kind=roll(),id=clumps[i%7],height=roll(1.36,.75),lean=[roll(.5,-.5),roll(.4,-.4)]
    // The strongest gust must not bend a tip into the wall: what leans that way stands farther out.
    const close=behind(column,distance)[1]+max(0,lean[1]*height*.7)+1.05
    const [x,z]=behind(column,distance+max(0,close)/.6),y=ground(x,z)
    const tip=[x+lean[0]*height*.7,y+height,z+lean[1]*height*.7],tilt=lean[0]*.5
    if(kind<.5)g.stem([x,y,z],tip,.004,.0003,roll(.24,-.24),id,0,1,.45,.45,g.colour(...green))
    else{
      const tint=g.colour(...straw),umbel=kind>.9
      g.stem([x,y,z],tip,.0026,.0013,roll(.1,-.1),id,0,1,.5,.5,umbel?g.colour(...olive):tint)
      const size=umbel?roll(.2,.13):roll(.3,.18)
      g.head([tip[0],tip[1]-size*.1,tip[2]],umbel?5:4,size,tilt,id,umbel?[.3,.33,.2]:tint)
    }
  }
  // The garden goes on where only another place in the room would show it.
  for(let i=0;i<22;i++){
    const a=(i+roll(.8,.2))/22*PI*1.04-PI*.52
    if(a>.5&&a<1.08)continue
    const d=roll(75,16),height=d<28?roll(3,1.3):roll(9,4.5)
    g.tree({at:[view.eye[0]+2+sin(a)*d,-cos(a)*d],height,wide:height*roll(1.25,.85),boughs:8,leaves:10,tile:i%2,trunk:height<3?0:.3,low:height<3?.02:.28,tints:[green,olive,grey][i%3]})
  }
  // Tall grass in drifts, taller and sparser near the house.
  const drifts=Array.from({length:6},(_,i)=>g.plant(i*6-6,-8-i*5,1.1,.05))
  for(let i=0;i<1500;i++){
    const seen=i<650,d=(seen?5.5:4)+64*roll()**1.5,a=roll(2*PI),[x,z]=seen?behind(roll(3050,1700),d):[2.7+sin(a)*d,cos(a)*d]
    if(z>-3)continue
    g.tuft(x,z,roll(.75,.35),roll(1.4,.75),drifts[i%6],meadow)
  }
  return g
}

// The building stands across the meadow, turned as its cornice in the picture tells.
const house={at:behind(2321,99.8),turn:-1.984,long:11,deep:9,high:6.05}
function building(){
  const {long,deep,high}=house,boxes=[]
  const wall=[.175,.155,.088,0],dark=[.075,.078,.052,0],trim=[.04,.05,.038,0],pane=[.03,.045,.04,1],board=[.2,.17,.11,0],roof=[.12,.12,.1,0]
  function box(x0,x1,y0,y1,z0,z1,paint,face=[0,0,0]){
    const part={middle:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],size:[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],paint,face}
    boxes.push(part)
    return part
  }
  box(4.7,long-.25,high-.1,high+.36,-deep+.6,-.3,dark)
  box(4.6,long-.15,high+.36,high+.45,-deep+.5,-.2,wall)
  box(-.05,long+.05,-.6,.55,-deep-.05,.05,roof)
  box(0,long,.4,high-.1,-deep,0,wall)
  box(-.1,long+.1,high-.58,high-.48,-deep-.1,.1,wall)
  const ledge=box(-.38,long+.38,high-.26,high,-deep-.38,.38,trim)
  // The four walls: a place along the wall and a way out of it.
  const sides=[[long,(s,o)=>[s,o],[0,0,1]],[deep,(s,o)=>[long+o,-s],[1,0,0]],[long,(s,o)=>[long-s,-deep-o],[0,0,-1]],[deep,(s,o)=>[-o,s-deep],[-1,0,0]]]
  sides.forEach(([length,place,face],side)=>{
    const part=(s0,s1,y0,y1,out,paint)=>{
      const a=place(s0,-.1),b=place(s1,out)
      box(min(a[0],b[0]),max(a[0],b[0]),y0,y1,min(a[1],b[1]),max(a[1],b[1]),paint,face)
    }
    function opening(s,w,y,h,shut){
      part(s-.16,s+w+.16,y-.12,y+h+.2,.05,trim)
      part(s,s+w,y,y+h,.06,shut?board:pane)
      if(!shut){
        part(s+w/2-.045,s+w/2+.045,y,y+h,.09,trim)
        part(s,s+w,y+h*.62,y+h*.62+.07,.09,trim)
      }
      part(s-.24,s+w+.24,y-.2,y-.08,.2,trim)
    }
    if(side===0){
      part(1.55,5.65,4.95,5.1,.12,trim);opening(1.9,1.7,3.5,1.35,true);opening(3.85,1.55,3.5,1.35,false);opening(8.7,1.4,3.5,1.35,false)
      opening(1.9,1.6,.9,1.5,false);opening(4.6,1.6,.9,1.5,true);opening(9,1.3,.9,1.5,false)
      part(7,8.2,0,2.35,.07,board)
    }else for(let i=0,n=side%2?3:4;i<n;i++){
      const s=(i+.5)*length/n-.65
      opening(s,1.3,3.5,1.35,(i+side)%4===3);opening(s,1.3,.9,1.5,(i*side)%3===2)
    }
  })
  return {boxes,ledge}
}
function quads(shape,bits,sizes){
  const geometry=new T.InstancedBufferGeometry()
  geometry.index=shape.index
  geometry.setAttribute('position',shape.attributes.position)
  geometry.instanceCount=bits.length
  for(const [name,size] of Object.entries(sizes)){
    const values=new Float32Array(bits.length*size)
    bits.forEach((bit,i)=>values.set(bit[name],i*size))
    geometry.setAttribute(name,new T.InstancedBufferAttribute(values,size))
  }
  return geometry
}

// Sky, building, trees and meadow beyond the window. The parts are painted from far to near
// and only the building writes depth, so that soft edges lie correctly over one another.
export async function outside(world){
  const {camera,light,wind}=world,object=new T.Group()
  const {bits,plants}=garden(dice(20130614))
  const uniforms={noise:{value:noiseMap(dice(7))},leaves:{value:leafMap(dice(26))},time:{value:0},breeze,phase:world.phase,
    dome:{value:new T.Vector3()},lampLight:{value:new T.Vector3()},toLamp:{value:light.toLamp},
    sway:{value:plants.map(()=>new T.Vector2())},cornice:{value:[]}}
  for(const name of rows)uniforms[name]={value:new T.Vector3()}
  const defines={HAZE:HAZE.toFixed(1),PLANTS:plants.length,PIXEL:'.00025',RAYS:9}
  const soft={uniforms,defines,transparent:true,premultipliedAlpha:true,depthWrite:false}
  function layer(geometry,material,order){
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    mesh.renderOrder=order
    object.add(mesh)
    return mesh
  }
  // The dome is drawn after all solid things of the room, only where nothing hides it.
  layer(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({uniforms,defines,side:T.BackSide,depthWrite:false,vertexShader:skyVertex,fragmentShader:air+skyFragment}),90)
  // The colours of the hour.
  function tint(){
    const {x,y,z}=daylight.skyTint.value,level=.2126*x+.7152*y+.0722*z,phase=world.phase.value.toArray()
    const total=skies.reduce((sum,[weight],i)=>sum+weight*phase[i],1e-6)
    rows.forEach((name,row)=>{
      const colour=uniforms[name].value.set(0,0,0)
      skies.forEach(([weight,...bands],i)=>colour.addScaledVector(new T.Vector3(...bands[row]),level*weight*phase[i]/total))
    })
    // In the open the blue overhead counts as much as the bright horizon.
    const {dome,airMid,airTop}=uniforms
    dome.value.copy(airMid.value).add(airTop.value)
    dome.value.multiplyScalar(level/(.2126*dome.value.x+.7152*dome.value.y+.0722*dome.value.z+1e-6)).lerp(daylight.skyTint.value,.5)
    // The sun of the room may be much stronger than its sky. Outdoors both stay in balance,
    // or the garden would outshine the window.
    const {color:{r,g,b},intensity}=light.lamp,strength=(.2126*r+.7152*g+.0722*b)*intensity
    uniforms.lampLight.value.set(r,g,b).multiplyScalar(intensity*7.7*level/(strength+2*level+1e-6))
  }

  // Rings of ground around the house, closer together where the camera is near.
  const land=new T.PlaneGeometry(1,1,96,40),spots=land.attributes.position
  for(let i=0;i<spots.count;i++){
    const a=spots.getX(i)*2*PI,d=.4+320*(.5-spots.getY(i))**3,x=2.7+sin(a)*d,z=-.8-cos(a)*d
    spots.setXYZ(i,x,ground(x,z),z)
  }
  layer(land,new T.ShaderMaterial({...soft,side:T.DoubleSide,vertexShader:air+groundVertex,fragmentShader:air+groundFragment}),-50)

  const {boxes,ledge}=building(),home=layer(quads(new T.BoxGeometry(1,1,1),boxes,{middle:3,size:3,face:3,paint:4}),
    new T.ShaderMaterial({...soft,depthWrite:true,vertexShader:lens+air+houseVertex,fragmentShader:lens+air+houseFragment}),-48)
  home.position.set(house.at[0],ground(...house.at),house.at[1])
  home.rotation.y=house.turn
  uniforms.cornice.value=[new T.Vector3(...ledge.middle),new T.Vector3(...ledge.size)]

  const quad=new T.PlaneGeometry(1,1),leafy=new T.ShaderMaterial({...soft,vertexShader:airflow+lens+air+plantVertex,fragmentShader:plantFragment})
  const beyond=layer(new T.BufferGeometry(),leafy,-49),before=layer(new T.BufferGeometry(),leafy,-47)
  const from=new T.Vector3(1e3,0,0),gap=bit=>(bit.spot[0]-from.x)**2+(bit.spot[1]-from.y)**2+(bit.spot[2]-from.z)**2
  let share=1
  // Far bunches first, seen from where the camera stands.
  function arrange(){
    from.copy(camera.position)
    const edge=(house.at[0]-from.x)**2+(house.at[1]-from.z)**2
    const order=bits.filter((bit,i)=>bit.form[0]<0||i%10<share*10).map(bit=>({bit,far:gap(bit)})).sort((a,b)=>b.far-a.far)
    const sizes={spot:4,form:4,crown:4,lump:4,tint:3}
    for(const [mesh,part] of [[beyond,order.filter(({far})=>far>=edge)],[before,order.filter(({far})=>far<edge)]]){
      mesh.geometry.dispose()
      mesh.geometry=quads(quad,part.map(({bit})=>bit),sizes)
    }
  }
  const gale={},step=1/60
  let rest=0
  // A plant is a heavy spring: gusts bend it, it swings back slowly.
  function bend({x,y,z,push,was,speed,pace,flex}){
    wind(x,y,z,gale)
    for(let k=0;k<2;k++){
      was[k]=push[k]
      speed[k]+=(((k?gale.z:gale.x)*flex-push[k])*pace*pace-speed[k]*.5*pace)*step
      push[k]+=speed[k]*step
    }
  }
  return {object,
    refine(level){
      share=[.6,.8,1][level.mesh]
      arrange()
    },
    update(t,dt){
      uniforms.time.value=t
      for(rest+=dt;rest>=step;rest-=step)plants.forEach(bend)
      // Shown between the last two steps: the screen has its own rhythm.
      const part=rest/step
      plants.forEach(({push,was},i)=>uniforms.sway.value[i].set(was[0]+(push[0]-was[0])*part,was[1]+(push[1]-was[1])*part))
    },
    draw(){
      tint()
      if(camera.position.distanceToSquared(from)>.01)arrange()
    }}
}
