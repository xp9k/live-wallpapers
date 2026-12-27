import * as T from '../../../../build/libs/three/three.module.min.js'
import {view,nightstand,bookcase,table,chairs} from './layout.js'
import {snap,sight,dice} from './plants.js'
import {fly,shine,smooth} from './flight.js'
import vertexShader from '../shaders/firefly.vert'
import fragmentShader from '../shaders/firefly.frag'

const most=160
// Where the reference picture shows them, pixel after pixel.
const seen=[1433,3,1384,74,874,143,1642,174,1155,178,2090,190,1633,234,2536,272,936,286,1483,322,1637,344,986,368,2296,402,1546,403,1807,409,1602,430,2277,436,1031,462,2317,471,1309,479,1677,478,791,481,1200,477,1497,479,960,500,841,499,2161,507,1756,512,1814,511,893,517,1252,530,2140,562,1046,569,875,571,1355,590,1081,594,1945,593,664,600,1844,619,1357,623,1579,631,992,634,100,635,2265,654,573,658,2329,665,1800,666,2575,667,2145,673,2294,671,545,675,2201,680,262,687,2233,702,2496,703,397,711,1632,721,1391,724,490,724,1701,727,611,727,1541,745,2158,738,674,745,1715,750,1764,753,1851,751,2036,751,847,753,604,756,2345,761,958,768,2188,772,2287,776,2168,792,2121,801,267,803,1795,806,2275,829,572,833,1589,831,1332,853,2251,880,2025,886,2282,912,998,946,288,1014,2209,1068,228,1196,675,1288]
// The bed stands as bed.js builds it: x from the foot to the head, z from the near to the far side.
const frame={at:[-.446,-4.585],yaw:2.945,length:2.395,width:1.606}
function berth(x0,x1){
  const {at,yaw,width}=frame,c=Math.cos(yaw),s=Math.sin(yaw)
  return [[x0,0],[x0,width],[x1,width],[x1,0]].map(([x,z])=>[at[0]+c*x+s*z,at[1]-s*x+c*z])
}
// Upright boxes round the furniture as it was built: corners on the floor, bottom and top.
const tableTop=.862,seat=.502,back=1.003,arch=1.285
const boxes=[
  [berth(0,frame.length),0,.80],[berth(1.6,frame.length),0,.96],[berth(frame.length-.1,frame.length),0,arch],
  [nightstand.corners,0,nightstand.height+.02],[bookcase.corners,0,bookcase.height+.03],
  [table.legs,0,tableTop+.02],
  ...chairs.flatMap(({back:rest,front})=>[[[...rest,...near(rest[1],front)],0,seat+.02],[[...rest,...near(rest[1],rest.map(([x,z])=>[x+.03,z-.03]))],0,back+.02]])
]
function near(p,[a,b]){return Math.hypot(a[0]-p[0],a[1]-p[1])<Math.hypot(b[0]-p[0],b[1]-p[1])?[a,b]:[b,a]}
// Distance to the nearest piece of furniture or to the floor.
function clear({x,y,z}){
  let least=y
  for(const [corners,low,high] of boxes){
    let inside=true,flat=Infinity,sign=0
    corners.forEach(([ax,az],i)=>{
      const [bx,bz]=corners[(i+1)%corners.length],ex=bx-ax,ez=bz-az
      const cross=ex*(z-az)-ez*(x-ax)
      if(sign&&cross*sign<0)inside=false
      sign||=Math.sign(cross)
      const t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)))
      flat=Math.min(flat,Math.hypot(x-ax-ex*t,z-az-ez*t))
    })
    if(inside)flat=0
    least=Math.min(least,Math.hypot(flat,Math.max(0,y-high,low-y)))
  }
  return least
}
// Some come down now and then to rest: on the table, a chair, the bed, the nightstand and the stones.
// Pixels of the reference picture where they sit.
const perches=[[1840,1004],[2062,984],[1170,1046],[905,1055],[250,1062],[540,826],[640,972],[1762,1142],[1462,1000],[1958,700],[1305,966],[1100,1042],[1705,905]]

// How deep the open air is behind every patch of the picture, from the corners of the rock itself.
// A fly nearer to the eye than the rock round its own pixel can not be inside of it.
function hollow(parts){
  const cell=12,wide=Math.ceil(view.width/cell),high=Math.ceil(view.height/cell),near=new Float32Array(wide*high).fill(Infinity),p=new T.Vector3()
  const place=({x,y,z})=>[Math.floor((view.width/2+view.focal*(x-view.eye[0])/-z)/cell),Math.floor((view.horizon-view.focal*(y-view.eye[1])/-z)/cell)]
  for(const part of parts)part?.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh)return
    mesh.updateWorldMatrix(true,false)
    const {position}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
      if(p.z>-.4)continue
      const [x,y]=place(p)
      if(x>=0&&y>=0&&x<wide&&y<high)near[y*wide+x]=Math.min(near[y*wide+x],-p.z)
    }
  })
  // Free way in front of the rock, the least of the patches around. Beside the picture its edge counts.
  return at=>{
    const [x,y]=place(at);let least=Infinity
    for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)
      least=Math.min(least,near[Math.max(0,Math.min(high-1,y+j))*wide+Math.max(0,Math.min(wide-1,x+i))])
    return least+at.z
  }
}

export async function fireflies(world){
  const random=dice(77),{scene,light,settings}=world,flies=[]
  const pixels=[]
  for(let i=0;i<most;i++){
    const j=i<seen.length/2?i:Math.floor(random()*seen.length/2),stray=i<seen.length/2?0:1
    pixels.push([seen[j*2]+stray*(random()-.5)*320,Math.min(1330,Math.max(120,seen[j*2+1]+stray*(random()-.5)*220))])
  }
  const {min}=Math
  // Rock and furniture are there when all parts are refined, so the homes are chosen only then.
  function settle(){
    // How far the rock is around every home, in a ring of pixels.
    const ring=pixels.flatMap(([u,v])=>[[u,v,6.5],...[0,1,2,3,4,5].map(k=>[u+150*Math.cos(k*Math.PI/3),v+150*Math.sin(k*Math.PI/3),6.5])])
    const rock=snap(scene,ring),spot=new T.Vector3()
    pixels.forEach(([u,v],i)=>{
      const wall=rock.slice(i*7,i*7+7).map(r=>r.z).sort((a,b)=>a-b)
      // The first furniture on the line of sight hides what is behind it.
      let far=Math.min(rock[i*7].z,wall[2])-.3
      for(let z=3.4;z<far;z+=.05)if(clear(sight(u,v,z,spot))<.09){far=z-.05;break}
      const deep=Math.max(2.9,Math.min(far,3.5+(far-3.5)*(1-.75*random()*random())))
      const home=sight(u,v,deep)
      const free=Math.max(.03,Math.min(clear(home)-.05,wall[0]>deep?(wall[0]-deep)*.8+.12:.12,.62))
      const w=()=>random()*Math.PI*2
      flies.push({home,free,number:random(),perch:null,
        turns:Array.from({length:9},(_,k)=>[[.62,.27,.11][k%3]*(k>2&&k<6?.62:1),(2*Math.PI)/([31,12.5,4.7][k%3]*(.75+.5*random())),w()]),
        pause:[(2*Math.PI)/(9+9*random()),w()],
        // Most glow in slow waves, the others flash like Photinus: half a second every five or six.
        flash:random()<.2,beat:0,start:random()*100,power:.22+.78*Math.pow(random(),1.7),size:.55+1.15*Math.pow(random(),2.2),order:0})
    })
    const rest=snap(scene,perches.map(([u,v])=>[u,v,6]),['cave','formations','bed','bedding','nightstand','table','chairs'])
    flies.forEach((fly,i)=>{
      fly.beat=fly.flash?4.6+2.2*random():3.4+5.5*random()
      // The dusk brings them out one by one.
      fly.order=random()
      if(i%7===3&&rest[(i-3)/7]?.rock){
        const {at,normal}=rest[(i-3)/7]
        fly.perch=at.clone().addScaledVector(normal,.006)
        fly.home=fly.perch.clone().add(new T.Vector3((random()-.5)*.3,.42+.25*random(),.12+.2*random()))
        fly.free=Math.max(.05,Math.min(.4,clear(fly.home)-.05))
        fly.rest=[46+40*random(),random()*80]
      }
    })
    // No way leads into rock or furniture: the whole room a fly can ever reach has to be free.
    // Where it is not, the fly keeps closer to its home, or the home moves towards the viewer.
    const air=hollow([world.cave,scene.getObjectByName('formations')]),p=new T.Vector3(),steps=[-1,-.5,0,.5,1]
    const open=(home,free)=>steps.every(x=>steps.every(y=>steps.every(z=>{
      p.set(home.x+x*free,home.y+y*(free*.62+.012),home.z+z*free)
      return p.z<-1.5&&air(p)>.05&&clear(p)>.03
    })))
    for(const fly of flies){
      const first=fly.home.clone(),free=fly.free
      search:for(const share of [1,.75,.55,.4,.28,.18,.1,.04])for(const pull of fly.perch?[0]:[0,.04,.08,.13,.2,.3]){
        fly.home.copy(first).lerp(p.set(...view.eye),pull);fly.free=free*share
        if(open(fly.home,fly.free))break search
      }
    }
  }

  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const [at,glow]=[['at',4],['glow',4]].map(([name,size])=>{
    const attribute=new T.InstancedBufferAttribute(new Float32Array(most*size),size)
    attribute.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,attribute)
    return attribute
  })
  const pixel={value:new T.Vector2()}
  const material=new T.ShaderMaterial({uniforms:{pixel},vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  const object=new T.Mesh(geometry,material)
  object.frustumCulled=false
  object.renderOrder=20
  object.visible=false
  object.userData.moving=true
  let time=0
  const here=new T.Vector3(),size=new T.Vector2()
  function draw(){
    const night=light.night.value,sparks=light.sparks?.value,lamps=[]
    let count=0
    if(night>.001)for(let i=0;i<Math.min(settings.fireflies,most);i++){
      const one=flies[i],out=smooth(night,one.order*.82,one.order*.82+.18)
      if(out<=0)continue
      const down=fly(one,time,here),power=out*shine(one,time,down)
      at.setXYZW(count,here.x,here.y,here.z,one.size)
      glow.setXYZW(count++,power,one.number,1-smooth(down,.9,1),out)
      lamps.push([power,here.x,here.y,here.z])
    }
    object.visible=count>0
    geometry.instanceCount=count
    if(count)for(const attribute of [at,glow]){attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*attribute.itemSize);attribute.needsUpdate=true}
    // The brightest light their surroundings. All give up what the first one left out has,
    // so that none is switched on or off suddenly.
    if(sparks){
      lamps.sort((a,b)=>b[0]-a[0])
      const rest=lamps[sparks.length]?.[0]??0
      sparks.forEach((spark,i)=>lamps[i]?spark.set(lamps[i][1],lamps[i][2],lamps[i][3],(lamps[i][0]-rest)*.5):spark.set(0,-9,0,0))
    }
    world.renderer.getDrawingBufferSize(size)
    const {elements}=world.camera.projectionMatrix
    pixel.value.set(2/elements[0]/size.x,2/elements[5]/size.y)
  }
  return {object,draw,flies,update(t){time=t},refine(){if(!flies.length)settle()}}
}
