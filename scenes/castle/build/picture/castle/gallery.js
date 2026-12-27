// The low arcade along the back and the left side of the courtyard: round arches on paired columns,
// a wall with doors and windows behind them, a lean-to roof under snow.
import {Kit,TAU,dice,mix,noise,smooth,clamp} from './kit.js'
import {gallery} from './plan.js'
import {bar,chord,column,corbels,dressing,frameWork,glazing,opening,pile,profiles,ring,rim,roll as bulge,sun,wall} from './masonry.js'
import {cap,drape,icicles,ledge} from './snow.js'
import {chimney,dormer,slope} from './roof.js'
import {door,wallLantern} from './things.js'

const D=gallery.depth,F=gallery.floor,E=gallery.eaves,R=gallery.ridge
export function arcades(lamps){
  const group=[]
  wing(gallery.corner,gallery.right,{seed:1,before:D+1.6,open:[3,7],doors:[3,7],dormers:[1,4,8],chimneys:[2.4,6.55]})
  wing(gallery.near,gallery.corner,{seed:2,open:[4],doors:[4],dormers:[3,6],chimneys:[5.5],px:.013,after:D+1.4})
  return {group(THREE,name){const all=new THREE.Group();all.name=name;group.forEach((k,i)=>all.add(k.group(THREE,name+i)));return all}}

  // from, to: ends of the arcade line on the plan, the courtyard on the right hand of the way.
  function wing(from,to,{seed,open,doors,dormers,chimneys,px=.0195,before=0,after=0}){
    const L=Math.hypot(to[0]-from[0],to[1]-from[1]),X=[(to[0]-from[0])/L,0,(to[1]-from[1])/L],Z=[-X[2],0,X[0]],axes=[X,[0,1,0],Z]
    const n=Math.round(L/3.62),bay=L/n,r=1.4,spring=2.86,kit=new Kit(px),random=dice(seed*991)
    const lamp=(x,y,z,kind,power,radius,colour=[1,.6,.25])=>lamps.push({at:[from[0]+X[0]*x+Z[0]*z,y,from[1]+X[2]*x+Z[2]*z],colour,power,radius,kind,plate:'middle'})
    group.push(kit)
    kit.place([from[0],0,from[1]],axes,k=>{
      const arches=Array.from({length:n},(_,i)=>({...opening((i+.5)*bay,F,r,spring),rim:.3}))
      // The wall over the arches: two faces, the inner one is seen through the arches.
      const limit=()=>[0,L]
      wall(k,{limit,y0:spring-.02,y1:E-.28,openings:arches,seed:seed*13})
      k.use('limestone',-.3)
      for(let i=0;i<n;i++){
        const o=arches[i]
        dressing(k,o,{width:.28,foot:spring,seed:seed*100+i,proud:.035,wedge:.27,back:-.42,course:.3})
        k.use('trim',.1);frameWork(k,o,[[.02,-.5],[0,-.48],[0,-.3],[-.02,-.28],[-.045,-.24],[-.02,-.2],[0,-.18],[0,-.1],[-.025,-.08],[-.045,-.04],[-.02,0],[0,.035]],{n:36,foot:spring})
        k.use('trim',-.3);frameWork(k,o,[[.29,.03],[.29,.09],[.33,.12],[.38,.09],[.4,.02]],{n:36,foot:spring})
        const m=16;ledge(k,Array.from({length:m+1},(_,j)=>{const t=Math.PI*(1-(.17+.66*j/m));return [o.x+Math.cos(t)*(r+.39),spring+Math.sin(t)*(r+.39),.01]}),Array(m+1).fill([0,0,1]),{depth:.1,thick:.055,seed:seed*7+i,gaps:.3,over:.01})
        // Vault: an arch across the walk and a groin behind it.
        k.use('limestone',-.4)
        k.net(16,10,(u,v)=>{const t=Math.PI*u,x=o.x-Math.cos(t)*(bay/2-.05),q=mix(-.5,-D,v),b=Math.sqrt(Math.max(0,1-((v-.5)*2)**2)),a=Math.sin(t);return [x,spring+.05+Math.max(a,b*.99)*(r+.12),q]},{flip:true})
      }
      // Supports: pairs of columns, every third one a pier with a flat buttress.
      for(let i=0;i<=n;i++){
        const x=clamp(i*bay,.3,L-.3),heavy=i%3===0||i===n
        if(heavy){
          pile(k,x,-.22,.74,.62,F-.4,spring-.16,{seed:seed*200+i})
          k.use('trim');k.box(x-.44,spring-.17,-.58,x+.44,spring+.0,.14,.03)
          pile(k,x,.22,.6,.4,-.2,3.55,{seed:seed*210+i})
          k.use('trim',.1);k.slab([[0,3.52],[.47,3.52],[.47,3.6],[.02,4.02],[0,4.02]],x-.34,x+.34)
          drape(k,x-.33,x+.33,3.6,.47,4.02,.02,{thick:.13,seed:seed*220+i})
          icicles(k,[x-.3,3.54,.46],[x+.3,3.54,.46],{long:.3,seed:seed*230+i,share:.5})
          k.use('trim',-.1);k.box(x-.42,F-.4,-.62,x+.42,F+.16,.5,.04)
        }else{
          k.use('trim',noise(i*1.7,seed));k.box(x-.44,F-.02,-.5,x+.44,F+.2,.08,.03,'b')
          for(const s of [-1,1])for(const z of [-.21])column(k,x+s*.2,z,F+.2,spring-.2,.105,{seed:seed*300+i*2+s})
          k.use('trim',.2);k.box(x-.43,spring-.2,-.47,x+.43,spring-.12,.05,.02);k.box(x-.47,spring-.12,-.51,x+.47,spring+.0,.09,.03)
        }
        // A corbelled shield without arms between the arches.
      }
      // Parapet between the supports, with a cushion of snow; some bays are open and have steps.
      for(let i=0;i<n;i++){
        const a=i*bay+(i%3===0?.38:.44),b=(i+1)*bay-((i+1)%3===0||i===n-1?.38:.44)
        if(open.includes(i)){
          for(let s=0;s<2;s++){for(let c=0;c<4;c++){k.use('trim',noise(c*1.9,i+s*3)*.9);const p=mix(a-.1-s*.12,b+.1+s*.12,c/4),q=mix(a-.1-s*.12,b+.1+s*.12,(c+1)/4);k.stone(p+.004,-.2,-.1,q-.004,F-.02-s*.15,.34+s*.36,{round:.028,rough:.008,seed:c+s*5+i,chip:.04,worn:c===1||c===2?.03:.01,cell:.07,without:'bf'})}
            for(const [p,q] of [[a-.1,mix(a,b,.27)],[mix(a,b,.72),b+.1]])ledge(k,[[p,F-.02-s*.15,s*.34],[q,F-.02-s*.15,s*.34]],[[0,0,1],[0,0,1]],{depth:.34,thick:.1,seed:seed*400+i*3+s+p,gaps:-.5})}
          continue
        }
        wall(k,{x0:a,x1:b,y0:-.2,y1:.98,seed:seed*500+i})
        k.use('limestone',-.4);k.poly([[b,F,-.36],[a,F,-.36],[a,.98,-.36],[b,.98,-.36]])
        for(let c=0;c<3;c++){k.use('trim',noise(c*2.7,i*1.3+seed)*.9);k.box(mix(a,b,c/3)+.004,.96,-.42,mix(a,b,(c+1)/3)-.004,1.09,.09,.028)}
        cap(k,a+.02,-.42,b-.02,.09,1.09,{thick:.2,seed:seed*600+i,over:.03})
        icicles(k,[a,.98,.1],[b,.98,.1],{long:.16,seed:seed*610+i,share:.3})
      }
      k.use('trim',-.2);k.moulding([[.13,-.2],[.13,.04],[.09,.1],[.02,.14],[0,.14]],[[0,0],[L,0]],F-.02,{joint:1.2,random:dice(seed+70)})
      // Floor and the wall behind.
      k.use('rubble',.4);for(let i=0;i<Math.round(L/.8);i++)for(let j=0;j<4;j++){k.tint=noise(i*1.9,j*2.3+seed);const a=i*.8,b=Math.min(L,a+.8),p=-j*D/4,q=-(j+1)*D/4;k.poly([[a+.006,F,p-.006],[b-.006,F,p-.006],[b-.006,F,q+.006],[a+.006,F,q+.006]])}
      k.use('rubble',-.2);k.poly([[-before,F-.012,0],[L+after,F-.012,0],[L+after,F-.012,-D],[-before,F-.012,-D]])
      const back=[]
      for(let i=0;i<n;i++){const x=(i+.5)*bay;back.push(doors.includes(i)?{...opening(x,F,.82,2.3),door:true,rim:.24}:{...opening(x,1.45,.5,2.75),rim:.2})}
      k.place([0,0,-D],0,w=>{
        wall(w,{x0:-before,x1:L+after,y0:F,y1:R+.1,openings:back,seed:seed*17,course:[.2,.36],length:[.3,.9],age:.7,dust:0,plain:true})
        w.use('limestone',-.4);w.box(-before,F-.4,-1,L+after,R,-.75,.02)          // the outer face: no sun through the joints
        back.forEach((o,i)=>{
          dressing(w,o,{width:o.door?.26:.2,seed:seed*700+i,wedge:.2,proud:.04})
          w.use('trim');frameWork(w,o,[[-.09,-.26],[-.09,-.18],[-.05,-.14],[-.07,-.1],[-.02,-.05],[0,.04]],{n:26})
          if(o.door){door(w,{...o,half:o.half-.09,top:o.top-.09},-.22,{seed:seed+i});lamp(o.x,2.95,-D+.45,'inside',3,2.4)}
          else{const q={...o,half:o.half-.08,top:o.top-.08};glazing(w,q,-.22,{pane:.15,lead:.016,seed:seed*710+i});w.use('trim');bar(w,[[o.x,o.foot],[o.x,o.top]],.07,.08,-.24);bar(w,[[o.x-o.half,mix(o.foot,o.spring,.62)],[o.x+o.half,mix(o.foot,o.spring,.62)]],.05,.07,-.24)
            w.use('trim');w.box(o.x-o.half-.16,o.foot-.12,-.1,o.x+o.half+.16,o.foot,.12,.025)
            lamp(o.x,o.foot+.8,-D+.05,'window',1.1,.55)
            // A stone bench.
            if(i%2){w.use('trim',.1);w.box(o.x-.95,F+.4,.05,o.x+.95,F+.5,.5,.025);for(const s of [-.8,0,.8])w.box(o.x+s-.08,F,.08,o.x+s+.08,F+.4,.44,.02)}
          }
        })
        // Half columns carry the vault, a lantern hangs on every second.
        for(let i=0;i<=n;i++){const x=clamp(i*bay,.16,L-.16);w.place([x,0,.02],0,c=>{c.use('trim',noise(i,seed));c.lathe([[.2,F],[.2,F+.14],[.15,F+.24],[.12,F+.3],[.115,2.35],[.15,2.4],[.13,2.46],[.2,2.72],[.24,2.8],[.24,2.88]],{sides:12,from:-Math.PI/2,to:Math.PI/2})})
          if(i%2===1){wallLantern(w,x,2.0,.13,{seed:i+seed,arm:.26,size:1.05});lamp(x,1.9,-D+.45,'lantern',2.4,.15);lamp(x,2.6,-D+1.4,'inside',1.8,2.2)}}
      })
      // Cornice, roof, the wall above it with a coping.
      corbels(k,.1,L-.1,E-.14,{step:.52,seed:seed*21,out:.2,height:.24,width:.17})
      k.use('trim');k.moulding(profiles.cornice(.24),[[0,.02],[L,.02]],E-.15,{joint:1.1,random:dice(seed+80)})
      const rise=R-E-.12,run=D+.2
      slope(k,[0,E+.14,.32],[L,0,0],[0,rise,-run-.1],{seed:seed*31,snow:.8,thick:.27,over:.15,ice:.55,seams:.6,left:0,rightEnd:0,sheet:1.4,top:.3,marks:[...dormers.map(i=>[(i+.5)*bay,1.5,.95]),...chimneys.map(b=>[b*bay,4.2,.9])]})
      k.use('copper',-.5);k.sweep([[0,.0],[.02,-.08],[.08,-.12],[.15,-.08],[.165,.01],[.14,.01],[.13,-.06],[.08,-.09],[.04,-.05],[.03,0]].reverse(),[{o:[.1,E+.18,.24],a:[0,0,1],b:[0,1,0]},{o:[L-.1,E+.18,.24],a:[0,0,1],b:[0,1,0]}])
      k.place([0,0,-D-.05],0,w=>{
        wall(w,{x0:-before,x1:L+after,y0:R-.25,y1:R+.75,seed:seed*37,age:1.6})
        for(let i=0;i<Math.round(L/1.1);i++){w.use('trim',noise(i*1.3,seed*3)*.9);const a=i*L/Math.round(L/1.1),b=(i+1)*L/Math.round(L/1.1);w.box(a+.005,R+.73,-.55,b-.005,R+.88,.09,.03)}
        w.use('limestone');w.poly([[L,R-1,-.45],[0,R-1,-.45],[0,R+.75,-.45],[L,R+.75,-.45]])
        const parts=Math.round(L/4);for(let i=0;i<parts;i++)cap(w,i*L/parts+(i?-.02:0),-.55,(i+1)*L/parts+.02,.09,R+.88,{thick:.21,seed:seed*41+i,over:.03})
        icicles(w,[0,R+.74,.09],[L,R+.74,.09],{long:.2,seed:seed*43,share:.25})
      })
      for(const i of dormers){const x=(i+.5)*bay;dormer(k,x,E+.62,-.55,{w:1.2,h:.95,deep:2.4,seed:seed*50+i});lamp(x,E+1.2,-.4,'window',.8,.7)}
      for(const [i,b] of chimneys.entries())chimney(k,b*bay,E+.6,-D+.5,R+2.1+i*.25,{w:.95,d:.65,seed:seed*60+i})
      // Drain pipes.
      for(let i=1;i<n;i+=3){const x=i*bay+.0;k.use('lead',-.2)
        k.rod([[x,E+.1,.32],[x,E-.12,.3],[x,E-.42,.1],[x,E-.6,.07],[x,spring+.02,.07]],.045,{sides:8,up:[1,0,0]});k.use('lead',.1);k.box(x-.13,E-.2,.16,x+.13,E+.06,.4,.03);for(const y of [spring+.45,spring+1.2])k.box(x-.07,y,.0,x+.07,y+.05,.13,.01)}
    })
  }
}
