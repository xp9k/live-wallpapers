import * as T from '../../../../build/libs/three/three.module.min.js'
import {view} from './layout.js'
import {breeze,draught} from './wind.js'
import {surface,caster} from './surface.js'
import {models} from '../assets/models/fern.js'
import frond from '../shaders/plants-frond.glsl'
import leaf from '../shaders/plants-leaf.glsl'

// Pseudo random numbers of this module alone: other parts must not move the plants.
export function dice(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const eye=new T.Vector3(...view.eye)
// The point at depth z on the ray of a pixel of the reference picture.
export const sight=(u,v,z,out=new T.Vector3())=>out.set((u-view.width/2)/view.focal*z,(view.horizon-v)/view.focal*z,-z).add(eye)
export const depth=p=>-p.z
const project=(x,y,z)=>[view.width/2+view.focal*(x-eye.x)/-z,view.horizon-view.focal*(y-eye.y)/-z]

// Looks through pixels [[u,v,z?],...] of the reference picture and finds the rock behind them.
// Returns {at,normal,z} for each. Only triangles near the asked pixels are kept, in one pass over
// the meshes of the named parts, so a million of them take a moment. Without rock the floor, or the given depth z, is taken.
export function snap(scene,pixels,names=['cave','formations']){
  const cell=20,wide=Math.ceil(view.width/cell)+20,high=Math.ceil(view.height/cell)+20
  const key=(u,v)=>(Math.floor(v/cell)+10)*wide+Math.floor(u/cell)+10
  const inside=(u,v)=>u>-10*cell&&v>-10*cell&&u<(wide-10)*cell&&v<(high-10)*cell
  const bins=new Array(wide*high)
  for(const [u,v] of pixels)if(inside(u,v))bins[key(u,v)]??=[]
  const point=new T.Vector3()
  for(const part of scene.children)if(names.includes(part.name))part.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.visible||!mesh.geometry.attributes.position||mesh.isInstancedMesh)return
    mesh.updateWorldMatrix(true,false)
    const {position}=mesh.geometry.attributes,index=mesh.geometry.index
    const n=position.count,at=new Float32Array(n*3),flat=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
      at[i*3]=point.x;at[i*3+1]=point.y;at[i*3+2]=point.z
      if(point.z<-.4){const [u,v]=project(point.x,point.y,point.z);flat[i*2]=u;flat[i*2+1]=v}else flat[i*2]=NaN
    }
    const count=index?index.count:n
    for(let i=0;i<count;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2
      const ua=flat[a*2],ub=flat[b*2],uc=flat[c*2]
      if(!(ua+ub+uc===ua+ub+uc))continue
      const va=flat[a*2+1],vb=flat[b*2+1],vc=flat[c*2+1]
      const u0=Math.max(0,Math.floor(Math.min(ua,ub,uc)/cell)+10),u1=Math.min(wide-1,Math.floor(Math.max(ua,ub,uc)/cell)+10)
      const v0=Math.max(0,Math.floor(Math.min(va,vb,vc)/cell)+10),v1=Math.min(high-1,Math.floor(Math.max(va,vb,vc)/cell)+10)
      for(let y=v0;y<=v1;y++)for(let x=u0;x<=u1;x++){
        const bin=bins[y*wide+x]
        if(bin)bin.push([ua,va,ub,vb,uc,vc,at,a,b,c])
      }
    }
  })
  const e=new T.Vector3(),f=new T.Vector3()
  return pixels.map(([u,v,z])=>{
    let best=null,near=Infinity
    for(const t of (inside(u,v)&&bins[key(u,v)])||[]){
      const [ua,va,ub,vb,uc,vc,at,a,b,c]=t
      const d=(ub-ua)*(vc-va)-(uc-ua)*(vb-va)
      if(Math.abs(d)<1e-9)continue
      const p=((ub-u)*(vc-v)-(uc-u)*(vb-v))/d,q=((uc-u)*(va-v)-(ua-u)*(vc-v))/d,r=1-p-q
      if(p<-1e-4||q<-1e-4||r<-1e-4)continue
      // One over the depth is linear in the picture.
      const far=1/(p/-at[a*3+2]+q/-at[b*3+2]+r/-at[c*3+2])
      if(far<near){near=far;best=t}
    }
    if(best){
      const [,,,,,,at,a,b,c]=best
      e.set(at[b*3]-at[a*3],at[b*3+1]-at[a*3+1],at[b*3+2]-at[a*3+2])
      f.set(at[c*3]-at[a*3],at[c*3+1]-at[a*3+1],at[c*3+2]-at[a*3+2])
      const normal=e.clone().cross(f).normalize(),spot=sight(u,v,near)
      if(normal.dot(f.copy(spot).sub(eye))>0)normal.negate()
      return {at:spot,normal,z:near,rock:true}
    }
    const floor=v>view.horizon+60?view.focal*view.eye[1]/(v-view.horizon):Infinity
    const far=Math.min(floor,z??9),spot=sight(u,v,far)
    return {at:spot,normal:far===floor?new T.Vector3(0,1,0):new T.Vector3(-Math.sign(spot.x)*.7,.2,.7).normalize(),z:far,rock:false}
  })
}

// Greens of living leaves, linear light.
const green={fresh:[.172,.350,.068],leaf:[.126,.270,.056],deep:[.055,.115,.036],dull:[.076,.092,.042],lime:[.175,.24,.060],moss:[.082,.104,.020],sunny:[.172,.310,.054],dead:[.088,.053,.028],root:[.046,.029,.018]}
// Single fronds as the picture shows them: model, pixel of the root, pixel of the tip, how much
// nearer to the viewer the tip is (m), arch, width, dryness, colour, depth without the cave mesh.
const singles=[
  // beside the nightstand
  ['shield',166,1394,236,1324,.05,.22,1.1,.05,'fresh'],
  ['lady',172,1400,262,1434,.05,.2,.78,.12,'leaf'],
  ['shield',162,1392,136,1377,.04,.4,1.1,.2,'leaf'],
  ['lady',98,1396,132,1386,.05,.3,1.2,.55,'dull'],
  ['fiddle',171,1397,184,1366,.02,.12,.9,0,'dull'],
  // behind the foot of the bed
  ['buckler',1330,1064,1318,1030,.04,.2,1.1,.05,'fresh'],
  ['lady',1332,1064,1372,1059,.12,.42,1.2,.1,'leaf'],
  ['lady',1331,1064,1354,1040,.05,.3,1.2,.1,'fresh'],
  // behind the left chair, over the boulders
  ['lady',1672,1086,1596,1010,.12,.22,1.05,.06,'fresh'],
  ['lady',1684,1074,1615,1122,.24,.3,1.15,.08,'leaf'],
  ['lady',1690,1080,1681,1006,.06,.16,1.15,.1,'leaf'],
  ['buckler',1640,1122,1577,1112,.10,.45,1.1,.12,'leaf'],
  ['lady',1700,1084,1764,1058,.10,.30,1.2,.12,'leaf'],
  ['lady',1704,1088,1790,1104,.22,.32,1.25,.2,'fresh'],
  ['buckler',1706,1092,1699,1120,.30,.4,1.1,.1,'leaf'],
  ['lady',1690,1078,1640,1050,.16,.3,1.2,.1,'fresh'],
  ['lady',1822,1118,1846,1088,.05,.25,1.2,.35,'dull'],
  ['lady',1870,1122,1893,1136,.15,.35,1.2,.3,'dull'],
  ['fiddle',1688,1082,1666,1040,.02,.1,.8,0,'leaf'],
  // along the right wall
  ['buckler',2534,1130,2455,1149,.22,.34,.95,.05,'fresh'],
  ['lady',2538,1132,2549,1098,.05,.2,1.2,.05,'leaf'],
  ['buckler',2470,1092,2422,1082,.10,.38,1.05,.1,'leaf'],
  ['lady',2470,1093,2480,1076,.08,.3,1.2,.15,'leaf'],
  ['lady',2456,1112,2402,1136,.22,.36,1.2,.12,'leaf'],
  ['lady',2598,1182,2540,1150,.12,.30,1.15,.08,'leaf'],
  ['buckler',2600,1184,2637,1139,.10,.26,1.0,.06,'fresh'],
  ['lady',2604,1186,2664,1104,.05,.22,1.0,.4,'dull'],
  ['lady',2598,1186,2570,1204,.26,.4,1.2,.15,'leaf'],
  ['shield',2656,1214,2632,1188,.08,.3,1.1,.1,'leaf'],
  ['lady',2722,1232,2684,1206,.12,.3,1.2,.05,'lime'],
  ['fiddle',2602,1184,2596,1144,.03,.1,.8,0,'dull'],
  // the ledge high on the left wall
  ['lady',294,324,322,392,.10,.22,.85,.12,'leaf',4.6],
  ['lady',312,338,362,410,.12,.28,.85,.08,'fresh',4.7],
  ['lady',306,332,344,372,.14,.34,.8,.1,'fresh',4.6],
  ['lady',290,328,282,372,.08,.24,.8,.3,'leaf',4.6],
  ['roots',300,392,306,462,.04,.05,1,0,'root',4.5],
  ['roots',318,412,324,494,.04,.05,1,0,'root',4.5],
  ['roots',290,372,294,424,.04,.05,1,0,'root',4.5],
  ['roots',334,420,336,466,.04,.05,1,0,'root',4.5],
  // maidenhair in the cleft beside the shelf
  ['maidenhair',533,576,559,618,.05,.22,1.3,0,'lime',5.6],
  ['maidenhair',530,572,545,600,.08,.4,1.3,0,'lime',5.6],
  ['maidenhair',478,398,486,440,.06,.2,1.3,.1,'leaf',5.3]
]
// Tufts that grow round a crown: model, pixel of the crown, number, length (m), hanging 0..1,
// colour, dryness, depth without the cave mesh.
const tufts=[
  ['maidenhair',300,330,5,.14,.8,'leaf',.2,4.6],
  ['maidenhair',480,400,6,.15,.5,'leaf',.1,5.3],
  ['maidenhair',516,602,11,.17,.85,'deep',.05,5.5],
  ['lady',676,748,6,.20,.4,'leaf',.1,7],
  ['maidenhair',664,770,7,.14,.6,'leaf',.1,7],
  ['buckler',1452,936,8,.27,.25,'sunny',.08,10],
  ['buckler',1500,946,8,.27,.3,'sunny',.1,10],
  ['maidenhair',1476,962,6,.18,.5,'fresh',.1,10],
  ['buckler',1492,986,5,.17,.35,'sunny',.05,10],
  ['buckler',1372,980,6,.21,.35,'sunny',.05,10],
  ['lady',1530,1060,5,.24,.2,'deep',.2,9],
  ['maidenhair',1446,516,8,.22,.6,'sunny',.05,10.5],
  ['maidenhair',1452,540,8,.22,.9,'fresh',.05,10.5],
  ['maidenhair',1486,566,12,.26,.9,'sunny',.1,10.5],
  ['maidenhair',1462,570,8,.22,.8,'fresh',.1,10.5],
  ['maidenhair',1664,596,9,.24,.6,'fresh',.1,10.5],
  ['maidenhair',1640,606,5,.18,.6,'sunny',.05,10.5],
  ['lady',1868,1120,6,.20,.1,'dull',.4,7.4],
  ['lady',2700,1250,5,.16,.1,'deep',.3,5.2]
]
// Low growth: model, middle and half size in pixels, number, length (m), colour, dryness.
const herbs=[
  ['weed',224,1489,14,9,2,.037,'lime',0],
  ['weed',293,1484,16,12,3,.040,'leaf',0],
  ['weed',327,1462,10,9,3,.036,'leaf',.1],
  ['weed',110,1490,40,18,4,.032,'leaf',.1],
  ['weed',70,1420,20,14,2,.036,'deep',.2],
  ['weed',1381,1200,7,6,2,.036,'lime',.1],
  ['weed',2444,1330,9,6,2,.032,'leaf',0],
  ['weed',2476,1330,12,8,2,.025,'deep',.1],
  ['weed',1712,1494,8,5,2,.022,'leaf',0],
  ['weed',2600,1410,30,14,4,.025,'deep',.1],
  ['weed',1370,1190,40,14,5,.022,'leaf',.1],
  ['weed',1600,1132,40,10,5,.025,'leaf',.1],
  ['grass',2640,1394,16,10,26,.10,'leaf',.1],
  ['grass',2560,1402,60,18,34,.055,'dull',.4],
  ['grass',2660,1450,55,40,70,.075,'dull',.5],
  ['grass',2690,1330,30,50,40,.08,'dull',.6],
  ['grass',150,1500,60,24,60,.06,'dull',.5],
  ['grass',60,1450,50,50,50,.075,'dull',.6],
  ['grass',265,1470,60,16,40,.035,'leaf',.2],
  ['grass',2050,1425,22,30,18,.05,'leaf',.2],
  ['grass',1375,1196,14,12,16,.05,'leaf',.1],
  ['grass',1390,1165,60,10,24,.03,'leaf',.2],
  ['grass',1630,1130,60,10,36,.04,'leaf',.2],
  ['grass',1870,1110,40,14,24,.06,'dull',.4],
  ['grass',1484,574,20,12,26,.12,'dull',.3],
  ['grass',2490,1140,60,14,24,.07,'dull',.5],
  ['fallen',2448,1512,3,2,1,.075,'dead',.2],
  ['fallen',2560,1330,60,40,5,.045,'dead',.9],
  ['fallen',2050,1480,300,30,9,.04,'dead',1],
  ['fallen',250,1500,120,20,6,.04,'dead',1],
  ['fallen',1500,1120,140,20,8,.045,'dead',1],
  ['fallen',1300,1330,120,60,5,.04,'dead',1]
]
// Moss: middle, half size in pixels, tilt, number of stars, size (m), depth without the mesh.
const mosses=[
  [168,690,34,120,-.12,900,.013,4.4],[178,860,34,80,-.2,700,.013,4.4],[262,788,40,10,.05,260,.012,4.6],
  [556,720,20,90,.0,560,.014,5.6],[566,640,26,40,0,260,.014,5.6],[640,800,20,34,0,240,.014,6.6],
  [262,365,20,50,0,260,.013,4.6],
  [280,1462,62,15,-.1,900,.011],[120,1506,90,20,0,620,.011],
  [1610,1130,70,16,-.05,560,.013],[1385,1175,50,12,0,300,.012],
  [1490,930,40,30,0,300,.016,10],[1470,560,34,26,.2,340,.018,10.5],[1450,500,12,36,0,160,.018,10.5],[1660,600,34,26,0,260,.018,10.5],
  [1630,800,60,34,0,320,.016,10.5],
  [2600,1150,70,60,0,420,.012],[2660,1440,60,40,0,460,.010],[2060,1450,26,16,0,160,.009]
]

export async function plants(world){
  const random=dice(41),{scene}=world,up=new T.Vector3(0,1,0)
  const grown={}                               // model+detail: list of plants
  const push=(name,detail,plant)=>(grown[name+detail]??={name,detail,list:[]}).list.push(plant)
  const vary=(name,by=.18)=>{const k=1+by*2*(random()-.5),h=.12*(random()-.5);const [r,g,b]=green[name];return [r*k*(1+h),g*k,b*k*(1-h)]}
  const level=z=>z<6?2:z<9?1:0
  const add=(name,root,tip,arch,lift,width,dry,colour,droop=.5,spare=0)=>{
    const z=depth(root),size=root.distanceTo(tip)
    const middle=root.clone().lerp(tip,.42).addScaledVector(lift,arch*size)
    // The blade turns its face up and partly to the light of the hollow, where the viewer is.
    const face=up.clone().multiplyScalar(spare?.6:.42).addScaledVector(eye.clone().sub(root).normalize(),1).addScaledVector(lift,.15)
    face.x+=.35*(random()-.5);face.normalize()
    push(name,Math.max(0,level(z)-spare),{root,middle,tip,face,trait:[random(),width,dry,droop],tint:vary(colour)})
  }

  // The rock is there when all parts are made and refined, so the plants look for it only then.
  function grow(){
    // All pixels are looked up at once.
    const wanted=[],ask=(u,v,z)=>wanted.push([u,v,z])-1
    const a=singles.map(s=>ask(s[1],s[2],s[10])),b=tufts.map(s=>ask(s[1],s[2],s[8]))
    const spread=(list,number,place)=>list.map(row=>Array.from({length:row[number]},()=>{
      const angle=random()*Math.PI*2,r=Math.pow(random(),.75)
      return place(row,Math.cos(angle)*r,Math.sin(angle)*r)
    }))
    const c=spread(herbs,5,([,u,v,w,h],x,y)=>ask(u+x*w,v+y*h))
    // Moss grows in cushions: stars crowd round many centres, highest in the middle of each.
    const d=mosses.map(([u,v,w,h,tilt,number,,z])=>{
      const stars=[],each=34
      for(let c=0;c<number*2/each;c++){
        const angle=random()*Math.PI*2,r=Math.pow(random(),.6),x=Math.cos(angle)*r,y=Math.sin(angle)*r
        const mu=u+x*w-y*h*tilt,mv=v+y*h,wide=(z>9?4.5:7.5)*(.55+.9*random())
        for(let k=0;k<each;k++){
          const a=random()*Math.PI*2,q=Math.sqrt(random())*(1+.25*Math.sin(a*3+c))
          stars.push([ask(mu+Math.cos(a)*q*wide,mv+Math.sin(a)*q*wide*(v>1000?.5:1),z),Math.max(0,1-q*q),wide])
        }
      }
      return stars
    })
    const found=snap(scene,wanted)

    singles.forEach(([name,,,u,v,near,arch,width,dry,colour],i)=>{
      const {at,normal,z}=found[a[i]]
      const lift=up.clone().multiplyScalar(.8).addScaledVector(normal,.6).normalize()
      const root=at.clone().addScaledVector(normal,-.004)
      // A tip that hangs low lies nearer, on the floor and not in it.
      const end=(u,v)=>{const low=v>view.horizon?(view.eye[1]-.035)*view.focal/(v-view.horizon):Infinity;return sight(u,v,Math.min(z-near,Math.max(low,z-near-.22)))}
      add(name,root,end(u,v),arch,lift,width,dry,colour,name==='fiddle'||name==='roots'?0:.5)
      // A second and younger frond of the same crown, more bent, to one side of the first.
      if(name!=='lady'&&name!=='buckler'||v<view.horizon)return
      const turn=(random()<.5?-1:1)*(.35+.5*random()),k=.55+.35*random(),[u0,v0]=singles[i].slice(1),x=(u-u0)*k,y=(v-v0)*k
      add(name,root,end(u0+x*Math.cos(turn)-y*Math.sin(turn),v0+x*Math.sin(turn)+y*Math.cos(turn)),arch+.14,lift,width*.95,dry*.7,colour,.6)
    })
    tufts.forEach(([name,,,count,length,hang,colour,dry],i)=>{
      const {at,normal}=found[b[i]],wall=normal.y<.75
      const out=wall?normal.clone().setY(Math.max(.1,normal.y)).normalize():up.clone()
      const right=(wall?up.clone().cross(out):new T.Vector3(1,0,0)).normalize(),third=wall?up:new T.Vector3(0,0,1)
      for(let k=0;k<count;k++){
        const angle=(k+.7*random())/count*Math.PI*(wall?1.15:2)-(wall?.08:0),l=length*(.6+.55*random())
        const root=at.clone().addScaledVector(out,-.004).addScaledVector(right,(random()-.5)*.05).addScaledVector(third,(random()-.5)*.03)
        const tip=root.clone().addScaledVector(right,Math.cos(angle)*l*.8).addScaledVector(out,l*(wall?.45+.3*random():.35+.45*random()))
        if(wall)tip.y+=l*(.55*Math.sin(angle)-hang*(.7+.6*random()));else tip.addScaledVector(third,Math.sin(angle)*l*.8)
        add(name,root,tip,.12+.3*random(),wall?up.clone().add(out).normalize():up,name==='maidenhair'?1.5:1.15,dry*(.4+1.2*random()),colour,.5,1)
      }
    })
    herbs.forEach(([name,,,,,,length,colour,dry],i)=>{
      for(const j of c[i]){
        const {at,normal}=found[j],l=length*(.55+.8*random()),angle=random()*Math.PI*2
        const flat=name==='fallen',lean=flat?1:name==='weed'?.45:.35+.5*random()
        const stand=up.clone().multiplyScalar(.6).addScaledVector(normal,.6).normalize()
        const root=at.clone().addScaledVector(normal,flat?.004:-.002)
        const tip=root.clone().addScaledVector(stand,flat?.004:l*(1-lean*.5))
        tip.x+=Math.cos(angle)*l*lean;tip.z+=Math.sin(angle)*l*lean
        if(flat)tip.addScaledVector(normal,-normal.dot(tip.clone().sub(at))+.006)
        add(name,root,tip,flat?.06:.18*random(),stand,flat?1:.9+.4*random(),dry*(.5+random()),colour,flat?0:.3)
      }
    })
    mosses.forEach(([,,,,,,size],i)=>{
      const slope=new T.Vector3()
      for(const [j,high,wide] of d[i]){
        const {at,normal,z}=found[j],l=size*.66*(.6+.8*random()),angle=random()*Math.PI*2
        slope.set(Math.cos(angle),.3*Math.sin(angle),Math.sin(angle)).addScaledVector(normal,-slope.dot(normal)).normalize()
        const root=at.clone().addScaledVector(normal,high*wide*z/view.focal*.45-.15*l),tip=root.clone().addScaledVector(slope,l)
        const [r,g,q]=vary('moss',.35).map(x=>x*(.6+.65*high))
        push('moss',0,{root,middle:root.clone().lerp(tip,.5),tip,face:normal,trait:[random(),1,random()<.06?.9:0,0],tint:[r,g,q]})
      }
    })

  }

  const object=new T.Group(),pars=draught+frond
  const shape={uniforms:{breeze},pars,normal:'vec3 frondAt,frondTurned;frond(frondAt,frondTurned);objectNormal=frondTurned;',
    position:'transformed=frondAt;',fpars:'varying vec3 vTint;varying vec4 vLeaf;varying vec3 vVein;',colour:leaf}
  const material=surface({side:T.DoubleSide,roughness:.58,through:.65,shape})
  // Moss is matt and lets no light through.
  const matt=surface({side:T.DoubleSide,roughness:.95,shape})
  const shade=caster({uniforms:{breeze},pars,position:'vec3 frondAt,frondTurned;frond(frondAt,frondTurned);transformed=frondAt;'},{side:T.DoubleSide})
  const cache={}
  function model(name,detail){
    return cache[name+detail]??=models[name](detail)
  }
  // Every model with all its plants is one drawing.
  function refine({mesh:fine}){
    if(!Object.keys(grown).length)grow()
    for(const mesh of object.children)mesh.geometry.dispose()
    object.clear()
    for(const {name,detail,list} of Object.values(grown)){
      const {position,normal,uv,leafy,index}=model(name,Math.max(0,detail-(fine?0:1)))
      const geometry=new T.InstancedBufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(position,3))
      geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
      geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
      geometry.setAttribute('leafy',new T.BufferAttribute(leafy,3))
      geometry.setIndex(index)
      for(const [key,size] of [['root',3],['middle',3],['tip',3],['face',3],['trait',4],['tint',3]]){
        const data=new Float32Array(list.length*size)
        list.forEach((plant,i)=>{const value=plant[key];data.set(value.isVector3?value.toArray():value,i*size)})
        geometry.setAttribute(key,new T.InstancedBufferAttribute(data,size))
      }
      geometry.instanceCount=fine||name!=='moss'?list.length:Math.floor(list.length/2)
      const mesh=new T.Mesh(geometry,name==='moss'?matt:material)
      mesh.name=name+detail
      mesh.frustumCulled=false
      mesh.castShadow=name!=='moss'
      mesh.receiveShadow=true
      mesh.customDepthMaterial=shade
      // The baked light must not take the plants for solid bodies.
      mesh.userData.moving=true
      object.add(mesh)
    }
  }
  return {object,refine}
}
