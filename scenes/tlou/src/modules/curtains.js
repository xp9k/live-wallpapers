import * as T from '../../../../build/libs/three/three.module.min.js'
import {view,rod,sill,apron,casing,opening} from './layout.js'
import {surface,solid,daylight,lightField} from './surface.js'
import {sheet} from './cloth.js'
import shape from '../shaders/lace.vert'
import thread from '../shaders/lace.frag'
import weaveMap from '../assets/textures/lace-weave.webp'
import borderMap from '../assets/textures/lace-border.webp'
import netMap from '../assets/textures/lace-net.webp'
import ageMap from '../assets/textures/lace-age.webp'
import tearLeft from '../assets/textures/lace-tear-left.webp'
import tearRight from '../assets/textures/lace-tear-right.webp'

// Pleats of the cloth at rest, measured from the original picture at four heights (v: share of
// the length). A pair is a line of points: columns of the picture, depth in millimetres. A
// tube has a left and a right edge, the depth of its crest and, if it is not closed, the angles
// between which the cloth follows it. length: of the cloth, torn: its ragged lower part, worn:
// from where to where across the cloth the sun has thinned it and how much of the net is gone.
const hangings=[
  {tear:tearLeft,length:1.6,torn:.34,worn:[.76,.86,.6],v:[.245,.48,.68,.89],pleats:[
    [[1365,1366,1368,1370],88],[[1405,1400,1402,1400],100],[[1465,1462,1455,1450],122],
    [[1484,1504,1492,1491],[1538,1558,1546,1545],138,100],
    [[1522,1542,1530,1529],86],[[1575,1580,1573,1572],72],
    [[1600,1598,1597,1600],108],[[1645,1645,1645,1650],121],[[1684,1686,1690,1696],121],
    [[1693,1693,1700,1705],[1750,1736,1737,1739],147],
    [[1745,1732,1733,1735],92],[[1775,1772,1772,1775],73],[[1800,1800,1802,1803],77],
    [[1815,1816,1818,1817],[1897,1899,1910,1927],156,215,15],
    [[1905,1902,1913,1929],120],[[1922,1911,1920,1933],114],
    [[1938,1920,1928,1936],[1974,1966,1965,1968],135,160,20],
    [[1974,1965,1965,1968],112],[[1998,1994,1996,1997],106],[[2035,2030,2040,2040],108],[[2070,2060,2076,2073],113]]},
  {tear:tearRight,length:1.75,torn:.42,worn:[.2,.06,.12],v:[.11,.4,.64,.89],pleats:[
    [[3152,3158,3168,3196],82],[[3195,3200,3212,3225],76],[[3232,3236,3242,3250],84],
    [[3243,3250,3256,3266],[3350,3326,3316,3331],158],
    [[3341,3319,3312,3326],101],[[3354,3345,3346,3360],91],[[3330,3311,3307,3318],81],[[3364,3355,3350,3357],70],
    [[3378,3374,3380,3392],[3437,3434,3441,3472],146],
    [[3433,3428,3436,3468],100],[[3442,3438,3447,3473],90],[[3425,3421,3429,3456],80],[[3449,3453,3458,3477],70],
    [[3460,3464,3470,3482],[3530,3541,3556,3567],150,215,-20]]}
]
const spacing=.011,rows=30
// The sun never comes to the left curtain, only the light of the sunny right side of the window.
const fromReveal=new T.Vector3(1,0,-.18)
const ring={radius:.015,thickness:.0013},pole=.0105
// Segments of the cloth between four knots, across and down, for eco, high and ultra.
const patches=[[1,1],[2,1],[2,2]]

// The place on the wall where a column of the picture meets the depth z.
function unproject(column,z){
  const side=(column-view.width/2)/view.focal,ahead=Math.sin(view.yaw),level=Math.cos(view.yaw)
  return view.eye[0]+(view.eye[2]-z)*(ahead+side*level)/(level-side*ahead)
}
// The resting cloth row by row, one thread spacing apart.
function drape({pleats,length,v}){
  const keys=v.map((_,k)=>pleats.flatMap(([near,far,crest,from=215,to=-35],p)=>{
    if(!crest)return [[unproject(near[k],far/1000),far/1000,p]]
    // Across the line of sight a tube is as wide as its edges are apart.
    const middle=(near[k]+far[k])/2,z=crest/1000,away=Math.hypot(unproject(middle,z)-view.eye[0],view.eye[2]-z)
    const radius=(far[k]-near[k])/2*away/view.focal,x=unproject(middle,z-radius)
    return [0,1,2,3,4,5,6].map(n=>{
      const turn=(from+(to-from)*n/6)*Math.PI/180
      return [x+radius*Math.cos(turn),z-radius+radius*Math.sin(turn),p]
    })
  }))
  let columns=0
  return Array.from({length:rows},(_,j)=>{
    const at=Math.min(v[3],Math.max(v[0],j/(rows-1)))
    // One smooth curve through the four heights for every point.
    const share=v.map((a,k)=>v.reduce((p,b,m)=>m===k?p:p*(at-b)/(a-b),1))
    const curve=new T.CatmullRomCurve3(keys[0].map(([,,p],n)=>{
      const [x,z]=[0,1].map(e=>keys.reduce((sum,key,k)=>sum+share[k]*key[n][e],0))
      // No fold is quite straight.
      const loose=Math.min(1,j/5)
      return new T.Vector3(x+loose*(.0045*Math.sin(j*.5+p*.8)+.002*Math.sin(j*1.15+p*1.3)),z+loose*.005*Math.sin(j*.62+p*.7),0)
    }))
    curve.arcLengthDivisions=600
    columns=columns||Math.round(curve.getLength()/spacing)+1
    const points=curve.getSpacedPoints(columns-1)
    // Between the rings, which hold it under the rod, the cloth hangs a little lower. The smooth
    // surface begins a sixth of a row below its first knots.
    return {width:curve.getLength()/(columns-1),x:points.map(p=>p.x),z:points.map(p=>p.y),
      y:points.map(p=>rod.y+pole-ring.radius*2-.15*Math.abs(p.y-rod.z)-(j-1/6)*length/(rows-1))}
  })
}
// Reads the torn part of the cloth back from its picture: 0 gone, 1 whole.
function wholeness(image,length,torn){
  const canvas=document.createElement('canvas'),w=canvas.width=220,h=canvas.height=100
  const pen=canvas.getContext('2d',{willReadFrequently:true})
  pen.drawImage(image,0,0,w,h)
  const {data}=pen.getImageData(0,0,w,h)
  return (u,v)=>{
    const y=Math.floor((v*length-length+torn)/torn*h),x=Math.floor(u*w)
    return y<0?1:Math.min(1,data[(Math.min(h-1,y)*w+Math.max(0,Math.min(w-1,x)))*4]/110)
  }
}
const floor=y=>y>.012?casing.depth+.012:y>sill.bottom?sill.front+.006:y>apron.bottom?apron.front+.007:.008

// Lace from a picture with the cover of its threads on the left and their height on the right:
// r cover, g height, b and a slope of the height across and down.
function knit(image){
  const canvas=document.createElement('canvas'),w=image.width/2,h=canvas.height=image.height
  canvas.width=image.width
  const pen=canvas.getContext('2d',{willReadFrequently:true})
  pen.drawImage(image,0,0)
  const {data}=pen.getImageData(0,0,2*w,h),out=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++){
    const row=2*w*y,above=2*w*((y+h-1)%h),below=2*w*((y+1)%h)
    for(let x=0;x<w;x++){
      const n=(y*w+x)*4,at=w+x
      out[n]=data[(row+x)*4]
      out[n+1]=data[(row+at)*4]
      out[n+2]=128+(data[(row+w+(x+1)%w)*4]-data[(row+w+(x+w-1)%w)*4])/2
      out[n+3]=128+(data[(below+at)*4]-data[(above+at)*4])/2
    }
  }
  const map=new T.DataTexture(out,w,h)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// One cell of the cloth. A single quad for the shadow follows the fine triangles in the index.
function patch(across,down){
  const plane=new T.PlaneGeometry(1,1,across,down),geometry=new T.InstancedBufferGeometry()
  const fine=plane.index.count,foot=down*(across+1)
  geometry.setIndex([...plane.index.array,0,foot,across,foot,foot+across,across])
  geometry.setDrawRange(0,fine)
  geometry.userData.fine=fine
  geometry.setAttribute('position',plane.attributes.position.applyMatrix4(new T.Matrix4().set(1,0,0,.5, 0,-1,0,.5, 0,0,1,0, 0,0,0,1)))
  geometry.setAttribute('normal',plane.attributes.normal)
  geometry.setAttribute('uv',plane.attributes.uv)
  return geometry
}

// One curtain: the simulated net, its picture for the video card and its cells, far ones first.
function curtain({tear,length,torn,worn},upright,image,maps,world,parent){
  const whole=wholeness(image.image,length,torn),columns=upright[0].x.length,left=upright[0].x[0]<2.5
  const cotton=sheet({rows:upright,drop:length/(rows-1),whole,floor,window:[opening.left,opening.right,casing.depth,opening.back],
    lamp:left?{get value(){const {value}=daylight.toLamp;return value.x<0?fromReveal:value}}:daylight.toLamp,
    patch:daylight.bounceAt,eye:world.camera.position})
  const width=(columns-1)*spacing
  const state=new Float32Array(columns*rows*8)
  const knots=new T.DataTexture(state,columns,rows*2,T.RGBAFormat,T.FloatType)
  const uniforms={...maps,tear:{value:image},knots:{value:knots},torn:{value:torn},worn:{value:new T.Vector3(...worn)},
    size:{value:new T.Vector4(columns,rows,width,length)}}
  const hooks={uniforms,vertexHead:['#ifdef STANDARD',lightField,'#endif',shape].join('\n'),fragmentHead:thread,
    normal:'sew(position.xy);objectNormal=normalize(cross(down,across));',
    position:`
      #ifdef STANDARD
        shine(objectNormal);
      #else
        sew(position.xy);
      #endif
      transformed=spot;`,
    cut:`
      #ifdef DEPTH_PACKING
        float open=lace(cloth).x;
        ivec2 grid=ivec2(gl_FragCoord.xy)&1;
        if(open<(float((grid.x^grid.y)*2+grid.y)+.5)*.25)discard;
      #endif`,
    color:`
      vec4 yarn=lace(cloth);
      if(yarn.x<.05)discard;
      // Seen from the side the threads close up.
      float level=max(.16,abs(dot(normalize(vNormal),normalize(vViewPosition))));
      diffuseColor.rgb=texture2D(age,vec2(cloth.x/size.z,1.-cloth.y/size.w)).rgb*(.6+.6*yarn.y);
      diffuseColor.a=1.-pow(1.-min(yarn.x,.985),1./level);`,
    relief:`
      // What the folds shade is known from the simulation: the shadow map is asked where the ray
      // has left all of them, in the window. On its way there it must pass above the sill.
      vec3 ray=toLamp/-toLamp.z,clear=site+ray*(site.z+.01);
      float lit=sun*smoothstep(-.012,.004,site.y+ray.y*max(0.,site.z-${sill.front}));
      vec2 bent=yarn.zw+crumple(cloth);
      normal=normalize(normal-mat3(viewMatrix)*(normalize(across)*bent.x+normalize(down)*bent.y));`,
    // The light was measured at the threads, on both sides of the cloth.
    room:n=>`foldLight(${n})`,straight:'straight*(.3+.7*level)*behind(site)',
    lamp:'lit<.004?0.:lit*lampLight(map,(directionalShadowMatrix[0]*vec4(clear,1.)).xyz+vec3(0.,0.,bias))',
    // Old cotton lets a quarter of the light through, thick threads less.
    thin:'vec3(.3,.285,.25)*(1.2-.5*yarn.y)'}
  // Drawn from the back to the front. Its depth is kept for the air, the dust and the fireflies.
  const cloth=surface({side:T.DoubleSide,transparent:true,forceSinglePass:true,roughness:.92},hooks)
  const mesh=solid(undefined,cloth,parent)
  mesh.renderOrder=2
  mesh.frustumCulled=false
  mesh.onBeforeShadow=(renderer,m,viewer,lamp,g)=>g.setDrawRange(g.userData.fine,6)
  mesh.onAfterShadow=(renderer,m,viewer,lamp,g)=>g.setDrawRange(0,g.userData.fine)

  // Cells where nothing of the cloth is left are never drawn.
  const cells=[]
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
    let left=0
    for(let b=0;b<=4;b++)for(let a=0;a<=2;a++)left+=whole((i+a/2)/(columns-1),(j+b/4)/(rows-1))
    if(left>.05)cells.push(j*(columns-1)+i)
  }
  const order=new T.InstancedBufferAttribute(new Float32Array(cells),1).setUsage(T.DynamicDrawUsage)
  // Seen from above, a row of cells is a line full of folds. Where two cells lie on one line of
  // sight the farther one has to be drawn first, however little they differ, or the edge of the
  // cloth would blink. The same holds between rows, which meet at slightly different heights.
  // side: place across the view, near: 1/distance, straight along a cell.
  const last=columns-1,total=last*(rows-1),listed=new Uint8Array(total),done=new Uint8Array(total)
  const side=new Float64Array(columns*(rows-1)),near=new Float64Array(columns*(rows-1)),from=new Float64Array(total),to=new Float64Array(total)
  const seats=Array.from({length:rows-1},(_,j)=>Int32Array.from({length:last},(_,i)=>j*last+i)),both=new Int32Array(2*last)
  const first=new Int32Array(total),room=total*24,next=new Int32Array(room),farther=new Int32Array(room)
  for(const cell of cells)listed[cell]=1
  let links=0,drawn=0
  function measure(j,eye){
    const o=j*columns*4,down=columns*4,middle=(columns>>1)*4
    // One direction for the whole cloth: neighbouring rows are compared.
    let fx=state[middle]-eye.x,fz=state[middle+2]-eye.z
    const long=Math.hypot(fx,fz)
    fx/=long;fz/=long
    for(let i=0,p=j*columns;i<columns;i++,p++){
      // The smooth surface of lace.vert at the middle of the row.
      const k=o+i*4,a=i?k-4:k,b=i<last?k+4:k
      const x=(state[a]+state[a+down]+4*(state[k]+state[k+down])+state[b]+state[b+down])/12-eye.x
      const z=(state[a+2]+state[a+down+2]+4*(state[k+2]+state[k+down+2])+state[b+2]+state[b+down+2])/12-eye.z
      near[p]=1/(x*fx+z*fz)
      side[p]=(z*fx-x*fz)*near[p]
    }
    for(let i=0,p=j*columns,c=j*last;i<last;i++,p++,c++){
      from[c]=Math.min(side[p],side[p+1]);to[c]=Math.max(side[p],side[p+1])
    }
    // From left to right; the order of the last picture is nearly right.
    const seat=seats[j]
    for(let n=1;n<last;n++){
      const c=seat[n],start=from[c]
      let m=n-1
      for(;m>=0&&from[seat[m]]>start;m--)seat[m+1]=seat[m]
      seat[m+1]=c
    }
  }
  function nearness(cell,s){
    const p=cell+Math.floor(cell/last)
    return near[p]+(near[p+1]-near[p])*(s-side[p])/(side[p+1]-side[p])
  }
  // All pairs of a row and between it and the row below.
  function compare(j){
    const own=seats[j],below=j<rows-2?seats[j+1]:null
    let count=0
    if(below)for(let a=0,b=0;count<2*last;)both[count++]=b>=last||a<last&&from[own[a]]<=from[below[b]]?own[a++]:below[b++]
    else for(;count<last;count++)both[count]=own[count]
    const edge=(j+1)*last
    for(let n=0;n<count;n++){
      const a=both[n],end=to[a],low=a>=edge
      for(let m=n+1;m<count;m++){
        const b=both[m],start=from[b]
        if(start>=end)break
        if(low&&b>=edge)continue
        const stop=Math.min(end,to[b])
        if(stop-start<1e-6)continue
        const beside=Math.abs(a-b)
        if(low!==b>=edge&&beside>=last-1&&beside<=last+1)continue
        const s=(start+stop)/2,front=nearness(a,s)>nearness(b,s)?a:b
        if(links===room)return
        next[links]=first[front];farther[links]=a+b-front
        first[front]=links++
      }
    }
  }
  function put(cell){
    done[cell]=1
    for(let n=first[cell];n>=0;n=next[n])if(!done[farther[n]])put(farther[n])
    if(listed[cell])order.array[drawn++]=cell
  }
  function sort(eye){
    first.fill(-1);done.fill(0)
    links=drawn=0
    for(let j=0;j<rows-1;j++)measure(j,eye)
    for(let j=0;j<rows-1;j++)compare(j)
    // Farther folds peek out above the nearer ones below the eye and under them above it.
    for(let top=0,bottom=rows-2;top<=bottom;){
      const j=state[top*columns*4+1]>eye.y?top++:bottom--
      for(let c=j*last;c<(j+1)*last;c++)if(!done[c])put(c)
    }
    order.needsUpdate=true
  }
  function refine(level){
    mesh.geometry.dispose()
    mesh.geometry=patch(...patches[level.mesh]).setAttribute('cell',order)
    mesh.geometry.instanceCount=cells.length
  }
  return {refine,
    update(dt){cotton.step(dt,world.wind)},
    draw(eye){cotton.pose(state);knots.needsUpdate=true;sort(eye)}}
}

// A turned pole on two brackets with a ring wherever the cloth passes under it.
function rail(drapes,parent){
  const from=1.43,to=3.64,middle=(from+to)/2,half=(to-from)/2
  const knob=[[0,.058],[.009,.056],[.017,.047],[.02,.036],[.017,.025],[.009,.018],[.0085,.013],[.014,.011],[.014,.004],[pole,0]]
  const profile=[...knob.map(([r,x])=>new T.Vector2(r,half+x)),...knob.reverse().map(([r,x])=>new T.Vector2(r,-half-x))]
  const wood=surface({color:0x4b3626,roughness:.55},{
    color:`
      float vein=sin(site.y*900.+site.z*700.+3.*sin(site.x*9.)+2.*sin(site.x*31.+site.z*200.));
      diffuseColor.rgb*=.85+.15*vein+.12*sin(site.x*140.+vein);`})
  const pin=solid(new T.LatheGeometry(profile.reverse(),18),wood,parent)
  pin.rotation.z=-Math.PI/2
  pin.position.set(middle,rod.y,rod.z)
  const iron=surface({color:0x2b2723,roughness:.6})
  for(const x of [from+.05,to-.05]){
    const cup=pole+.003
    solid(new T.CylinderGeometry(.022,.022,.006,20).rotateX(Math.PI/2).translate(x,rod.y,.003),iron,parent)
    solid(new T.CylinderGeometry(.0055,.007,rod.z-cup,10).rotateX(Math.PI/2).translate(x,rod.y,(rod.z-cup)/2),iron,parent)
    solid(new T.TorusGeometry(cup,.003,8,20).rotateY(Math.PI/2).translate(x,rod.y,rod.z),iron,parent)
  }
  const held=[]
  for(const [{x,z}] of drapes)for(let i=1;i<x.length;i++)if((z[i-1]-rod.z)*(z[i]-rod.z)<0)held.push(x[i])
  const brass=surface({color:0x6b5a38,roughness:.45})
  const rings=new T.InstancedMesh(new T.TorusGeometry(ring.radius,ring.thickness,6,24),brass,held.length)
  const place=new T.Matrix4()
  // Every ring has turned a little on the pole.
  held.forEach((x,i)=>rings.setMatrixAt(i,place.makeRotationY(Math.PI/2+.35*Math.sin(i*2.4)).setPosition(x,rod.y+pole+ring.thickness-ring.radius,rod.z)))
  rings.castShadow=rings.receiveShadow=true
  parent.add(rings)
}

export async function curtains(world){
  const object=new T.Group()
  const load=(url,repeat,color=false)=>world.texture(url,{color,repeat})
  const [weave,border,net,age]=await Promise.all([load(weaveMap,true),load(borderMap,true),load(netMap,true),load(ageMap,false,true)])
  const maps={weave:{value:knit(weave.image)},border:{value:knit(border.image)},net:{value:net},age:{value:age}}
  maps.weave.value.anisotropy=maps.border.value.anisotropy=net.anisotropy
  const drapes=hangings.map(drape)
  const pair=await Promise.all(hangings.map(async (hanging,i)=>curtain(hanging,drapes[i],await load(hanging.tear,false),maps,world,object)))
  rail(drapes,object)
  return {object,
    update(t,dt){for(const one of pair)one.update(dt)},
    refine(level){for(const one of pair)one.refine(level)},
    draw(){for(const one of pair)one.draw(world.camera.position)}}
}
