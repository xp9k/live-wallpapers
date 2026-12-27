import * as T from '../../../../build/libs/three/three.module.min.js'
import {view,sash,sill} from './layout.js'
import {surface,solid,daylight} from './surface.js'
import {blade,stalk,form,kinds} from '../assets/models/leaf.js'
import {litter,twigs} from './litter.js'
import veinsMap from '../assets/textures/leaf-veins.webp'
import tonesMap from '../assets/textures/leaf-tone.webp'
import leafShape from '../shaders/leaf.vert'
import leafTissue from '../shaders/leaf.frag'
import stemShape from '../shaders/leaf.stem.vert'

const V=T.Vector3,Q=T.Quaternion,{lerp,clamp}=T.MathUtils
const eye=new V(...view.eye),lean=Math.tan(sash.angle)
// Places are measured in the original picture: a pixel and a depth.
function ray(u,v){
  const s=(u-view.width/2)/view.focal,c=Math.cos(view.yaw),k=Math.sin(view.yaw)
  return new V(c*s+k,(view.horizon-v)/view.focal,k*s-c)
}
const along=(r,t)=>r.multiplyScalar(t).add(eye)
// Distance in front of the sash (d>0: in the room), measured along z.
const inFront=(x,z)=>z-sash.hinge[2]+(x-sash.hinge[0])*lean
function pane(u,v,d){
  const r=ray(u,v)
  return along(r,(d-inFront(eye.x,eye.z))/(r.z+r.x*lean))
}
function room(u,v,z){
  const r=ray(u,v)
  return along(r,(z-eye.z)/r.z)
}
// The same distance from the viewer as another place, or nearer.
function beside(p,u,v,nearer){
  const c=Math.cos(view.yaw),k=Math.sin(view.yaw)
  return along(ray(u,v),(p.x-eye.x)*k-(p.z-eye.z)*c-nearer)
}
function pixel(p){
  const c=Math.cos(view.yaw),k=Math.sin(view.yaw),x=p.x-eye.x,z=p.z-eye.z,far=(x*k-z*c)/view.focal
  return [view.width/2+(x*c+z*k)/far,view.horizon-(p.y-eye.y)/far]
}
// On the sill, at a height above it.
function board(u,v,y=0){
  const r=ray(u,v)
  return along(r,(y-eye.y)/r.y)
}

// A strand: its stems [radius in mm, dryness, [u,v,depth,looseness]...], its leaves [blade, joint u,v,depth, tip u,v
// and how much nearer it is, turn about the midrib, own features], how much wind reaches it (stir: its leaves, where they stand
// freer than the stems) and on which side of the sash it stays.
const strands=[
  // Through the hole in the broken pane, over the bottom rail and down on the sill.
  {place:room,wind:.5,stir:.86,side:1,
    stems:[
      [2.6,.55,[2300,1719,-.369,0],[2351,1583,-.318,.1],[2400,1506,-.262,.15],[2445,1510,-.214,.2],[2492,1560,-.165,.3],[2506,1640,-.13,.2],[2530,1716,-.085,.1],[2590,1768,-.045,0],[2648,1786,-.02,0],[2700,1762,-.03,0],[2744,1776,-.02,0]],
      [1.8,.35,[2445,1510,-.214,.2],[2458,1457,-.204,.35],[2464,1406,-.199,.5]],
      [1.9,.3,[2445,1510,-.214,.2],[2436,1535,-.17,.4],[2412,1590,-.135,.5],[2378,1660,-.115,.6],[2352,1712,-.115,.7]],
      [1.5,.5,[2378,1660,-.115,.6],[2300,1612,-.145,.5],[2215,1622,-.132,.5],[2150,1606,-.12,.5],[2096,1588,-.115,.5]]
    ],
    leaves:[
      [1,2340,1613,-.105,2278,1730,.02,.3,{vari:.35,curl:.35}],
      [0,2428,1622,-.085,2479,1767,.01,.05,{vari:.3,curl:.45,fold:.18}],
      [0,2509,1690,-.07,2612,1714,.026,-.75,{vari:.8,curl:.6,roll:-.4}],
      [1,2537,1716,-.05,2492,1796,.016,.35,{vari:.4}],
      [3,2548,1722,-.06,2588,1802,.006,-.5,{vari:.1}],
      [1,2626,1797,.045,2515,1861,.022,.4,{vari:.4,curl:.35}],
      [1,2668,1762,.02,2793,1908,.012,.2,{vari:.3,curl:.4,droop:.3,fold:.24,roll:-.3,twist:0}],
      [3,2746,1782,.0,2886,1850,.029,-.5,{vari:.3,curl:.4}],
      [4,2668,1712,-.15,2758,1708,.019,-.95,{vari:.15,curl:.9,roll:-.5}],
      [3,2580,1745,-.09,2692,1762,.009,-1.05,{vari:.4}],
      [3,2424,1564,-.15,2502,1588,.025,-.5,{vari:.3}],
      [0,2396,1462,-.20,2386,1582,.015,.2,{vari:.62,curl:.4}],
      [1,2428,1476,-.185,2440,1561,.005,-.5,{vari:.08}],
      [0,2512,1550,-.155,2652,1579,.021,-.55,{vari:.5,curl:.5}],
      [1,2512,1489,-.19,2628,1532,.011,-.7,{vari:.2,yellow:.15}],
      [6,2500,1590,-.16,2664,1664,.027,.9,{dry:.62,roll:.9,curl:.4,wave:.11,twist:.5}],
      [6,2622,1812,.069,2640,1990,.017,.1,{dry:1,roll:.6,curl:.15,droop:.1,fold:.3,wave:.1}],
      [1,2370,1668,-.13,2350,1746,.007,.3,{vari:.05}],
      [1,2326,1500,-.21,2304,1578,.023,-.25,{dry:.36,vari:1,roll:-.6,curl:.9}],
      [6,2335,1575,-.17,2396,1626,.013,.2,{dry:.95}],
      [1,2084,1592,-.075,2118,1723,.029,-.25,{vari:.45}],
      [3,2170,1631,-.115,2240,1643,.019,.6,{vari:.4}],
      [1,2046,1594,-.06,1980,1684,.01,.2,{vari:.5}],
      [3,2120,1690,-.11,2140,1746,.026,.5,{vari:.05}],
      [1,2434,1458,-.20,2514,1486,.01,-.35,{vari:.85}],
      [1,2408,1502,-.205,2426,1566,0,.3,{vari:.8}],
      [4,2358,1560,-.19,2338,1634,.004,.3,{vari:.1}],
      [0,2322,1590,-.19,2296,1690,0,.4,{vari:.15}],
      [1,2466,1580,-.165,2520,1662,0,-.3,{vari:.05}],
      [1,2560,1640,-.135,2606,1716,0,-.2,{vari:.1}],
      [1,2612,1742,-.075,2690,1796,0,-.5,{vari:.1}]
    ]},
  // A shoot that creeps in through the gap on the right.
  {place:room,wind:.5,side:1,
    stems:[[1.4,.35,[2926,1540,-.44,0],[2921,1622,-.362,0],[2914,1654,-.31,.1],[2906,1674,-.265,.2],[2915,1680,-.25,.2]]],
    leaves:[
      [4,2903,1664,-.27,2946,1648,.0,-.4,{vari:.3,curl:.5}],
      [1,2908,1677,-.25,3015,1657,.02,-.9,{vari:.5,curl:-.35,droop:-.2,roll:.3}]
    ]},
  // Through the broken pane on the right, hanging in front of the sash.
  {place:pane,wind:.6,side:1,
    stems:[
      [2.4,.6,[2706,440,-.10,0],[2712,545,-.055,.15],[2714,640,-.005,.4],[2702,720,.022,.6],[2690,800,.03,.8],[2668,880,.035,1],[2668,930,.04,1]],
      [1.6,.35,[2714,640,-.005,.4],[2722,740,.026,.6],[2706,830,.035,.8],[2726,920,.04,.9],[2744,990,.045,1],[2761,1072,.05,1]]
    ],
    leaves:[
      [1,2722,636,.045,2832,642,.016,-.45,{vari:.42,curl:.6}],
      [3,2712,764,.05,2876,784,.006,-.5,{vari:.3,curl:.6,yellow:.12}],
      [0,2712,866,.05,2824,862,.022,-.1,{vari:.1,curl:.5}],
      [0,2672,958,.055,2680,1077,.012,.05,{vari:.5,curl:.6,fold:.3,roll:-.3}],
      [4,2728,944,.05,2790,1003,.028,.1,{vari:.65,yellow:.2}],
      [1,2676,884,.05,2636,946,.018,.4,{vari:1}],
      [4,2700,872,.05,2702,932,.008,.4,{dry:.36,yellow:.2,vari:.9}],
      [3,2737,680,.035,2726,749,.024,.3,{vari:.6,yellow:.3}],
      [3,2712,806,.035,2751,822,.014,-.4,{vari:.05}]
    ]},
  {place:pane,wind:.85,side:-1,
    stems:[
      [2.2,.6,[2690,360,-.10,0],[2682,520,-.08,.2],[2694,680,-.075,.4],[2684,840,-.07,.7],[2700,1000,-.07,.9],[2716,1100,-.075,1],[2712,1200,-.08,1]],
      [1.3,.6,[2700,1000,-.07,.9],[2652,1070,-.085,.95],[2606,1140,-.09,1]]
    ],
    leaves:[
      [1,2604,528,-.06,2656,644,.004,.2,{vari:.55,yellow:.2}],
      [0,2672,540,-.075,2700,616,.02,-.5,{vari:.15}],
      [1,2632,636,-.09,2588,712,.01,.3,{vari:.1}],
      [3,2738,672,-.05,2646,698,.027,.5,{vari:.08}],
      [0,2652,714,-.075,2612,862,.017,.1,{vari:.55}],
      [1,2656,744,-.055,2628,832,.007,-.4,{vari:.35}],
      [3,2694,700,-.055,2678,756,.023,.3,{vari:.55}],
      [1,2664,836,-.055,2602,882,.013,-.3,{vari:.3}],
      [4,2656,898,-.05,2588,944,.029,.3,{vari:.45}],
      [3,2622,940,-.06,2574,966,.019,.5,{vari:.2}],
      [0,2628,1068,-.07,2598,1192,.009,.2,{vari:.55}],
      [0,2738,1066,-.07,2690,1198,.025,-.2,{vari:.25}],
      [3,2612,1184,-.08,2692,1222,.015,-.6,{vari:.3}],
      [3,2574,1170,-.09,2614,1198,.005,.4,{vari:.4}],
      [1,2720,1188,-.08,2694,1272,.021,.3,{vari:.7}],
      [2,2664,1090,-.1,2636,1172,.011,-.2,{vari:.3}],
      [1,2782,1080,-.08,2762,1176,.027,.2,{vari:.45}]
    ]},
  // The thicket outdoors: leaves that can be recognised in the picture.
  {place:pane,wind:1,side:-1,
    stems:[
      [4.4,1,[2230,1400,-.20,.1],[2292,1318,-.15,.3],[2332,1289,-.13,.4],[2380,1258,-.11,.5],[2422,1249,-.10,.6],[2460,1239,-.10,.7],[2492,1192,-.10,.8],[2520,1120,-.12,1]],
      [1.4,.7,[2492,1192,-.10,.8],[2462,1120,-.12,.9],[2440,1050,-.14,1]],
      [2.2,.7,[1965,1700,-.25,0],[1950,1500,-.2,.3],[1962,1320,-.17,.6],[1948,1190,-.15,.8],[1972,1050,-.14,1]],
      [1.8,.8,[2386,1254,-.11,.5],[2370,1225,-.10,.6],[2352,1177,-.09,.8]],
      [1.6,.8,[2456,1238,-.10,.7],[2466,1252,-.09,.7],[2476,1264,-.08,.8]],
      [2,.7,[2500,1290,-.09,.6],[2484,1340,-.075,.6],[2474,1385,-.06,.5],[2474,1430,-.05,.5],[2466,1484,-.03,.3]],
      [2.2,.8,[2040,1640,-.2,0],[2078,1552,-.13,.3],[2102,1490,-.1,.5],[2126,1480,-.09,.5],[2142,1512,-.08,.5],[2172,1530,-.08,.5]],
      [2.6,.8,[2070,1720,-.3,0],[2084,1560,-.22,.2],[2100,1400,-.18,.5],[2110,1280,-.16,.8],[2130,1200,-.16,1]]
    ],
    leaves:[
      [0,2428,1128,-.10,2456,1243,.017,-.15,{vari:.9}],
      [1,2396,1133,-.12,2307,1166,.008,.75,{vari:.65}],
      [1,2474,1046,-.15,2428,1128,.024,.2,{vari:.4}],
      [1,2492,1082,-.09,2446,1158,.014,.3,{vari:.35,yellow:.2}],
      [1,2352,1214,-.12,2274,1238,.03,.8,{vari:.7,yellow:.2}],
      [4,2312,1246,-.09,2280,1290,.02,.2,{vari:.12,yellow:.15}],
      [1,2318,1238,-.14,2350,1284,.01,-.3,{vari:.05}],
      [1,2392,1192,-.12,2380,1244,.026,.3,{vari:.1}],
      [1,2426,1312,-.075,2294,1338,.016,.7,{vari:.6,yellow:.4,curl:.6}],
      [1,2438,1256,-.085,2456,1328,.006,.2,{vari:.35}],
      [4,2486,1260,-.07,2474,1330,.022,-.2,{dry:.34,yellow:.3,vari:.9}],
      [0,2436,1338,-.07,2352,1400,.012,.6,{vari:.45}],
      [1,2328,1358,-.11,2274,1428,.028,.3,{vari:.05}],
      [3,2394,1410,-.06,2314,1478,.018,.6,{vari:.8}],
      [3,2382,1374,-.08,2316,1424,.008,.4,{vari:.15}],
      [0,2466,1344,-.08,2404,1444,.024,-.1,{vari:.4}],
      [1,2492,1326,-.075,2452,1408,.015,.3,{vari:.6}],
      [2,2478,1418,-.055,2424,1470,.005,.7,{vari:.85}],
      [1,2290,1296,-.12,2278,1402,.021,.3,{vari:.5,yellow:.45}],
      [1,2282,1428,-.10,2326,1498,.011,-.3,{vari:.7}],
      [0,2126,1240,-.12,2078,1310,.027,.3,{vari:.45,yellow:.2}],
      [3,2098,1308,-.09,2192,1346,.017,-.5,{vari:.08}],
      [2,2092,1310,-.12,2168,1368,.007,-.2,{vari:.5}],
      [0,2184,1366,-.10,2122,1462,.023,.2,{vari:.2}],
      [1,2088,1358,-.07,2092,1492,.013,.1,{vari:.5,yellow:.85}],
      [4,2186,1250,-.10,2158,1286,.029,.3,{vari:1}],
      [4,2166,1448,-.07,2144,1488,.019,.2,{vari:1}],
      [4,2186,1442,-.08,2168,1478,.009,-.2,{vari:1}],
      [1,2168,1498,-.06,2118,1562,.025,.2,{vari:.75}],
      [3,2128,1484,-.12,2190,1498,.015,-.7,{vari:.1}],
      [3,2100,1506,-.08,2084,1562,.006,.3,{vari:.45,yellow:.3}],
      [0,2104,1130,-.20,2098,1256,.022,.2,{vari:.1}],
      [0,1972,1066,-.11,2050,1162,.012,-.2,{vari:.3}],
      [1,2036,1446,-.10,1964,1502,.028,.3,{vari:.6}],
      [2,1990,1290,-.12,2010,1390,.018,.1,{vari:.4}],
      [1,1944,1180,-.13,1930,1286,.008,.3,{vari:.3}]
    ]},
  // Hanging from above, on the left behind the lace.
  {place:pane,wind:1,side:-1,
    stems:[
      [2.2,.6,[1960,-260,-.12,0],[1968,-80,-.10,.2],[1978,60,-.09,.4],[1990,180,-.09,.6],[1976,300,-.09,.8],[1980,440,-.09,1],[1968,560,-.09,1]],
      [1.8,.5,[2050,-260,-.14,0],[2030,-120,-.12,.2],[2026,40,-.10,.5],[2034,150,-.09,.7]],
      [2,.6,[1890,-260,-.14,0],[1900,-60,-.12,.3],[1912,140,-.11,.6],[1904,300,-.10,.8],[1920,430,-.10,1],[1910,600,-.1,1]],
      [1.6,.6,[2520,-240,-.12,0],[2524,-60,-.09,.4],[2506,60,-.075,.8],[2490,126,-.07,1]]
    ],
    leaves:[
      [2,2006,-34,-.09,2108,26,.024,-.3,{vari:.45}],
      [0,2032,156,-.08,2066,294,.014,-.1,{vari:.35,yellow:.1}],
      [0,1984,258,-.09,2032,356,.004,.2,{vari:.1}],
      [1,2054,430,-.09,2146,512,-.01,.1,{vari:.45,yellow:.2,curl:.3,droop:.3,fold:.2,roll:-.3,twist:0}],
      [1,1984,466,-.10,1996,580,.01,.2,{vari:.12}],
      [0,1916,14,-.10,1920,132,.026,.3,{vari:.4}],
      [1,1912,190,-.09,1922,296,.016,.2,{vari:.15}],
      [1,1930,292,-.11,1908,350,.006,-.2,{vari:.45}],
      [2,1906,430,-.10,1930,540,.022,.1,{vari:.4}],
      [1,1962,60,-.13,1950,170,.013,.3,{vari:.2}],
      [1,2490,132,-.06,2436,240,.029,.35,{vari:.35,yellow:.15}]
    ]}
]

// Filling behind them: [outline in pixels, number, nearest and farthest depth, stems from above (-1) or below (1),
// how pale at most, size]. A second row of big dark leaves closes the thicket.
const thickets=[
  [[[1880,1130],[1960,1070],[2080,1130],[2130,1210],[2200,1260],[2290,1200],[2400,1120],[2450,1060],[2530,1000],[2560,1180],[2540,1720],[1880,1740]],150,-.12,-.32,1,.9,.085],
  [[[1880,1180],[2060,1130],[2200,1290],[2290,1230],[2420,1150],[2520,1060],[2560,1250],[2560,1740],[1880,1740]],150,-.32,-.6,1,.12,.12],
  [[[2560,1000],[2800,1000],[2790,1170],[2700,1240],[2570,1200]],18,-.12,-.4,-1,.6,.085],
  [[[2560,470],[2760,470],[2740,1040],[2560,1040]],34,-.12,-.4,-1,.5,.09],
  [[[2560,-80],[2800,-80],[2790,470],[2560,470]],74,-.09,-.36,-1,.7,.09],
  [[[2885,-90],[2970,-90],[2970,1650],[2885,1650]],110,-.07,-.42,-1,.4,.09],
  [[[1885,-80],[2110,-80],[2080,340],[2000,600],[1885,640]],26,-.12,-.4,-1,.5,.085]
]
// Segments [along, across] of a blade and [rings, sides] of a stalk: near and far, for eco, high and ultra.
const meshes=[
  {leaf:[[12,2],[10,2]],stem:[[3,4],[2,3]]},
  {leaf:[[14,4],[14,2]],stem:[[6,4],[3,3]]},
  {leaf:[[18,4],[18,2]],stem:[[8,5],[4,4]]}
]
const inside=(u,v,shape)=>{
  let hit=false
  for(let i=0,j=shape.length-1;i<shape.length;j=i++){
    const [a,b]=shape[i],[c,d]=shape[j]
    if(b>v!==d>v&&u<(c-a)*(v-b)/(d-b)+a)hit=!hit
  }
  return hit
}
const up=new V(0,1,0),noon=new V(-.53,.66,-.53),axis=new V(),spare=new V(),point=new V(),basis=new T.Matrix4(),tilt=new Q()
const cubic=(a,b,c,d,s,out)=>{
  const r=1-s
  return out.set(0,0,0).addScaledVector(a,r*r*r).addScaledVector(b,3*r*r*s).addScaledVector(c,3*r*s*s).addScaledVector(d,s*s*s)
}

function tissue(veins,tones){
  const uniforms={veins:{value:veins},tones:{value:tones}}
  return surface({side:T.DoubleSide,roughness:.4},{uniforms,vertexHead:leafShape,fragmentHead:leafTissue,
    normal:`
      float edge=position.x<0.||vein.z<0.?-.012:.012;
      vec3 flank=form(position.xy);
      objectNormal=spin(turn,normalize(cross((form(position.xy+vec2(edge,0.))-flank)*sign(edge),form(position.xy+vec2(0.,.012))-flank)));`,
    position:`
      transformed=joint.xyz+spin(turn,form(position.xy)*joint.w);
      grid=vein;spot=position.xy;tissue=look;open=rim.w;`,
    color:`
      float face=gl_FrontFacing?1.:-1.,other=step(0.,grid.z),seed=tissue.w;
      // A little sharper than the card would choose: wax and veins are crisp things.
      vec3 net=texture2D(veins,vec2(grid.x,(floor(fract(seed*7.31+.137+.31*other)*4.)+.01+.98*grid.y)*.25),-.7).rgb;
      vec3 streak=texture2D(tones,vec2(grid.x*.9+seed*3.7,grid.y*.36+seed*9.1+.43*other),-.7).rgb;
      vec3 blot=texture2D(tones,spot*.36+seed*5.3+.17*other,-.7).rgb;
      vec3 fleck=texture2D(tones,vec2(grid.x*2.3,grid.y*.8)+seed*7.7,-.7).rgb;
      // The marbling is painted cell by cell: ragged edges, no soft transitions.
      float cells=.55*(streak.b-.5)+.45*(fleck.b-.5);
      float patches=streak.r*.42+blot.g*.58+.07*cells,share=tissue.x,crisp=.016+.8*fwidth(patches);
      float rib=spot.x/(.011*(1.05-spot.y)+.002),along=step(-.02,spot.y),midrib=exp(-rib*rib)*along;
      float margin=smoothstep(.945,.975,grid.y);
      vec3 leafy=mix(vec3(.024,.08,.007),vec3(.066,.182,.011),smoothstep(.1,.9,blot.g*.45+streak.r*.4+.15+.15*cells))*(.8+.45*fract(seed*5.1));
      leafy=mix(leafy,vec3(.115,.268,.02),.75*smoothstep(-2.*crisp,2.*crisp,patches-1.02+share));
      leafy=mix(leafy,vec3(.24,.4,.055),.75*smoothstep(-crisp,crisp,patches-1.15+share*.8));
      float pale=.92*smoothstep(-crisp,crisp,patches-1.2+share*.62);
      leafy=mix(leafy,vec3(.5,.56,.17),pale);
      // Scattered flecks along the veins and the speckles of the tissue itself.
      leafy=mix(leafy,vec3(.33,.46,.1),.8*smoothstep(.9,.93,fleck.r+.08*cells)*smoothstep(.0,.3,share));
      leafy*=1.+.16*cells;
      leafy=mix(leafy,leafy*1.2+vec3(.022,.05,.006),net.b*(.35+.65*net.b));
      leafy*=1.-.35*exp(-rib*rib*.16)*along*(1.-midrib);
      leafy=mix(leafy,vec3(.3,.42,.12),max(midrib*.8,margin*.35));
      // Age: yellow from the rim and between the veins, then brown.
      float age=smoothstep(.08,.27,tissue.y*1.25-.45+.3*(blot.g-.5)+.35*grid.y*tissue.y-net.b*.16+.12*cells);
      leafy=mix(leafy,vec3(.36,.3,.045)*(.75+.5*streak.r)*(1.+.3*cells),age);
      float spots=smoothstep(.945,.965,blot.r*.5+blot.g*.5+.12*tissue.y+.05*cells)+smoothstep(.7,.8,margin*blot.g)*.5
        +.75*smoothstep(.972,.98,fleck.b*.6+blot.r*.4);
      vec3 dead=mix(vec3(.42,.3,.12),vec3(.085,.052,.015),smoothstep(.15,.8,tissue.z*.75+.5*(blot.g-.5)+.3*(streak.r-.5)+.4*cells));
      float dryness=clamp(max(smoothstep(.2,.5,tissue.z),spots),0.,1.);
      leafy=mix(leafy,dead*(1.-.45*net.b),dryness);
      if(face<0.)leafy=mix(leafy,leafy*.7+vec3(.045,.06,.03),.6*(1.-dryness));
      diffuseColor.rgb=leafy;`,
    rough:'roughnessFactor=mix(face>0.?.3+.08*streak.b+.12*net.b:.62,.72,dryness);',
    relief:`
      vec2 slope=(net.rg-.5)*(1.1+1.6*dryness);
      slope.y+=midrib*.5*smoothstep(0.,.05,abs(spot.x)*8.);
      normal=emboss(normal,-vViewPosition,slope*face);`,
    // Against the light the veins stand dark in the glowing tissue.
    thin:'mix(mix(vec3(1.45,1.4,.42),vec3(.85,.8,.42),max(pale,age)),vec3(1.5,1.1,.42),dryness)*(1.-.5*midrib)*(1.-.5*net.b)*(1.+.12*cells)',
    shade:`
      // Deeper between the leaves, near its own stem, a blade gets less of the sky.
      outgoingLight-=reflectedLight.indirectDiffuse*(1.-open*mix(.6,1.,smoothstep(-.1,.6,spot.y)));
      vec3 gaze=normalize(vViewPosition),mirrored=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
      float gloss=.04+(1.-roughnessFactor)*pow(1.-clamp(dot(normal,gaze),0.,1.),5.);
      outgoingLight+=skyTint*gloss*open*gleam(pane,site,mirrored,roughnessFactor);`})
}
// The picture has no multisampling at 4K, where a thin stalk would fall into dots: it covers its pixels by shares.
function wood(){
  return surface({roughness:.6,transparent:true},{vertexHead:stemShape,uniforms:{screenPixel:daylight.screenPixel},fragmentHead:'varying vec4 bark;\nvarying float aside;\n',
    normal:'objectNormal=facing(position.z,position.x);',
    position:`
      float swell=1.+.22*exp(-pow(position.z*9.,2.))+.22*exp(-pow((1.-position.z)*9.,2.));
      float radius=mix(a.w,d.w,position.z)*swell;
      vec3 middle=center(position.z),outward=around(position.z,position.x);
      transformed=middle+outward*radius;
      bark=vec4(position.z+c.w,position.x,b.w,0.);
      #ifdef STANDARD
        // The tube is a little wider than the stalk, its outline is drawn as a soft edge.
        float pixel=grain(middle),wide=(radius+.6*pixel)*position.y;
        transformed=middle+outward*wide;
        aside=dot(outward,normalize(cross(ahead(position.z),cameraPosition-middle)))*wide/pixel;
        bark.w=radius/pixel;
      #endif`,
    color:`
      diffuseColor.a=min(clamp(bark.w+.5-abs(aside),0.,1.),2.*bark.w);
      if(diffuseColor.a<.02)discard;
      float fibre=.5+.5*smoothstep(1.2,4.,bark.w)*sin(bark.y*5.+sin(bark.x*21.)*1.4+bark.x*3.);
      diffuseColor.rgb=mix(mix(vec3(.13,.2,.045),vec3(.2,.27,.08),fibre*.6),mix(vec3(.05,.03,.017),vec3(.12,.075,.04),fibre),smoothstep(.2,.7,bark.z));`})
}

// One leaf: spans two places, turned about the line between them (0: its face to the viewer).
function hang(random,kind,joint,tip,turn,own={},towards=eye){
  const some=(a,b)=>lerp(a,b,random())
  const leaf={kind,joint,seed:random(),fold:some(.1,.38),roll:some(-.7,-.1),curl:some(.3,1),droop:some(.2,.9),
    wave:some(.03,.08),phase:some(0,6.28),twist:some(-.35,.35),vari:some(.1,.6),yellow:0,dry:0,...own}
  form(leaf,0,1,point)
  const chord=Math.hypot(point.y,point.z)
  axis.subVectors(tip,joint)
  leaf.size=axis.length()/chord
  axis.normalize()
  const face=new V().subVectors(towards,joint).addScaledVector(axis,-spare.subVectors(towards,joint).dot(axis)).normalize().applyAxisAngle(axis,turn)
  leaf.turn=new Q().setFromRotationMatrix(basis.makeBasis(spare.crossVectors(axis,face),axis,face))
    .multiply(tilt.setFromAxisAngle(spare.set(1,0,0),-Math.atan2(point.z,point.y)))
  return leaf
}
// The petiole: from the best place on a stem to the joint, meeting the blade from below.
function attach(leaf,stems,fixed){
  let best=1e9
  const face=new V(0,0,1).applyQuaternion(leaf.turn),wanted=leaf.size*.62
  const ahead=new V(0,1,0).applyQuaternion(leaf.turn)
  const places=fixed===undefined?stems.flatMap(stem=>stem.at.slice(1).flatMap((_,i)=>[0,.125,.25,.375,.5,.625,.75,.875].map(f=>[stem,i,f]))):[[stems[0],Math.floor(fixed),fixed%1]]
  for(const [stem,i,f] of places){
    curve(stem,i,f,point)
    // No petiole passes through the glass.
    if(leaf.side>0&&inFront(point.x,point.z)<0)continue
    spare.subVectors(leaf.joint,point)
    const length=spare.length(),cost=Math.abs(length-wanted)-.35*spare.dot(ahead)+.2*Math.max(0,spare.dot(face)*-1)
    if(cost<best){
      best=cost
      Object.assign(leaf,{stem,loose:lerp(stem.loose[i],stem.loose[i+1],f)})
      leaf.petiole=spare.clone();leaf.base=point.clone()
    }
  }
  const reach=leaf.petiole.length()
  leaf.near=leaf.petiole.clone().multiplyScalar(.3).addScaledVector(up,reach*.1)
  // The last leaf carries on the line of its stem.
  if(fixed>4.9)leaf.near.subVectors(leaf.base,curve(leaf.stem,4,.8,spare)).setLength(reach*.35)
  leaf.end=new V().addScaledVector(ahead,-.26*reach).addScaledVector(face,-.2*reach)
}
// Rotation by a small vector, first set by twist(), then applied by turned().
let qx=0,qy=0,qz=0,qw=1
function twist(v,share){
  const angle=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z)*share/2,k=angle>1e-6?Math.sin(angle)/angle*share/2:share/2
  qx=v.x*k;qy=v.y*k;qz=v.z*k;qw=Math.cos(angle)
}
function turned(v,out){
  const x=2*(qy*v.z-qz*v.y),y=2*(qz*v.x-qx*v.z),z=2*(qx*v.y-qy*v.x)
  out.x=v.x+qw*x+qy*z-qz*y;out.y=v.y+qw*y+qz*x-qx*z;out.z=v.z+qw*z+qx*y-qy*x
}
const lever=new V(),face=new V(),touch=new V()
function handles(stem,i,b,c,place=stem.at){
  const p=place[i],q=place[i+1],o=place[Math.max(0,i-1)],r=place[Math.min(place.length-1,i+2)]
  b.x=p.x+(q.x-o.x)/6;b.y=p.y+(q.y-o.y)/6;b.z=p.z+(q.z-o.z)/6
  c.x=q.x-(r.x-p.x)/6;c.y=q.y-(r.y-p.y)/6;c.z=q.z-(r.z-p.z)/6
}
const one=new V(),two=new V()
function curve(stem,i,f,out){
  handles(stem,i,one,two)
  return cubic(stem.at[i],one,two,stem.at[i+1],f,out)
}

export async function vine(world){
  const still={rate:new V(),pull:new V(),sway:new V()},{random}=world,some=(a,b)=>lerp(a,b,random())
  const [veins,tones]=await Promise.all([world.texture(veinsMap,{color:false}),world.texture(tonesMap,{color:false,repeat:true})])
  veins.anisotropy=8;tones.anisotropy=4
  const object=new T.Group(),leaves=[],stems=[],skeleton=[]
  for(let kind=0;kind<kinds;kind++)skeleton.push(blade(kind,10,2).attributes.position)
  function grow(place,[radius,dry,...points],wind,side,far){
    const stem={radius:radius/1000,dry,far,wind,side,room:1,at:points.map(([u,v,d])=>place(u,v,d)),loose:points.map(p=>p[3]),
      pace:some(.55,.9)*6.283,air:new V(),sway:new V(),rate:new V(),pull:new V(),seed:random()}
    stem.now=stem.at.map(p=>p.clone())
    stem.heart=stem.at[stem.at.length>>1]
    stem.at.forEach((p,i)=>{if(stem.loose[i])stem.room=Math.min(stem.room,Math.max(0,side*inFront(p.x,p.z)-(side<0?.05:.006))/stem.loose[i])})
    stems.push(stem)
    return stem
  }
  // Moves a leaf along the line of sight until it touches neither the sash nor the sill.
  function settle(leaf){
    const p=skeleton[leaf.kind],a=inFront(eye.x,eye.z)
    let scale=1
    for(let i=0;i<p.count;i++){
      form(leaf,p.getX(i),p.getY(i),point).multiplyScalar(leaf.size).applyQuaternion(leaf.turn).add(leaf.joint)
      const d=inFront(point.x,point.z)
      if(leaf.side<0)scale=Math.max(scale,(a+.05)/(a-d))
      else{
        scale=Math.min(scale,(a-.012)/(a-d))
        // Above the sill or in front of its edge, whichever is nearer.
        if(point.y<.004)scale=Math.min(scale,Math.max((eye.y-.004)/(eye.y-point.y),Math.min(1,(eye.z-sill.front-.008)/(eye.z-point.z))))
      }
    }
    leaf.joint.sub(eye).multiplyScalar(scale).add(eye)
    leaf.size*=scale
  }
  function add(leaf,side,wind,near,far,fixed){
    Object.assign(leaf,{side,wind,far})
    settle(leaf)
    attach(leaf,near,fixed)
    leaves.push(leaf)
  }
  for(const {place,wind,stir=wind,side,stems:list,leaves:rows} of strands){
    const own=list.map(row=>grow(place,row,wind,side,false))
    for(const [kind,a,b,depth,u,v,nearer,turn,look] of rows){
      const joint=place(a,b,depth)
      add(hang(random,kind,joint,beside(joint,u,v,nearer),turn,look),side,stir,own,false)
    }
  }
  for(const [shape,count,shallow,deep,from,pale,big] of thickets){
    const us=shape.map(p=>p[0]),vs=shape.map(p=>p[1])
    const left=Math.min(...us),right=Math.max(...us),high=Math.min(...vs),low=Math.max(...vs)
    const own=[]
    for(let i=0;i<count/(from>0?9:16);i++){
      let u=some(left,right),d=some(shallow,deep)-.04
      const points=[],start=from>0?low+some(60,260):high-some(60,200),end=from>0?some(high,lerp(high,low,.4)):some(lerp(high,low,.75),low)
      for(let k=0;k<6;k++){
        points.push([u,lerp(start,end,k/5),d,k/5])
        u=clamp(u+some(-45,45),left,right);d=clamp(d+some(-.05,.05),deep-.1,shallow-.03)
      }
      own.push(grow(pane,[some(1.6,3),some(.2,1),...points],1,-1,true))
    }
    // Leaves sit on their stems, as long as the picture has leaves there; the last one ends the stem.
    for(let i=0,tries=0;i<count&&tries<count*30;tries++){
      const stem=own[i%own.length],k=i<own.length?4.99:random()**.8*4.99,size=big*some(.7,1.25)
      curve(stem,Math.floor(k),k%1,spare)
      const joint=spare.clone().add(point.set(some(-1,1),some(-.5,.6),some(-.8,.8)).normalize().multiplyScalar(size*some(.3,.55)))
      const tip=joint.clone().add(point.set(some(-.75,.75),some(-1,-.35),some(-.35,.35)).normalize().multiplyScalar(size))
      const [u,v]=pixel(point.addVectors(joint,tip).multiplyScalar(.5))
      if(i>=own.length&&!inside(u,v,shape))continue
      // At noon the sun reaches the right end of the sill.
      const [su,sv]=pixel(spare.copy(joint).addScaledVector(noon,-joint.y/noon.y))
      if(su>2690&&su<3100&&sv>1650&&sv<1800&&random()<.8)continue
      add(hang(random,[0,1,2,3,4,7][Math.floor(random()*6)],joint,tip,some(-.8,.8),{vari:some(.05,pale),yellow:random()<.07?some(.2,.55):0}),-1,1,[stem],true,k)
      i++
    }
  }
  for(const row of twigs.board)grow((u,v,h)=>board(u,v,h/1000),row,0,1,false)
  for(const row of twigs.edge)grow(room,row,.5,1,false)
  const debris=litter(world,{hang:(...row)=>hang(random,...row),board})
  object.add(debris.object)
  for(const leaf of debris.leaves){
    leaves.push(Object.assign(leaf,{side:1,wind:.3,far:false}))
    // A loose leaf rocks on its joint and touches the board.
    if(leaf.loose)Object.assign(leaf,{stem:still,loose:0,base:leaf.joint.clone(),petiole:new V(),near:new V(),end:new V()})
  }
  // How much of the open sky a leaf sees between the others.
  const heart=l=>new V(0,.45,0).multiplyScalar(l.size).applyQuaternion(l.turn).add(l.joint)
  const hearts=leaves.map(heart),bright=new V(-.4,.72,-.56)
  leaves.forEach((leaf,i)=>{
    let cover=0
    for(let j=0;j<hearts.length;j++)if(j!==i){
      point.subVectors(hearts[j],hearts[i])
      const far=point.length()
      cover+=leaves[j].size**2*Math.max(0,point.dot(bright)/far+.15)/(far*far+.004)
    }
    leaf.open=.12+.88*Math.exp(-cover*.36)
  })
  const rough=Float32Array.from({length:512},()=>random()*2-1)
  const flutter=x=>{const i=Math.floor(x),f=x-i,k=f*f*(3-2*f);return rough[i&511]*(1-k)+rough[i+1&511]*k}
  // The points of a blade that would touch the sash or the sill first.
  function touching(leaf){
    const p=skeleton[leaf.kind],points=Array.from({length:p.count},(_,i)=>({at:form(leaf,p.getX(i),p.getY(i),new V()).multiplyScalar(leaf.size).applyQuaternion(leaf.turn),give:-leaf.size*Math.max(0,p.getY(i))**2/2}))
    const planes=[[lean,0,1,leaf.side>0?.004:.046,q=>inFront(q.x,q.z)*leaf.side]]
    if(leaf.side>0)planes.push([0,1,0,.0005,q=>q.z<sill.front&&q.z>sill.back?q.y:9])
    const guards=[]
    for(const [nx,ny,nz,gap,distance] of planes){
      const normal=new V(nx,ny,nz).normalize().multiplyScalar(nz?leaf.side:1)
      const near=points.map(({at,give})=>({at,give,normal,hold:2600/at.lengthSq(),room:Math.max(0,distance(spare.copy(at).add(leaf.joint))-gap)})).sort((a,b)=>a.room-b.room)
      const chosen=[]
      for(const guard of near)if(chosen.length<4&&guard.room<.02+.8*leaf.size&&chosen.every(c=>c.at.distanceTo(guard.at)>leaf.size*.4))chosen.push(guard)
      guards.push(...chosen)
    }
    return guards
  }
  // The moving state of a leaf, all of one shape for the sake of speed.
  const movers=leaves.filter(l=>l.stem).map(leaf=>{
    // Levers of the wind: the middle of the blade, a little beside the midrib.
    const lever=form(leaf,some(-.09,.09),.42,new V()).multiplyScalar(leaf.size).applyQuaternion(leaf.turn)
    const pace=some(1.5,2.3)*Math.sqrt(.1/leaf.size)*6.283
    return {leaf,lever,face:new V(0,.25*(leaf.curl+leaf.droop),1).normalize().applyQuaternion(leaf.turn),guards:touching(leaf),
      stem:leaf.stem,loose:leaf.loose,arm:1/(1.33*lever.lengthSq()),stiff:pace*pace,damp:2*some(.16,.26)*pace,wind:leaf.wind,far:leaf.far,seed:leaf.seed,
      air:new V(),spin:new V(),rate:new V(),bow:0,bowing:0,joint:leaf.joint,turn:leaf.turn,size:leaf.size,data:null,
      base:leaf.base,petiole:leaf.petiole,near:leaf.near,end:leaf.end,root:new V(),head:new V(),tail:new V()}
  })
  function step(h){
    for(const {air,sway,rate,pull,pace,side,room} of stems){
      const k=pace*pace,push=.005*k*air.length()
      pull.x=push*air.x-k*sway.x-.3*pace*rate.x
      pull.y=.3*push*air.y-k*sway.y-.3*pace*rate.y
      pull.z=push*air.z-k*sway.z-.3*pace*rate.z
      // It leans against the sash rather than through it.
      const over=-side*(sway.x*lean+sway.z)-room
      if(over>0){pull.x+=side*lean*600*over-8*rate.x;pull.z+=side*600*over-8*rate.z}
      rate.x+=pull.x*h;rate.y+=pull.y*h;rate.z+=pull.z*h
      sway.x+=rate.x*h;sway.y+=rate.y*h;sway.z+=rate.z*h
    }
    for(const l of movers){
      const {air,spin,rate,stem,loose,arm,damp,petiole}=l
      twist(spin,1)
      turned(l.lever,lever);turned(l.face,face)
      const sx=stem.sway.x*loose,sy=stem.sway.y*loose,sz=stem.sway.z*loose
      // The blade feels the air that moves past it.
      const ux=air.x-rate.y*lever.z+rate.z*lever.y-stem.rate.x*loose
      const uy=air.y-rate.z*lever.x+rate.x*lever.z-stem.rate.y*loose
      const uz=air.z-rate.x*lever.y+rate.y*lever.x-stem.rate.z*loose
      const push=1.1*Math.sqrt(ux*ux+uy*uy+uz*uz)*(ux*face.x+uy*face.y+uz*face.z)
      // Pressure along the face, and the inertia of the blade when its stem moves.
      const px=push*face.x-stem.pull.x*loose,py=push*face.y-stem.pull.y*loose,pz=push*face.z-stem.pull.z*loose
      let ax=(lever.y*pz-lever.z*py)*arm,ay=(lever.z*px-lever.x*pz)*arm,az=(lever.x*py-lever.y*px)*arm
      // The joint moves with the stem and with the bent petiole.
      const jx=sx+.3*(spin.y*petiole.z-spin.z*petiole.y),jy=sy+.3*(spin.z*petiole.x-spin.x*petiole.z),jz=sz+.3*(spin.x*petiole.y-spin.y*petiole.x)
      for(const {normal:n,at,give,room,hold} of l.guards){
        turned(at,touch)
        // Where the bow of the blade takes this point.
        const k=give*l.bow
        touch.x+=k*face.x;touch.y+=k*face.y;touch.z+=k*face.z
        const deep=(at.x-touch.x-jx)*n.x+(at.y-touch.y-jy)*n.y+(at.z-touch.z-jz)*n.z-room
        if(deep>0){
          const press=deep*hold
          ax+=(touch.y*n.z-touch.z*n.y)*press-16*rate.x;ay+=(touch.z*n.x-touch.x*n.z)*press-16*rate.y;az+=(touch.x*n.y-touch.y*n.x)*press-16*rate.z
        }
      }
      // A petiole gets stiffer the further it is bent.
      const stiff=l.stiff*(1+4*(spin.x*spin.x+spin.y*spin.y+spin.z*spin.z))
      rate.x+=(ax-stiff*spin.x-damp*rate.x)*h;rate.y+=(ay-stiff*spin.y-damp*rate.y)*h;rate.z+=(az-stiff*spin.z-damp*rate.z)*h
      spin.x+=rate.x*h;spin.y+=rate.y*h;spin.z+=rate.z*h
      // The blade bows in the wind, but never rolls up.
      const aim=-.2*push/(1+.25*Math.abs(push))
      l.bowing+=((aim-l.bow)*620-9*l.bowing)*h
      l.bow+=l.bowing*h
    }
  }
  // Instances: leaves by blade and distance, stalks by distance.
  const batches=[]
  function batch(material,count,far,refit,still,moving){
    const attributes={}
    for(const [set,dynamic] of [[still,false],[moving,true]]){
      const stride=Object.values(set).reduce((sum,n)=>sum+n,0)
      const buffer=new T.InstancedInterleavedBuffer(new Float32Array(count*stride),stride)
      if(dynamic)buffer.setUsage(T.DynamicDrawUsage)
      let offset=0
      for(const [name,n] of Object.entries(set)){attributes[name]=new T.InterleavedBufferAttribute(buffer,n,offset);offset+=n}
    }
    const mesh=solid(undefined,material,object)
    mesh.frustumCulled=false
    if(material===flesh){
      mesh.onBeforeShadow=(renderer,m,viewer,lamp,g)=>g.setDrawRange(g.userData.full,g.userData.coarse)
      mesh.onAfterShadow=(renderer,m,viewer,lamp,g)=>g.setDrawRange(0,g.userData.full)
    }else{
      mesh.castShadow=!far
      mesh.renderOrder=-2 // behind the panes, in front of the garden
    }
    batches.push({mesh,far,refit,attributes,count})
    return attributes
  }
  const flesh=tissue(veins,tones),bark=wood()
  for(const far of [false,true])for(let kind=0;kind<kinds;kind++){
    const own=leaves.filter(l=>l.kind===kind&&l.far===far).sort((a,b)=>a.joint.distanceTo(eye)-b.joint.distanceTo(eye))
    if(!own.length)continue
    const set=batch(flesh,own.length,far,(level)=>blade(kind,...level.leaf[+far]),{bend:4,rim:4,look:4},{joint:4,turn:4,flex:2})
    own.forEach((l,i)=>{
      l.slot=set.joint.data.array.subarray(i*10,i*10+10)
      set.bend.setXYZW(i,l.fold,l.roll,l.curl,l.droop)
      set.rim.setXYZW(i,l.wave,l.phase,l.twist,l.open)
      set.look.setXYZW(i,l.vari,l.yellow,l.dry,l.seed)
      set.joint.setXYZW(i,...l.joint,l.size)
      set.turn.setXYZW(i,...l.turn)
    })
  }
  for(const l of movers)l.data=l.leaf.slot
  const stalks=[]
  for(const stem of stems)for(let i=0;i<stem.at.length-1;i++)stalks.push({stem,i,far:stem.far,dry:stem.dry,still:!stem.loose.some(Boolean)})
  for(const l of movers)if(l.stem!==still)stalks.push({leaf:l,far:l.leaf.far,dry:Math.max(.12,l.leaf.dry)})
  for(const far of [false,true]){
    const own=stalks.filter(s=>s.far===far)
    const set=batch(bark,own.length,far,level=>stalk(...level.stem[+far]),{},{a:4,b:4,c:4,d:4})
    own.forEach((s,i)=>{s.data=set.a.data.array.subarray(i*16,i*16+16);s.seed=random()*20})
  }
  const b=new V(),c=new V()
  function draw({data,dry,seed},a,b,c,d,ra,rd){
    data[0]=a.x;data[1]=a.y;data[2]=a.z;data[3]=ra;data[4]=b.x;data[5]=b.y;data[6]=b.z;data[7]=dry
    data[8]=c.x;data[9]=c.y;data[10]=c.z;data[11]=seed;data[12]=d.x;data[13]=d.y;data[14]=d.z;data[15]=rd
  }
  function place(all){
    for(const {at,now,sway,loose} of stems)for(let i=0;i<at.length;i++){
      const p=at[i],q=now[i],k=loose[i]
      q.x=p.x+sway.x*k;q.y=p.y+sway.y*k;q.z=p.z+sway.z*k
    }
    for(const l of movers){
      const {root,head,tail,base,data,turn,loose,stem:{sway}}=l
      root.x=base.x+sway.x*loose;root.y=base.y+sway.y*loose;root.z=base.z+sway.z*loose
      twist(l.spin,.3)
      turned(l.petiole,head)
      twist(l.spin,1)
      turned(l.end,tail)
      head.x+=root.x;head.y+=root.y;head.z+=root.z
      tail.x+=head.x;tail.y+=head.y;tail.z+=head.z
      data[0]=head.x;data[1]=head.y;data[2]=head.z
      data[4]=qw*turn.x+qx*turn.w+qy*turn.z-qz*turn.y
      data[5]=qw*turn.y+qy*turn.w+qz*turn.x-qx*turn.z
      data[6]=qw*turn.z+qz*turn.w+qx*turn.y-qy*turn.x
      data[7]=qw*turn.w-qx*turn.x-qy*turn.y-qz*turn.z
      data[8]=l.bow;data[9]=l.bow*(l.seed-.5)
    }
    for(const s of stalks){
      if(s.leaf){
        const {root,near,tail,head,size}=s.leaf
        b.x=root.x+near.x;b.y=root.y+near.y;b.z=root.z+near.z
        draw(s,root,b,tail,head,.0009+.008*size,.0006+.006*size)
      }else if(all||!s.still){
        const {now,radius}=s.stem,k=now.length-1
        handles(s.stem,s.i,b,c,now)
        draw(s,now[s.i],b,c,now[s.i+1],radius*(1-.45*s.i/k),s.i<k-1||s.far?radius*(1-.45*(s.i+1)/k):radius*.12)
      }
    }
    for(const {attributes} of batches)(attributes.joint??attributes.a).data.needsUpdate=true
  }
  function update(t,dt){
    for(const s of stems)world.wind(s.heart.x,s.heart.y,s.heart.z,s.air).multiplyScalar(s.wind)
    for(const l of movers){
      if(l.far){l.air.x=l.stem.air.x;l.air.y=l.stem.air.y;l.air.z=l.stem.air.z}
      else world.wind(l.joint.x,l.joint.y,l.joint.z,l.air).multiplyScalar(l.wind)
      const gusty=.38*l.air.length(),beat=t*2.3+l.seed*400
      l.air.x+=gusty*flutter(beat);l.air.y+=gusty*flutter(beat+131.3);l.air.z+=gusty*flutter(beat+277.7)
    }
    // The springs that keep leaves out of the wood are stiff: steps of 1/120 s hold them at any frame rate.
    const n=Math.max(1,Math.ceil(dt*120-.25))
    for(let i=0;i<n;i++)step(dt/n)
    place()
  }
  place(true)
  function refine(level){
    for(const {mesh,refit,attributes,count} of batches){
      mesh.geometry.dispose()
      mesh.geometry=refit(meshes[level.mesh])
      mesh.geometry.instanceCount=count
      for(const [name,attribute] of Object.entries(attributes))mesh.geometry.setAttribute(name,attribute)
    }
  }
  return {object,update,refine}
}
