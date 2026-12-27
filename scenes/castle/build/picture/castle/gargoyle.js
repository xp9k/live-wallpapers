// A stone gargoyle, crouching on a rough block with its wings half folded: our own sculpture.
// x: the way it looks, y up, z to its sides. Two characters: 'howler' with swept horns, an open
// mouth and raised wings, and 'brooder' with rolled horns, tusks, a mane and lowered wings.
import {TAU,add,clamp,cross,dot,fbm,mix,noise,smooth,sub,unit} from './kit.js'
import {ball,body,clay,limb,melt,snowOn} from './clay.js'
import {swell} from './snow.js'

const both=make=>[make(1),make(-1)]
const curve=(p,n=12)=>{const out=[];for(let i=0;i<p.length-1;i++)for(let k=0;k<n;k++){const t=k/n,[a,b,c,d]=[p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(p.length-1,i+2)]];out.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}out.push(p[p.length-1]);return out}
// A chain of limbs along a curve, thick p at its first point, q at the last.
const chain=(points,p,q,k,n=4)=>{const line=curve(points,n),m=line.length-1;return line.slice(1).map((b,i)=>[limb(line[i],b,mix(p,q,i/m),mix(p,q,(i+1)/m)),k])}
// The nearest place on a curve: [how far along it, distance, offset from it]. The answer is used at once and written over.
const place=[0,0,0,0,0]
const follow=(points,wide=.24)=>{
  const n=points.length-1,long=[0];for(let i=0;i<n;i++)long.push(long[i]+Math.hypot(...sub(points[i+1],points[i])))
  const box=[Math.min,Math.max].map((f,k)=>[0,1,2].map(j=>f(...points.map(p=>p[j]))+(k?wide:-wide)))
  return Object.assign((x,y,z)=>{
    let best=1e9
    for(let i=0;i<n;i++){
      const a=points[i],b=points[i+1],ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],l=ex*ex+ey*ey+ez*ez,t=clamp(((x-a[0])*ex+(y-a[1])*ey+(z-a[2])*ez)/l),u=x-a[0]-ex*t,v=y-a[1]-ey*t,w=z-a[2]-ez*t,d=u*u+v*v+w*w
      if(d<best){best=d;place[0]=long[i]+(long[i+1]-long[i])*t;place[1]=Math.sqrt(d);place[2]=u;place[3]=v;place[4]=w}
    }
    return place
  },{box})
}
// Scales like tiles, their free ends lie towards growing s: height 0..1. keel: a ridge down the middle.
const scale=(s,v,size,keel=0)=>{
  const u=s/size,i=Math.floor(u),f=u-i,q=v/size*.92+(i&1)*.5,w=Math.abs(q-Math.floor(q)-.5)*2,e=1-.40*w*w
  const top=h=>(h/e)**1.25*(1-.35*w**6)+keel*(1-w)*h
  return f<e?top(f):top(e)*(1-smooth(0,.24,f-e))
}
// Distance to a flat outline, negative inside.
const flat=points=>{
  const n=points.length
  return (x,y)=>{
    let d=1e9,s=1
    for(let i=0,j=n-1;i<n;j=i++){
      const [ax,ay]=points[i],[bx,by]=points[j],ex=bx-ax,ey=by-ay,wx=x-ax,wy=y-ay,t=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey)),u=wx-ex*t,v=wy-ey*t
      d=Math.min(d,u*u+v*v)
      const a=y>=ay,b=y<by,c=ex*wy>ey*wx
      if(a&&b&&c||!a&&!b&&!c)s=-s
    }
    return s*Math.sqrt(d)
  }
}

// look: turn of the head towards +z. near: the side that we see (1 or -1). turn: how the sculpture is
// turned on its plinth, the block under it is not. half: half the length and width of that block.
export function gargoyle(kit,{kind='howler',look=.5,near=1,seed=1,turn=0,half=[.86,.43],cell=.0062}={}){
  const howler=kind==='howler',L=look
  // ---- The body: haunches down, back bent, hands on the edge.
  const back=[[-.6,.3],[-.6,.52],[-.47,.74],[-.27,.92],[-.04,1.03],[.16,1.06],[.32,1.1]]
  const parts=[
    [ball(-.36,.34,0,.26,.26,.225),0],[limb([-.34,.46,0],[.02,.74,0],.225,.225),.12],
    [ball(.08,.74,0,.25,.245,.225),.1],[ball(.21,.66,0,.15,.19,.165),.07],[ball(-.08,.42,0,.24,.2,.185),.1],
    [limb([-.5,.5,0],[-.22,.84,0],.095,.105),.1],[limb([-.22,.84,0],[.14,.95,0],.105,.12),.1],
    [limb([.1,.88,0],[.36,1.02,.02*L],.19,.15),.08],[limb([.36,1.02,.02*L],[.47,1.11,.05*L],.15,.13),.05],
    // Shoulders and arms, the hands in front.
    ...both(s=>[ball(.13,.84,s*.2,.135,.14,.115),.06]),
    ...both(s=>[limb([.16,.82,s*.25],[.27,.5,s*.31],.086,.064),.03]),...both(s=>[ball(.17,.66,s*.305,.068,.12,.056),.03]),
    ...both(s=>[ball(.262,.48,s*.315,.058,.06,.053),.02]),...both(s=>[limb([.24,.47,s*.33],[.12,.42,s*.385],.03,.005),.014]),
    ...both(s=>[limb([.27,.48,s*.31],[.53,.13,s*.235],.062,.042),.02]),...both(s=>[ball(.345,.385,s*.287,.058,.09,.054),.025]),
    ...both(s=>[ball(.565,.085,s*.23,.076,.05,.07),.025]),
    // Haunches, knees at the sides, long feet.
    ...both(s=>[limb([-.36,.4,s*.17],[.02,.5,s*.345],.148,.092),.05]),...both(s=>[ball(-.2,.42,s*.262,.2,.16,.1),.04]),
    ...both(s=>[ball(.045,.505,s*.355,.076,.078,.066),.02]),...both(s=>[limb([.03,.47,s*.36],[-.2,.15,s*.352],.066,.044),.02]),
    ...both(s=>[ball(-.06,.33,s*.36,.062,.1,.05),.025]),...both(s=>[ball(-.23,.12,s*.35,.055,.06,.044),.02]),
    ...both(s=>[limb([-.22,.09,s*.352],[.06,.055,s*.365],.05,.043),.015]),...both(s=>[limb([-.25,.13,s*.35],[-.34,.18,s*.36],.028,.005),.012]),
    // Ribs, the hollow before the haunch, collar bone, spine between the shoulder blades.
    ...[0,1,2,3].flatMap(k=>both(s=>[limb([-.02-.075*k,.88-.045*k,s*.205],[.06-.075*k,.58-.02*k,s*.232],.014,.012),.022,true])),
    ...both(s=>[limb([-.34,.62,s*.235],[-.02,.605,s*.255],.014,.02),.04,true]),...both(s=>[limb([.26,.93,s*.18],[.345,.76,s*.02],.012,.012),.035,true]),...both(s=>[limb([.06,1.0,s*.13],[.36,1.1,s*.1],.004,.006),.05,true]),
    // Sinews: from the elbow to the wrist, behind the shin, up the neck; veins on the arm.
    ...both(s=>[limb([.285,.455,s*.364],[.505,.165,s*.279],.012,.009),.010]),...both(s=>[limb([.332,.472,s*.318],[.532,.186,s*.246],.011,.009),.010]),
    ...both(s=>[limb([.265,.41,s*.327],[.416,.23,s*.286],.010,.007),.010]),...both(s=>[limb([.212,.745,s*.338],[.285,.545,s*.364],.014,.009),.014]),
    ...both(s=>[limb([.015,.43,s*.424],[-.165,.2,s*.394],.012,.009),.010]),...both(s=>[limb([-.055,.44,s*.40],[-.215,.19,s*.375],.011,.009),.012]),
    ...both(s=>[limb([.17,.90,s*.165],[.40,1.03,s*.115],.013,.010),.012]),...both(s=>[limb([.2,.84,s*.13],[.42,.985,s*.075],.012,.009),.012]),
  ]
  for(const s of [1,-1]){
    for(let i=0;i<4;i++){
      const o=i-1.5,z=s*.23+o*.036,long=i===0||i===3?.92:1,a=[.585,.088,z],b=[.585+.085*long,.1,z+o*.014],c=[.585+.15*long,.045,z+o*.022]
      const e=[c[0]+.058,.012,c[2]+o*.004]
      parts.push([limb(a,b,.026,.0235),.009],[ball(...b,.0275,.027,.0265),.004],[limb(b,c,.0215,.018),.005],[limb([c[0]-.012,c[1]+.006,c[2]],e,.0175,.0025),.002],
        [limb([.505,.158,s*.234+o*.012],[a[0]+.01,a[1]+.026,a[2]],.009,.0085),.007],[limb([b[0]-.004,b[1]+.031,b[2]-.02],[b[0]-.004,b[1]+.031,b[2]+.02],.0035,.0035),.003,true],[limb([b[0]+.012,b[1]+.028,b[2]-.02],[b[0]+.012,b[1]+.028,b[2]+.02],.003,.003),.003,true],
        ...both(q=>[limb([c[0]+.004,c[1]+.005,c[2]+q*.0165],[e[0]-.012,e[1]+.004,e[2]+q*.006],.0032,.002),.002,true]),[limb([c[0]-.004,c[1]+.022,c[2]-.018],[c[0]-.004,c[1]+.022,c[2]+.018],.003,.003),.003,true])
    }
    for(let i=0;i<3;i++){
      const o=i-1,z=s*.365+o*.04,a=[.05,.062,z],b=[.15-.01*Math.abs(o),.075,z+o*.014],c=[.215-.01*Math.abs(o),.035,z+o*.02]
      const e=[c[0]+.053,.01,c[2]]
      parts.push([limb(a,b,.031,.026),.009],[ball(...b,.029,.028,.028),.004],[limb(b,c,.0235,.018),.005],[limb([c[0]-.012,c[1]+.006,c[2]],e,.0185,.0025),.002],
        [limb([-.12,.098,s*.354+o*.01],[a[0]+.02,a[1]+.029,a[2]],.010,.009),.008],[limb([b[0],b[1]+.032,b[2]-.02],[b[0],b[1]+.032,b[2]+.02],.0035,.0035),.003,true],[limb([c[0]-.004,c[1]+.022,c[2]-.018],[c[0]-.004,c[1]+.022,c[2]+.018],.003,.003),.003,true],
        ...both(q=>[limb([c[0]+.004,c[1]+.005,c[2]+q*.0175],[e[0]-.012,e[1]+.004,e[2]+q*.006],.0032,.002),.002,true]))
    }
  }
  // A comb of blunt spikes down the back.
  const comb=curve(back.map(p=>[...p,0]),4)
  for(let i=1;i<comb.length-1;i+=2){const p=comb[i],t=unit(add(comb[i+1],comb[i-1],-1)),n=[-t[1],t[0],0],h=.075*Math.sin(Math.PI*(.18+.7*i/comb.length))*(1+.25*noise(i*3.1,seed));const gone=i===7;parts.push([limb(add(p,n,-.05),add(add(p,n,gone?h*.35:h),t,gone?-.01:-.025),.036,gone?.024:.006),.012]);if(!gone)for(const q of [1,-1])parts.push([limb([p[0]+n[0]*.01,p[1]+n[1]*.01,q*.030],[p[0]+n[0]*h*.8-t[0]*.02,p[1]+n[1]*h*.8-t[1]*.02,q*.012],.004,.003),.004,true])}
  // The tail comes round to our side and ends in a leaf.
  const tail=[[-.56,.22,0],[-.74,.11,near*.07],[-.775,.055,near*.24],[-.64,.05,near*.375],[-.47,.05,near*.41]]
  parts.push(...chain(tail,.075,.03,.02),[limb([-.47,.052,near*.41],[-.4,.058,near*.415],.03,.047),.012],[limb([-.4,.058,near*.415],[-.3,.045,near*.42],.047,.006),.01],[limb([-.47,.09,near*.41],[-.32,.085,near*.42],.004,.004),.014,true])
  const torso=body(parts)

  // ---- The head in its own space: x along the muzzle.
  const H=howler?1.2:1.24,hx=howler?.52:.55,hy=howler?1.19:1.13,hz=.05*L,tilt=howler?-.02:.24,c=Math.cos(L),s=Math.sin(L),ct=Math.cos(tilt),st=Math.sin(tilt)
  const inHead=(x,y,z)=>{const a=(x-hx)/H,b=(z-hz)/H,v=(y-hy)/H,u=a*c+b*s;return [u*ct-v*st,u*st+v*ct,b*c-a*s]}
  const outHead=([u,v,w])=>{const a=u*ct+v*st;return [hx+H*(a*c-w*s),hy+H*(v*ct-u*st),hz+H*(a*s+w*c)]}
  const face=[
    [ball(0,.01,0,.135,.118,.118),0],[limb([.06,-.01,0],[.2,-.028,0],.08,.06),.035],[ball(.234,0,0,.038,.034,.047),.014],
    ...both(q=>[limb([.1,-.012,q*.068],[-.02,.01,q*.115],.034,.036),.022]),                         // cheek bones
    ...both(q=>[limb([.136,.062,q*.02],[.078,.11,q*.114],.036,.026),.014]),                          // brow, frowning
    // Notches round the brow part it into tufts.
    ...[1,-1].flatMap(q=>[.12,.32,.52,.72,.9].flatMap(t=>{
      const d=unit([-.058,.048,q*.094]),f=unit(add([1,0,0],d,-d[0])),up=cross(d,f).map(v=>v*q),r=.0365-.010*t,c=[.136-.058*t,.062+.048*t,q*(.02+.094*t)]
      const arc=[-.5,.05,.6,1.15,1.7].map((a,i)=>add(add(add(c,f,Math.cos(a)*r),up,Math.sin(a)*r),d,.004*(i-2)))
      return arc.slice(1).map((p,i)=>[limb(arc[i],p,.0050,.0050),.004,true])
    })),
    ...both(q=>[ball(.118,.024,q*.071,.043,.031,.034),.007,true]),...both(q=>[ball(.096,.024,q*.062,.027,.022,.025),.002]),
    ...both(q=>[limb([.135,.049,q*.038],[.08,.063,q*.097],.0125,.0095),.0025]),...both(q=>[limb([.13,.007,q*.05],[.085,.003,q*.093],.0085,.0075),.003]),
    ...both(q=>[ball(.121,.025,q*.0745,.0085,.0085,.0085),.0015,true]),                             // the drilled pupil
    ...both(q=>[limb([.142,.071,q*.034],[.082,.087,q*.102],.0045,.0035),.005,true]),...both(q=>[limb([.136,-.012,q*.056],[.082,-.018,q*.1],.004,.003),.005,true]), // folds over and under the lids
    ...[0,1,2].flatMap(k=>both(q=>[limb([.062,.034-.014*k,q*.109],[.012,.056-.032*k,q*.128],.0036,.002),.004,true])),  // crow's feet
    ...[0,1].flatMap(k=>both(q=>[limb([.118-.028*k,.104+.010*k,q*.006],[.07-.03*k,.122+.004*k,q*.075],.0045,.003),.006,true])), // forehead
    ...both(q=>[limb([.226,-.022,q*.058],[.165,-.046,q*.082],.0050,.0045),.006,true]),...both(q=>[limb([.165,-.046,q*.082],[.10,-.085,q*.094],.0045,.003),.006,true]), // from the nose to the mouth
    ...[0,1,2].flatMap(k=>both(q=>[limb([.085-.032*k,-.03+.004*k,q*.113],[.055-.036*k,-.10+.01*k,q*.092],.0042,.0025),.006,true])), // cheeks
    ...both(q=>[ball(.236,.002,q*.044,.023,.021,.015),.009]),...both(q=>[ball(.268,.002,q*.023,.015,.0105,.0115),.004,true]),
    ...[0,1,2].flatMap(k=>both(q=>[limb([.2-.034*k,.047+.006*k,q*.006],[.186-.034*k,-.006,q*.066],.0062,.0045),.006,true])), // folds of the nose
    ...both(q=>[limb([.236,-.044,q*.028],[.06,-.056,q*.082],.022,.02),.012]),
    [limb([-.09,.115,0],[.06,.115,0],.02,.024),.03],
  ]
  if(howler)face.push(
    [limb([-.03,-.07,0],[.165,-.185,0],.06,.036),.03],...both(q=>[limb([-.01,-.05,q*.082],[.155,-.168,q*.034],.034,.026),.018]),
    ...both(q=>[limb([.05,-.078,q*.03],[.25,-.112,q*.022],.024,.038),.01,true]),
    [ball(-.005,-.09,0,.075,.055,.075),.012],[limb([.05,-.115,0],[.185,-.143,0],.024,.017),.01],
    ...both(q=>[limb([.226,-.056,q*.04],[.236,-.128,q*.043],.0145,.003),.004]),...both(q=>[limb([.18,-.06,q*.053],[.184,-.098,q*.055],.011,.003),.004]),...both(q=>[limb([.14,-.06,q*.064],[.142,-.092,q*.064],.01,.003),.004]),
    ...[.206,.161,.122].flatMap(u=>both(q=>[limb([u,-.058,q*(.047+(.206-u)*.2)],[u+.003,-.084,q*(.049+(.206-u)*.2)],.0078,.0025),.002])),...both(q=>[limb([.250,-.052,q*.013],[.254,-.080,q*.013],.0085,.003),.002]),
    ...both(q=>[limb([.196,-.168,q*.014],[.203,-.135,q*.015],.0078,.0025),.002]),...both(q=>[limb([.148,-.152,q*.043],[.155,-.118,q*.047],.0082,.0025),.002]),[limb([.07,-.098,0],[.186,-.126,0],.0055,.004),.006,true],
    ...both(q=>[limb([.17,-.165,q*.034],[.185,-.105,q*.04],.0135,.003),.003]),...both(q=>[limb([.125,-.14,q*.05],[.13,-.104,q*.053],.01,.003),.004]),
    ...both(q=>[limb([.15,-.2,q*.012],[.13,-.27,q*.02],.022,.005),.012]))
  else face.push(
    [limb([-.03,-.07,0],[.175,-.1,0],.072,.054),.03],...both(q=>[limb([.252,-.07,q*.008],[.085,-.068,q*.088],.0075,.006),.006,true]),
    ...both(q=>[limb([.196,-.085,q*.046],[.214,.0,q*.062],.0155,.003),.004]),...both(q=>[limb([.145,-.085,q*.066],[.152,-.036,q*.074],.0115,.003),.004]),
    [limb([.15,-.13,0],[.15,-.25,0],.045,.01),.02],...both(q=>[limb([.1,-.13,q*.04],[.1,-.215,q*.045],.035,.008),.016]))
  const skull=body(face)
  // Pointed ears, hollow in front.
  const ear=q=>{
    const a=[-.02,.035,q*.095],b=howler?[-.15,.13,q*.305]:[-.13,.02,q*.29],long=Math.hypot(...add(b,a,-1)),d=unit(add(b,a,-1)),f=[.85,.3,0],n=unit(add(f,d,-dot(f,d))),w=cross(d,n)
    return (x,y,z)=>{const r=[x-a[0],y-a[1],z-a[2]],t=dot(r,d)/long,e=dot(r,w),h=dot(r,n),wide=(q===near&&e>0?1-.42*smooth(.07,.0,Math.abs(t-.58)):1)*.062*Math.sqrt(clamp(1-t))*smooth(-.25,.35,t)+.003;return Math.max(Math.abs(e)-wide,Math.abs(h-e*e*5+.01)-.0165*(1-.45*clamp(t))-.0026*Math.cos(e*210)*smooth(.1,.3,t),(t-1)*long,(-.2-t)*long)*.75}
  }
  const ears=[ear(1),ear(-1)]
  const head=(x,y,z)=>{const [u,v,w]=inHead(x,y,z),r=Math.hypot(u-.03,v,w);return r>.5?(r-.38)*H:melt(melt(skull(u,v,w),ears[0](u,v,w),.022),ears[1](u,v,w),.022)*H}

  // ---- Wings: arm, three long fingers, skin between them. They stand open like a V behind the back.
  const W=howler?{a:[-.03,.9],e:[-.36,1.14],w:[-.23,1.72],tips:[[-.68,1.6],[-.88,1.13],[-.82,.65]],b:[-.44,.5],open:[.17,.2,.15]}
    :{a:[-.05,.88],e:[-.42,1.02],w:[-.3,1.47],tips:[[-.76,1.27],[-.93,.84],[-.83,.45]],b:[-.44,.42],open:[.18,.17,.08]}
  const {tips}=W,out=(x,y)=>W.open[0]+W.open[1]*clamp((-.05-x)/.95,-.2,1.1)+W.open[2]*clamp((y-.9)/.75,-.4,1.1)
  const middle=i=>[mix(W.w[0],tips[i][0],.5)-[.01,.018,.02][i],mix(W.w[1],tips[i][1],.5)+[.05,.014,.006][i]]
  const outline=flat([W.a,W.w,middle(0),...tips,W.b]),bays=[W.w,...tips,W.b].slice(1).map((q,i,all)=>i?[all[i-1],q]:null).filter(Boolean).map(([p,q])=>{
    const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy),h=l*.17,r=(l*l/4+h*h)/(2*h),nx=dy/l,ny=-dx/l,way=nx*(-.45-(p[0]+q[0])/2)+ny*(.95-(p[1]+q[1])/2)>0?-1:1
    return [(p[0]+q[0])/2+way*nx*(r-h),(p[1]+q[1])/2+way*ny*(r-h),r]
  })
  const angle=(x,y)=>{const a=Math.atan2(y-W.w[1],x-W.w[0]);return a>0?a-Math.PI*2:a},rays=[...tips,W.b].map(p=>angle(...p))
  const sag=(x,y)=>{const a=angle(x,y),r=Math.hypot(x-W.w[0],y-W.w[1]);for(let i=1;i<rays.length;i++){const t=(a-rays[i-1])/(rays[i]-rays[i-1]);if(t>=0&&t<1)return .062*Math.sin(Math.PI*t)**1.6*smooth(.02,.55,r)}return 0}
  const wing=q=>{
    const at=(p,far=0)=>[p[0],p[1],q*(out(...p)+far)],bones=[
      [limb(at(W.a),at(W.e),.07,.054),0],[limb(at(W.e),at(W.w),.054,.042),.014],[ball(...at(W.e),.057,.057,.052),.014],[ball(...at(W.w),.05,.05,.045),.012],
      [limb(at(W.w),add(at(W.w),[.035,.1,q*.012]),.026,.005),.01],
      ...tips.flatMap((tip,i)=>[...chain([at(W.w),at(middle(i),.012),at(tip)],.036,.0155,.005,5),[ball(...at(middle(i),.016),.032,.032,.034),.008]]),
      // Sinews along the arm.
      [limb(at([W.a[0]+(W.e[0]-W.a[0])*.1,W.a[1]+(W.e[1]-W.a[1])*.1+.03],.045),at([W.e[0],W.e[1]+.02],.042),.013,.010),.010],[limb(at([W.e[0]+.012,W.e[1]+.03],.040),at([W.w[0],W.w[1]-.04],.034),.012,.009),.010],
    ],arm=body(bones)
    return (x,y,z)=>{
      const near=z*q-out(x,y);if(Math.abs(near)>.22)return Math.abs(near)*.8-.08
      let f=outline(x,y),relief=0
      if(f<.05){
        const a=angle(x,y),i=a>rays[1]?0:a>rays[2]?1:2,[cx,cy,r]=bays[i];let rim=r-Math.hypot(x-cx,y-cy)
        if(Math.abs(near)<.09){
          // Skin: a hem that is rolled in, folds that run from the wrist, veins that branch off the fingers.
          const t=clamp((a-rays[i])/(rays[i+1]-rays[i])),far=Math.hypot(x-W.w[0],y-W.w[1]),side=Math.min(t,1-t),wide=far*Math.abs(rays[i+1]-rays[i]),open=smooth(.13,.3,far)
          rim+=.011*Math.abs(Math.sin(t*Math.PI*5+i))-.004+Math.max(0,.032-Math.abs(t-(i===1?.36:.63))*wide*1.5);f=Math.max(f,rim)
          const vein=(far+.62*side*wide+.018*noise(x*9,y*9,i+.5))/.105,k=Math.abs(vein-Math.floor(vein)-.5),v=.5-k,main=Math.abs(t-.5)*wide
          relief=open*(.0066*Math.exp(-((v*.105/.0105)**2))*smooth(.0,.035,main)*(.5+.5*smooth(.5,.1,side))+.0078*Math.exp(-((main/.0110)**2)))
            +.0055*open*Math.sin(t*Math.PI*8+noise(x*5,y*5,.5)*1.4)*smooth(.02,.14,side)+.007*smooth(.030,.012,-f)
            -.0026*(1-Math.abs(noise(x*21,y*21,i+3.3))*2.4)*open
        }else f=Math.max(f,rim)
      }
      const skin=Math.max(f,Math.abs(near+sag(x,y))-mix(.024,.019,smooth(.1,.7,Math.hypot(x-W.w[0],y-W.w[1])))-relief)*.85
      return melt(skin,arm(x,y,z),.016)
    }
  }
  const wings=[wing(1),wing(-1)]

  // ---- The rough block under it lies square on the plinth.
  const cs=Math.cos(turn),sn=Math.sin(turn)
  const rock=(x,y,z)=>{
    const a=x*cs+z*sn,b=z*cs-x*sn,ex=half[0]-.02-.022*noise(b*3,seed,y*4)-.03*Math.max(0,noise(a*2.2+5,b*2.2,seed)),ez=half[1]-.02-.02*noise(a*3,seed+4,y*4)
    const qx=Math.max(0,Math.abs(a)-ex),qz=Math.max(0,Math.abs(b)-ez),qy=Math.abs(y+.07)-.052
    return (Math.hypot(qx,Math.max(qy,0),qz)+Math.min(qy,0)-.02+.024*fbm(a*5+seed,y*7,b*5,3)+.010*Math.abs(noise(a*19+seed,y*19,b*19))+.005*Math.abs(noise(a*41,y*41+seed,b*41)))*.85
  }
  const beast=(x,y,z)=>{const d=melt(torso(x,y,z),head(x,y,z),.045);return melt(melt(d,wings[0](x,y,z),.03),wings[1](x,y,z),.03)}
  // Scales grow where the hide is thick: down the back, round the tail, on shoulders, haunches and the neck.
  const coats=[
    {to:follow(curve(back.map(p=>[...p,0]),4).reverse()),size:howler?.046:.066,keel:howler?0:.5,deep:howler?.0085:.0115,round:.2,on:(x,y,z)=>smooth(.185,.13,Math.abs(z))*smooth(-.02,.05,place[3]*.8-place[2]*.6)*(howler?1:smooth(.02,-.1,x))},
    {to:follow(curve(tail,6),.14),size:.040,keel:.35,deep:.0075,round:.06,on:(x,y,z)=>smooth(.0,.03,.075+.62-Math.abs(x+.0)*.0-place[0]*.72)},
    ...both(s=>({to:follow([[.10,.93,s*.17],[.17,.8,s*.25],[.27,.5,s*.31]]),size:.034,deep:.0065,round:.1,on:(x,y,z)=>smooth(-.02,.03,place[4]*s)*smooth(.36,.24,place[0])*smooth(.15,.1,place[1])})),
    ...both(s=>({to:follow([[-.40,.34,s*.15],[-.2,.44,s*.26],[.02,.5,s*.345]]),size:.038,deep:.0065,round:.15,on:(x,y,z)=>smooth(.0,.05,place[4]*s+place[3]*.6)*smooth(.44,.30,place[0])*smooth(.0,.08,place[0])*smooth(.21,.16,place[1])*.9})),
  ]
  if(howler)coats.push({to:follow([[.47,1.11,.05*L],[.36,1.02,.02*L],[.14,.95,0]]),size:.036,deep:.0065,round:.14,on:(x,y,z)=>smooth(-.05,.02,place[3]-place[2]*.5)*smooth(.22,.17,place[1])*smooth(1.17,1.12,y)*smooth(.5,.44,x)})
  // Places where a piece is gone. The old cracks are drawn by the skin.
  const gone=(howler?[[-.885,1.10,near*.40,.034],[-.33,1.235,near*.425,.080]]:[[-.36,1.05,near*.385,.080],[-.93,.86,near*.42,.030]])
  // Marks of the chisel, folds of the throat or a mane, weather.
  const shape=(x,y,z)=>{
    let d=beast(x,y,z)
    if(Math.abs(d)<.035){
      const onHead=x>.36&&y>.98
      if(howler){const throat=smooth(.12,.24,x)*smooth(.55,.66,y)*smooth(1.12,1.02,y)*smooth(.15,.09,Math.abs(z));if(throat>0){const w=(y-.35*x)*13;d+=throat*.014*(1-Math.abs(Math.sin(w*Math.PI))**.45)}}
      else{const mane=smooth(.5,.64,y)*smooth(1.14,1.02,y)*smooth(-.02,.14,x)*smooth(.27,.2,Math.abs(z)),a=Math.atan2(z,x-.12);if(mane>0){const wave=y*15+noise(a*3,y*5,seed)*2.2,bend=a*6+Math.sin(wave*.55)*.6,lock=Math.abs(Math.sin(bend));d-=mane*(.024*(1-lock)**.7-.009+.006*Math.sin(wave+a*5)+.0042*Math.sin(bend*7+wave*.6)*smooth(.02,.3,lock))}}
      if(!onHead)for(const c of coats){
        const [a,b]=c.to.box;if(x<a[0]||y<a[1]||z<a[2]||x>b[0]||y>b[1]||z>b[2])continue
        const at=c.to(x,y,z);if(at[1]>.34)continue
        const much=c.on(x,y,z);if(much<=.02)continue
        const off=Math.hypot(at[3],at[4]),turn=Math.atan2(at[4],at[3]+1e-6);d-=much*c.deep*(scale(at[0]+.004*noise(x*17,y*17,z*17),turn*Math.min(off,c.round),c.size,c.keel)-.42)
      }
      const fine=smooth(1.02,.94,y)+.35
      d+=.0022*noise(x*14+y*10,y*40,z*30+seed+.3)*Math.min(1,fine)+.0016*fbm(x*26,y*26,z*26+seed,2)+.004*fbm(x*6+seed,y*6,z*6+.5,2)
      for(const [a,b,c,r] of gone){const e=r-Math.hypot(x-a,y-b,z-c)+.011*fbm(x*30,y*30,z*30+.2,2);if(e>d)d=e}
    }
    return melt(d,rock(x,y,z),.012)
  }
  // Fine nets: finest for hands and head.
  const top=W.w[1]+.15,wide=.6,laid={hollow:true},lay=(lo,hi,c)=>clay(kit,shape,lo,hi,c,laid),tight=cell*.72
  kit.use('statue')
  lay([-1.1,-.17,-wide],[.44,.985,wide],cell);lay([.44-cell*2,.23-cell*2,-wide],[.95,.985,wide],cell);lay([.44-tight*2,-.17,-wide],[.98,.23,wide],tight)
  lay([-1.1,.985-cell*2,-wide],[.18,top,wide],cell);lay([.18-tight*2,.985-tight*2,-wide],[1.02,1.6,wide],tight)

  // ---- Horns, ringed. One tip of the brooder is broken off.
  const lines=[],horns=[]
  for(const q of [1,-1]){
    const horn=howler?[[-.0,.085,.055],[-.035,.17,.085],[-.12,.255,.125],[-.24,.305,.15],[-.36,.3,.15],[-.45,.26,.135]]
      :[[.01,.06,.05],[-.03,.145,.085],[-.125,.175,.125],[-.215,.1,.165],[-.215,-.02,.195],[-.13,-.095,.215],[-.03,-.075,.23],[.015,.01,.245],[-.035,.07,.262]].slice(0,q===-near?5:9)
    const fine=curve(horn.map(([u,v,w])=>outHead([u,v,q*w])),30),stump=!howler&&q===-near
    kit.use('statue')
    // Rings of growth, each with a sharp upper edge, and furrows lengthwise.
    const many=howler?21:26,n=fine.length-1,frames=[];let side=unit(cross([.3,0,1],sub(fine[1],fine[0])))
    for(let i=0;i<=n;i++){const t=unit(sub(fine[Math.min(n,i+1)],fine[Math.max(0,i-1)]));side=unit(sub(side,t.map(v=>v*dot(side,t))));frames.push([side,cross(t,side)])}
    const ring=t=>{const f=t*many*(1.25-.25*t)+.12*noise(t*31,q*3+seed);return (f-Math.floor(f))**1.6},rib=(t,a)=>Math.max(0,Math.sin(a*9+noise(t*6,seed,q+.5)*2))
    const thick=u=>H*mix(howler?.043:.05,stump?.026:.008,u**.85)*Math.sqrt(clamp((1-u)*n/6+.004));horns.push([fine,thick])
    kit.net(n,40,(u,v)=>{
      const f=frames[Math.round(u*n)],a=v*TAU,size=thick(u),r=size*(.93+.16*ring(u)-.05*rib(u,a)+.07*noise(u*9+seed,q*3,a))
      return add(add(fine[Math.round(u*n)],f[0],Math.cos(a)*r),f[1],Math.sin(a)*r)
    },{round:true,flip:true,tone:(u,v)=>clamp(.75-1.5*ring(u)+.35*rib(u,v*TAU),-.8,.8)})
  }

  // ---- Snow: on the block, the back, the haunches, the head, along the bones of the wings and the horns.
  kit.use('snow')
  clay(kit,snowOn(rock,(x,z)=>.034+.024*noise(x*4+seed,z*5)+.008*noise(x*15,z*15),.016),[-1,-.06,-wide],[.95,.1,wide],.0105)
  const bare=(x,y,z)=>melt(torso(x,y,z),head(x,y,z),.045),thick=(x,z)=>(.066+.028*noise(x*4+seed,z*6)+.008*noise(x*15,z*15))*(x>.4?.8:1)
  const dry=(x,y,z)=>{const [u,v]=inHead(x,y,z);return .1*Math.max(smooth(.46,.36,y),smooth(.2,.26,x)*smooth(1.03,.97,y),smooth(-.06,-.02,u)*smooth(-.005,-.03,v)*smooth(.97,1,y))}
  const cover=snowOn(bare,thick,.042);clay(kit,(x,y,z)=>cover(x,y,z)+dry(x,y,z),[-.72,.3,-.5],[.98,1.6,.5],.0100)
  // On a horn it is a saddle with steep sides, so that the rings do not notch its edge.
  for(const [fine,size] of horns){
    const n=fine.length-1,level=i=>{const t=sub(fine[i+1],fine[i]);return Math.hypot(t[0],t[2])>Math.abs(t[1])*.8&&noise(i*.08,n*.17+seed)>-.45},across=[-1,-1,-.94,-.8,-.55,-.28,0,.28,.55,.8,.94,1,1]
    for(let i=1,from=0;i<n-3;i++){
      const on=level(i);if(on&&!from)from=i
      if(!from||on&&i<n-4)continue
      const m=i-from,first=from;from=0;if(m<14)continue
      kit.net(m,12,(u,v)=>{
        const j=first+Math.round(u*m),k=Math.round(v*12),t=unit(sub(fine[j+1],fine[j-1])),side=unit(cross(t,[0,1,0])),up=cross(side,t),end=swell(clamp(Math.min(u,1-u)*m/9)),a=across[k]*(1.08+.22*noise(j*.21,seed+k*.02))*(.25+.75*end),r=size(j/n)
        const far=k===0||k===12?r*.7:r*1.02+.003+.016*swell((1-Math.abs(across[k]))*1.5+.05)*end*(1+.25*noise(j*.13+seed,3.1))
        return add(add(fine[j],up,Math.cos(a)*far),side,-Math.sin(a)*far)
      })
    }
  }
  for(const q of [1,-1]){
    const at=p=>[p[0],p[1],q*out(...p)]
    lines.push(curve([at(W.w),at(middle(0)),at(tips[0])],14),curve([at(W.a),at(W.e)],16))
  }
  for(const line of lines){
    let run=[]
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],level=Math.hypot(b[0]-a[0],b[2]-a[2])>Math.abs(b[1]-a[1])*.8&&noise(i*.17,line.length*.37+seed)>-.45&&i<line.length-2
      if(level)run.push(add(a,[0,.036*(1-.4*i/line.length),0]))
      if((!level||i===line.length-1)&&run.length>8){const n=run.length;kit.rod(run,t=>.027*Math.min(1,.4+n/22)*Math.sqrt(clamp(Math.min(t,1-t)*4+.004)),{sides:9})}
      if(!level)run=[]
    }
  }
}
