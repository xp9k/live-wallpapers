// The far castle: the Lantern Tower, the bridge, the Clock Tower, turrets, walls and a house.
import {Kit,TAU,add,clamp,dice,fbm,mix,noise,smooth} from './kit.js'
import {clockTower,lantern} from './plan.js'
import {bar,corbels,dressing,frameWork,glazing,opening,pile,profiles,quoins,ring,rim,star,sun,tracery,wall} from './masonry.js'
import {cap,coat,drape,icicles,ledge,ledgeLine,swell} from './snow.js'
import {chimney,dormer,slope} from './roof.js'
import {lanternBody} from './things.js'

const warm=[1,.6,.25]
export function towers(lamps,{clock}){
  const kit=new Kit(.043)
  const [lx,lz]=lantern.at,[cx,cz]=clockTower.at
  lanternTower();clockHouse();bridge();walls()
  return kit
  function glow(x,y,z,power,radius,kind='window'){lamps.push({at:[x,y,z],colour:warm,power,radius,kind,plate:'far'})}

  // ---- the Lantern Tower: eight sides, a balcony, a room of glass, a crown of eight copper ribs.
  function lanternTower(){
    const f=lantern.foot,r=lantern.radius                      // r: from the axis to the middle of a side
    const side=q=>2*q*Math.tan(Math.PI/8),turn=.16,at=(q,draw,k=kit)=>{for(let i=0;i<8;i++){const a=turn+i*TAU/8;k.place([Math.sin(a)*q,0,Math.cos(a)*q],a,g=>draw(g,i,a,side(q)),1)}}
    const seen=a=>Math.cos(a)>-.35
    const plan=q=>Array.from({length:8},(_,i)=>{const a=turn-(i-.5)*TAU/8,c=q/Math.cos(Math.PI/8);return [Math.sin(a)*c,Math.cos(a)*c]}).reverse()
    const band=(q,y,s,style='string')=>{kit.use('trim');kit.moulding(profiles[style](s),plan(q),y,{closed:true,joint:1.6,random:dice(y*7|0)});const p=plan(q);ledgeLine(kit,[...p,p[0]],y+s*(style==='string'?1.1:1.2),{depth:s*.95,thick:s*.55,seed:y,gaps:-.1,cell:.16})}
    kit.place([lx,0,lz],0,()=>{
      // The shaft in four storeys, each a little narrower.
      const storeys=[[f-3,21,r+.75],[21,29,r+.3],[29,36.5,r],[36.5,42.2,r-.2]]
      for(const [n,[y0,y1,q]] of storeys.entries()){
        at(q,(g,i,a,s)=>{
          if(!seen(a))return
          g.place([-s/2,0,0],0,w=>{
            const tall=n===3?opening(s/2,y0+1.1,.62,y1-2.1):n===2?opening(s/2,y0+1.7,.5,y0+4.4):n===1?((i&1)?opening(s/2,y0+2.2,.42,y0+4.4):null):((i&1)?null:opening(s/2,y0+4,.42,y0+5.8))
            const o=tall?[{...tall,rim:.34}]:[]
            wall(w,{x0:0,x1:s,y0,y1,openings:o,seed:900+n*10+i,course:[.25,.46],length:[.42,1.1],proud:.03,bevel:.03,core:.07,age:1.2})
            quoins(w,y0,y1,{long:.95,short:.55,course:.5,proud:.06,seed:950+n*10+i,left:true})
            w.place([s,0,0],0,z=>quoins(z,y0,y1,{long:.55,short:.95,course:.5,proud:.06,seed:960+n*10+i}))
            for(const t of o){dressing(w,t,{width:.32,course:.45,wedge:.3,proud:.08,back:-.2,seed:970+n*10+i})
              w.use('trim');frameWork(w,t,[[-.09,-.55],[-.09,-.35],[-.04,-.25],[-.05,-.1],[0,.07]],{n:18})
              glazing(w,{...t,half:t.half-.06,top:t.top-.06},-.42,{pane:.3,lead:.03,seed:980+i})
              w.use('trim');bar(w,[[t.x,t.foot],[t.x,t.top]],.1,.12,-.4);for(const y of [.35,.7])bar(w,[[t.x-t.half,mix(t.foot,t.spring,y)],[t.x+t.half,mix(t.foot,t.spring,y)]],.08,.1,-.4)
              w.use('trim');w.box(t.x-t.half-.3,t.foot-.25,-.2,t.x+t.half+.3,t.foot,.24,.05);cap(w,t.x-t.half-.26,-.15,t.x+t.half+.26,.22,t.foot,{thick:.16,seed:i+n,cell:.1})
              const p=[lx+Math.sin(a)*(q+.1),0,lz+Math.cos(a)*(q+.1)];glow(p[0],mix(t.foot,t.top,.5),p[2],2.4,.9)}
          })
        })
        if(n<3)band(q-.2,y1-.1,.5,'cornice')
      }
      // Buttresses at the corners of the lowest storeys.
      for(let i=0;i<8;i++){const a=turn+(i+.5)*TAU/8;if(Math.cos(a)<-.2)continue
        kit.place([Math.sin(a)*(r+1.35),0,Math.cos(a)*(r+1.35)],a,g=>{pile(g,0,0,1,1.5,f-3,19,{seed:1000+i,course:[.4,.5],bevel:.04});g.use('trim');g.slab([[-1.2,19],[.8,19],[.8,19.25],[-.8,21.2],[-1.2,21.2]],-.55,.55);drape(g,-.55,.55,19.25,.8,21.2,-.8,{thick:.26,seed:i,cell:.12})})}
      // Balcony on corbels with a balustrade of round arches.
      const b=r+1.05
      at(r-.2,(g,i,a,s)=>{if(!seen(a))return;for(let c=0;c<5;c++){const x=((c+.5)/5-.5)*s*1.04;g.use('trim',noise(c,i)*.9);g.slab([[-.2,40.6],[.18,40.6],[.35,41.1],[.72,41.35],[.8,41.8],[1.15,42],[1.2,42.5],[-.2,42.5]],x-.17,x+.17)}})
      band(b-.15,42.4,.5,'cornice')
      at(b,(g,i,a,s)=>{
        if(!seen(a))return
        const m=7
        for(let c=0;c<=m;c++){const x=(c/m-.5)*s;g.use('trim',noise(c*1.3,i*2)*.7);if(c===0||c===m)pile(g,x,-.05,.42,.42,43,44.75,{seed:c+i*9,course:[.4,.5],skin:'trim',bevel:.03});else g.place([x,0,-.05],0,q=>q.lathe([[.13,43],[.13,43.12],[.08,43.2],[.12,43.5],[.07,43.95],[.09,44.05],[.12,44.12],[.12,44.2]],{sides:8}))}
        g.use('trim');g.box(-s/2,42.95,-.2,s/2,43.08,.12,.03);g.box(-s/2-.05,44.18,-.22,s/2+.05,44.4,.14,.05)
        cap(g,-s/2+.1,-.22,s/2-.1,.14,44.4,{thick:.24,seed:i*3.1,cell:.1});cap(g,-s/2-.21,-.26,-s/2+.21,.16,44.75,{thick:.3,seed:i,cell:.07})
        icicles(g,[-s/2,42.5,.1],[s/2,42.5,.1],{long:.9,step:.14,seed:i+5,share:.55})
      })
      kit.use('snow');kit.lathe([[b+.02,43.0],[b-.4,43.18],[b-1,43.12],[3.6,43.3]],{sides:32})
      // The room of glass: eight tall arched windows between slim piers.
      const q=4.15,y0=43.05,y1=49.6
      at(q,(g,i,a,s)=>{
        if(!seen(a))return
        const o=opening(0,y0+.75,s/2-.3,y1-2.15)
        wall(g,{x0:-s/2,x1:s/2,y0,y1,openings:[{...o,rim:.2}],seed:1100+i,course:[.4,.5],length:[.5,1],core:.06})
        dressing(g,o,{width:.24,course:.5,wedge:.3,proud:.07,back:-.2,seed:1110+i})
        g.use('trim');frameWork(g,o,[[-.08,-.4],[-.08,-.25],[-.03,-.2],[-.04,-.08],[0,.06]],{n:22})
        glazing(g,o,-.3,{lead:0,seed:1120+i})
        g.use('copper',.2);const w=o.half*2/4;for(let c=1;c<4;c++)bar(g,[[o.x-o.half+c*w,o.foot],[o.x-o.half+c*w,o.spring+(c===2?.0:-.1)]],.075,.1,-.28)
        for(let y=o.foot+.9;y<o.spring;y+=.9)bar(g,[[-o.half,y],[o.half,y]],.05,.08,-.28)
        bar(g,ring(0,o.spring,o.half*.52,20),.07,.1,-.28,{closed:true});for(let c=0;c<8;c++){const t=c/8*TAU;bar(g,[[Math.cos(t)*o.half*.52,o.spring+Math.sin(t)*o.half*.52],[Math.cos(t)*o.half,o.spring+Math.sin(t)*o.half]],.05,.08,-.28)}
        bar(g,star(0,o.spring,o.half*.5,o.half*.24),.05,.08,-.28,{closed:true})
        // Slim piers at the corners with little pinnacles.
        g.place([s/2,0,0],TAU/16,c=>{pile(c,0,.1,.42,.5,y0,y1+.2,{seed:1130+i,course:[.45,.55],skin:'trim',bevel:.03});c.use('trim');c.place([0,0,.12],0,p=>{p.lathe([[.4,y1+.2],[.4,y1+.42],[.27,y1+.5],[.24,y1+1.3],[.33,y1+1.36],[.33,y1+1.46],[.05,y1+2.6],[.12,y1+2.68],[.12,y1+2.78],[0,y1+2.95]],{sides:8});p.use('snow');p.lathe([[.36,y1+1.46],[.35,y1+1.56],[.16,y1+2.1],[.06,y1+2.5]],{sides:10})})})
      })
      glow(lx,46.6,lz,40,4,'inside');for(const a of [-.9,-.2,.5,1.1])glow(lx+Math.sin(a)*4.5,46.5,lz+Math.cos(a)*4.5,9,1.8)
      band(q+.05,y1-.05,.45,'cornice')
      // A low roof of copper, eight ribs bend over it and carry a star.
      const low=[[4.5,y1+.45],[3.4,y1+1.0],[2.1,y1+1.35],[1.1,y1+1.5]]
      kit.use('copper',0);kit.lathe(low,{sides:32})
      coat(kit,64,20,(u,v)=>{const p=v*(low.length-1),i=Math.min(2,Math.floor(p)),t=p-i,q=mix(low[i][0],low[i+1][0],t),y=mix(low[i][1],low[i+1][1],t),a=u*TAU;return [Math.sin(a)*q,y,Math.cos(a)*q]},(u,v)=>.3*swell((v+.02)/.1)*(1+.3*noise(u*20,v*4))*smooth(1.02,.9,v),{round:true,up:1})
      for(let i=0;i<8;i++){
        const a=turn+(i+.5)*TAU/8,e=[Math.sin(a),0,Math.cos(a)],curve=t=>{const o=3.95*Math.cos(t*Math.PI*.5)**.72*(1+.22*Math.sin(t*Math.PI))+.12;return [o,y1+.4+6.1*Math.sin(t*Math.PI*.5)**1.15]}
        kit.place([0,0,0],[[e[2],0,-e[0]],[0,1,0],e],g=>{ // z points outwards
          const line=Array.from({length:23},(_,j)=>{const [o,y]=curve(j/22);return [0,y,o]})
          g.use('copper',noise(i*2.1,3)*.6);g.rod(line,t=>mix(.17,.1,t),{sides:8,up:[1,0,0]})
          // Round buds of copper along the rib and snow on its back.
          for(let j=3;j<19;j+=3){const [o,y]=curve(j/22),[o2,y2]=curve((j+.5)/22),d=Math.hypot(o2-o,y2-y),a=(y2-y)/d,b=-(o2-o)/d;g.use('copper',noise(j,i)*.5);g.place([0,y+b*.2,o+a*.2],0,q=>q.lathe([[0,-.15],[.075,-.11],[.13,0],[.1,.09],[0,.14]],{sides:8}));g.rod([[0,y,o],[0,y+b*.14,o+a*.14]],.05,{sides:5,up:[1,0,0]})}
          ledge(g,line.slice(8,22).map(p=>[-.13,p[1]+.09,p[2]]),Array(14).fill([1,0,0]),{depth:.26,thick:.16,seed:i*1.9,gaps:-.2,cell:.09,over:.01})
        })
      }
      kit.use('copper',.2)
      kit.lathe([[.2,y1+6.2],[.55,y1+6.35],[.6,y1+6.6],[.42,y1+6.75],[.18,y1+7.0],[.16,y1+7.3],[.34,y1+7.5],[.38,y1+7.72],[.3,y1+7.95],[.1,y1+8.1],[.06,y1+8.9],[0,y1+9]],{sides:16})
      kit.use('snow');kit.lathe([[.6,y1+6.6],[.58,y1+6.78],[.4,y1+6.92],[.2,y1+7.0]],{sides:14});kit.lathe([[.36,y1+7.8],[.3,y1+8.03],[.1,y1+8.14]],{sides:12})
      kit.use('ribbon',.3);kit.prism(star(0,y1+9.75,.95,.36).slice(0,-1),-.09,.09,.04,undefined,true)
    })
    // A round stair turret in the right shoulder of the tower, with a bell cap.
    turret(lx+r*.98,lz+r*.62,1.45,18,35.5,{seed:3,corbel:true})
  }

  // A round turret with a bell-shaped cap of copper.
  function turret(x,z,r,y0,y1,{seed=1,corbel=false,cap:high=r*3.1}={}){
    kit.place([x,0,z],0,()=>{
      const roll=dice(seed*77)
      if(corbel){kit.use('trim');kit.lathe([[.1,y0-r*2.3],[.25,y0-r*2.1],[r*.45,y0-r*1.5],[r*.5,y0-r*1.35],[r*.75,y0-r*.8],[r*.8,y0-r*.62],[r*1.02,y0-r*.2],[r*1.05,y0]],{sides:28})}
      kit.drum(r,g=>{
        const o=[];for(let i=0;i<4;i++){const y=mix(y0,y1,.18+i*.21),a=-.5+((i*.53+seed*.31)%1)*1.1;o.push({...opening(a*r,y,.2,y+.95),rim:.22})}
        for(const a of [-1.15,-.38,.38,1.15])o.push({...opening(a*r,y1-1.85,.24,y1-.75),rim:.2,top2:true})
        wall(g,{x0:-r*2,x1:r*2,y0,y1,openings:o,seed:seed*31,course:[.24,.38],length:[.34,.7],proud:.025,bevel:.025,core:.06})
        for(const [i,t] of o.entries()){dressing(g,t,{width:.2,course:.36,wedge:.2,proud:.06,back:-.15,seed:seed*41+i,key:false});g.use('trim');frameWork(g,t,[[-.04,-.3],[-.04,-.2],[0,.05]],{n:12});glazing(g,{...t,half:t.half},-.22,{lead:0,seed:i});g.use('lead');bar(g,[[t.x,t.foot],[t.x,t.top]],.045,.05,-.2)
          const a=t.x/r;if(Math.abs(a)<1.3)glow(x+Math.sin(a)*(r+.1),t.foot+.6,z+Math.cos(a)*(r+.1),1,.5)}
      })
      for(const y of [mix(y0,y1,.42),y1-2.3]){kit.use('trim');kit.lathe([[r,y],[r+.1,y+.03],[r+.17,y+.14],[r+.17,y+.24],[r+.02,y+.36]],{sides:40});coat(kit,60,4,(u,v)=>[Math.sin(u*TAU)*(r+.19*(1-v)),y+.24+.1*v,Math.cos(u*TAU)*(r+.19*(1-v))],(u,v)=>.13*swell(v*3+.05)*(1+.4*noise(u*9,y)),{round:true,up:1})}
      kit.use('trim');kit.lathe([[r,y1-.25],[r+.12,y1-.2],[r+.2,y1],[r+.36,y1+.1],[r+.4,y1+.3],[r+.1,y1+.32]],{sides:40})
      // Bell: swings out at the eave, full in the middle, thin at the top.
      const bell=t=>[(r+.52)*(1-smooth(0,.16,t)*.2)*(1-t)**.62*(1-.38*smooth(.52,.9,t))+.06,y1+.3+high*(t**1.02)],n=26
      kit.use('copper',roll.in(-.3,.3));kit.lathe(Array.from({length:n+1},(_,i)=>bell(i/n*.985)),{sides:40})
      for(let i=0;i<16;i++){const a=i/16*TAU;if(Math.cos(a)<-.3)continue;kit.use('copper',.3);kit.rod(Array.from({length:n+1},(_,j)=>{const [q,y]=bell(j/n*.98);return [Math.sin(a)*(q+.02),y,Math.cos(a)*(q+.02)]}),.035,{sides:4})}
      coat(kit,clamp(r*TAU/.09,40,120),clamp(high/.08,30,70),(u,v)=>{const [q,y]=bell(v*.93),a=u*TAU;return [Math.sin(a)*q,y,Math.cos(a)*q]},(u,v)=>{
        const a=u*TAU,f=.42+fbm(Math.sin(a)*2.2+seed*3,Math.cos(a)*2.2,v*3.1+.5,3)*1.2-v*.35+.35*smooth(.28,.05,v);return f<=0?f*.2:.24*swell(f/.4)*swell((v+.01)/.09)*smooth(1,.9,v)},{round:true,up:.3})
      const [,top]=bell(.985);kit.use('copper',.4);kit.lathe([[.14,top-.1],[.2,top+.05],[.07,top+.2],[.06,top+.55],[.17,top+.7],[.17,top+.85],[.05,top+1.0],[.025,top+1.7],[0,top+1.75]],{sides:10})
      for(let i=0;i<20;i++){const a=i/20*TAU,b=(i+1)/20*TAU,q=r+.54;if(Math.cos(a)>-.2)icicles(kit,[Math.sin(a)*q,y1+.32,Math.cos(a)*q],[Math.sin(b)*q,y1+.32,Math.cos(b)*q],{long:.55,step:.13,seed:seed+i*2.3,share:.4})}
    })
  }

  // ---- the Clock Tower: square, a dark blue dial, a steep roof between four small caps.
  function clockHouse(){
    const {foot:f,half:h,turn}=clockTower,top=31.6
    kit.place([cx,0,cz],turn,()=>{
      for(let i=0;i<4;i++){
        const a=i*TAU/4;if(Math.cos(a+turn)<-.3)continue
        kit.place([Math.sin(a)*h,0,Math.cos(a)*h],a,g=>{
          const s=h*2,o=[],dial=i===0||i===1?{...opening(0,0,2.42,26.4,'circle'),rim:.5}:null
          if(dial)o.push(dial)
          for(const x of [-1.9,0,1.9])o.push({...opening(x,19.4,.52,21.7),rim:.3})
          o.push({...opening(-1.6,14.6,.42,16.2),rim:.28},{...opening(1.6,14.6,.42,16.2),rim:.28})
          wall(g,{x0:-h,x1:h,y0:f-3,y1:top-.3,openings:o,seed:1200+i,course:[.25,.46],length:[.42,1.1],proud:.03,bevel:.03,core:.07})
          for(const [j,t] of o.entries()){
            dressing(g,t,{width:t===dial?.5:.3,course:.45,wedge:t===dial?.55:.28,proud:.08,back:-.2,seed:1210+i*9+j})
            if(t===dial){
              g.use('trim');frameWork(g,t,[[-.16,-.3],[-.14,-.12],[-.08,-.02],[-.1,.04],[0,.12]],{n:48})
              g.use('dial');g.net(48,3,(u,v)=>{const q=-u*TAU,r=(1-v)*2.3;return [Math.cos(q)*r,26.4+Math.sin(q)*r,-.25]},{round:true,flip:false})
              g.use('ribbon',.2);for(const r of [2.2,1.62])bar(g,ring(0,26.4,r,56),.055,.04,-.25,{closed:true})
              for(let m=0;m<60;m++){const q=m/60*TAU,c=Math.cos(q),d=Math.sin(q),big=m%5===0,[p,e]=big?[1.68,2.14]:[2.05,2.15];bar(g,[[c*p,26.4+d*p],[c*e,26.4+d*e]],m%15===0?.17:big?.11:.035,.04,-.25)}
              bar(g,star(0,26.4,.95,.36),.05,.035,-.25,{closed:true})
              if(!i){const y=26.4,p=[cx+Math.sin(turn)*(h-.18),y,cz+Math.cos(turn)*(h-.18)];clock.at=p;clock.radius=2.2;clock.normal=[Math.sin(turn),0,Math.cos(turn)]}
              const w=turn+a;for(const [dx,dy] of [[-2.9,-2.9],[2.9,-2.9]])glow(cx+Math.sin(w)*(h+.6)+Math.cos(w)*dx,26.4+dy,cz+Math.cos(w)*(h+.6)-Math.sin(w)*dx,1.6,.2,'lantern')
              for(const s of [-1,1])g.place([s*2.9,23.5,.45],0,l=>lanternBody(l,-.3,{size:1.5}))
              g.use('iron');for(const s of [-1,1])g.box(s*2.9-.04,23.72+.1,-.02,s*2.9+.04,23.95,.5,.01)
            }else{
              g.use('trim');frameWork(g,t,[[-.08,-.5],[-.08,-.3],[-.03,-.2],[-.04,-.08],[0,.07]],{n:16});glazing(g,{...t,half:t.half-.05,top:t.top-.05},-.38,{pane:.28,lead:.03,seed:j});g.use('trim');bar(g,[[t.x,t.foot],[t.x,t.top]],.09,.1,-.36)
              g.box(t.x-t.half-.26,t.foot-.24,-.2,t.x+t.half+.26,t.foot,.22,.05);cap(g,t.x-t.half-.24,-.15,t.x+t.half+.24,.2,t.foot,{thick:.16,seed:j,cell:.1})
              const w=turn+a;glow(cx+Math.sin(w)*(h+.1)+Math.cos(w)*t.x,(t.foot+t.top)/2,cz+Math.cos(w)*(h+.1)-Math.sin(w)*t.x,1.8,.7)
            }
          }
          g.place([-h,0,0],0,z=>quoins(z,f-3,top-.3,{long:1,short:.6,course:.5,proud:.07,seed:1240+i,left:true}));g.place([h,0,0],0,z=>quoins(z,f-3,top-.3,{long:.6,short:1,course:.5,proud:.07,seed:1250+i}))
          corbels(g,-h+.2,h-.2,top-.32,{step:.72,width:.3,height:.55,out:.42,seed:1260+i})
        })
      }
      const plan=q=>[[-q,q],[q,q],[q,-q],[-q,-q]],band=(q,y,s,style='string')=>{kit.use('trim');kit.moulding(profiles[style](s),plan(q),y,{closed:true,joint:1.4,random:dice(y*5|0)});const p=plan(q);ledgeLine(kit,[...p,p[0]],y+s*(style==='string'?1.1:1.2),{depth:s*.95,thick:s*.6,seed:y,gaps:-.1,cell:.14})}
      band(h-.02,18.1,.36);band(h-.02,23.1,.36);band(h-.02,13.2,.36);band(h+.02,top-.4,.62,'cornice')
      // Roof: steep, swinging out at the foot. Four sides with seams and snow.
      const q=h+.6,line=t=>[q*(1-t)*(1-.24*Math.sin(Math.PI*Math.min(1,t*1.05))),top+.3+8.4*t]
      for(let i=0;i<4;i++){const a=i*TAU/4;if(Math.cos(a+turn)<-.3)continue
        kit.place([0,0,0],a,g=>{
          const at=(u,v)=>{const [w,y]=line(v);return [(u*2-1)*w,y,w]}
          for(let c=0;c<14;c++)for(let d=0;d<9;d++){g.use('copper',noise(c*1.7+i*5,d*2.3)*.9);const e=.0015;g.net(1,3,(u,v)=>at((c+u)/14,(d+v)/9*.97))}
          g.use('copper',.4);for(let c=0;c<=14;c++)g.rod(Array.from({length:14},(_,j)=>at(c/14,j/13*.97)),c%14?.035:.09,{sides:c%14?4:8})
          coat(g,110,90,(u,v)=>at(u,v*.95),(u,v)=>{const f=.36+fbm(u*3.2+i*7,v*2.2,.5,4)*1.35-.3*v+.4*smooth(.3,.04,v);return f<=0?f*.2:.3*swell(f/.35)*swell((v+.01)/.05)},{up:.3})
          icicles(g,at(0,0),at(1,0),{long:.8,step:.13,seed:i+60,share:.6})
        })
      }
      const [,peak]=line(1);kit.use('copper',.3);kit.lathe([[.34,peak-.7],[.4,peak-.4],[.18,peak-.2],[.14,peak+.3],[.34,peak+.5],[.36,peak+.75],[.12,peak+1],[.05,peak+2.3],[0,peak+2.4]],{sides:12})
      kit.use('ribbon',.2);kit.prism(star(0,peak+2.7,.5,.2).slice(0,-1),-.06,.06,.02,undefined,true)
      // Small caps on the four corners.
      for(const [x,z] of [[-1,1],[1,1],[1,-1]])kit.place([x*(h+.1),0,z*(h+.1)],0,g=>{g.use('trim');g.lathe([[.62,top+.2],[.62,top+.5],[.5,top+.6],[.48,top+1.9],[.66,top+2],[.68,top+2.2],[.5,top+2.25]],{sides:8});g.use('copper',.1);g.lathe([[.68,top+2.2],[.56,top+2.5],[.5,top+2.9],[.3,top+3.5],[.08,top+4],[.12,top+4.12],[.02,top+4.6]],{sides:12})
        coat(g,28,16,(u,v)=>{const p=[[.68,2.2],[.56,2.5],[.5,2.9],[.3,3.5],[.1,3.95]],t=v*4,i=Math.min(3,Math.floor(t)),q=mix(p[i][0],p[i+1][0],t-i),y=top+mix(p[i][1],p[i+1][1],t-i);return [Math.sin(u*TAU)*q,y,Math.cos(u*TAU)*q]},(u,v)=>{const f=.4+noise(u*7+x,v*3+z,.5)-.4*v;return f<0?f*.1:.15*swell(f/.4)*swell((v+.02)/.12)},{round:true,up:.4})})
      kit.place([0,0,0],0,g=>dormer(g,0,top+1.2,h-.35,{w:1.6,h:1.3,deep:2.5,seed:77}));glow(cx+Math.sin(turn)*(h+.2),top+2,cz+Math.cos(turn)*(h+.2),1.2,.7)
    })
  }

  // ---- the bridge: one wide arch high over the gap, a small arcade over it, lanterns on the parapet.
  function bridge(){
    const a=[cx+Math.cos(clockTower.turn)*clockTower.half-.4,cz-Math.sin(clockTower.turn)*clockTower.half],b=[lx-lantern.radius*.93,lz+1.3],L=Math.hypot(b[0]-a[0],b[1]-a[1]),X=[(b[0]-a[0])/L,0,(b[1]-a[1])/L]
    const deck=26.4,o={...opening(L/2,9,L/2-1.15,18.2),rim:.62}
    kit.place([a[0],0,a[1]],[X,[0,1,0],[-X[2],0,X[0]]],g=>{
      const w=1.6
      g.place([0,0,w],0,k=>{
        const small=[];for(let i=0;i<5;i++)small.push({...opening(mix(1.2,L-1.2,(i+.5)/5),deck+.0,.62,deck+1.35),rim:.26})
        wall(k,{x0:0,x1:L,y0:9,y1:deck+3,openings:[o,...small],seed:1300,course:[.25,.44],length:[.42,1.05],proud:.03,bevel:.03,core:.07})
        dressing(k,o,{width:.62,wedge:.52,course:.5,proud:.09,back:-.4,seed:1301,keyRise:.2});k.use('trim',.1);frameWork(k,o,[[.0,-3.2],[0,-.3],[-.06,-.2],[-.02,-.1],[0,.08]],{n:40})
        k.use('trim',-.2);frameWork(k,o,[[.62,.06],[.62,.2],[.7,.25],[.82,.18],[.86,.04]],{n:40,foot:o.spring})
        for(const [i,t] of small.entries()){dressing(k,t,{width:.24,course:.4,wedge:.26,proud:.07,back:-.3,seed:1310+i});k.use('trim');frameWork(k,t,[[-.06,-.5],[-.06,-.3],[0,.06]],{n:16});glazing(k,{...t,half:t.half-.03},-.36,{pane:.28,lead:.03,seed:i});bar(k.use('trim'),[[t.x,t.foot],[t.x,t.top]],.09,.1,-.34)
          const p=[a[0]+X[0]*t.x-X[2]*(w+.1),deck+.9,a[1]+X[2]*t.x+X[0]*(w+.1)];glow(...p,1.6,.8)}
        k.use('trim');k.moulding(profiles.string(.34),[[0,0],[L,0]],deck-.55,{joint:1.2,random:dice(5)});ledgeLine(k,[[0,0],[L,0]],deck-.2,{depth:.32,thick:.2,seed:3,gaps:-.4,cell:.12})
        corbels(k,.2,L-.2,deck+2.9,{step:.6,width:.24,height:.4,out:.3,seed:8});k.moulding(profiles.cornice(.36),[[0,0],[L,0]],deck+2.86,{joint:1.2,random:dice(6)})
        icicles(k,[0,deck-.5,.3],[L,deck-.5,.3],{long:.9,step:.14,seed:8,share:.5});
        slope(k,[0,deck+3.25,.3],[L,0,0],[0,1.9,-w-.3],{seed:9,snow:.9,thick:.32,over:.2,ice:.7,seams:.8,left:0,rightEnd:0})
      })
      g.use('rubble',-.5);g.poly([[0,deck+2,-w],[L,deck+2,-w],[L,deck+3,-w],[0,deck+3,-w]])
    })
  }

  // ---- walls round the foot of the towers, round turrets, a house on the left.
  function walls(){
    const curtain=(p,q,y0,y1,seed,teeth=true)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]),X=[(q[0]-p[0])/L,0,(q[1]-p[1])/L]
      kit.place([p[0],0,p[1]],[X,[0,1,0],[-X[2],0,X[0]]],g=>{
        const o=[];for(let x=3;x<L-2;x+=5.2)o.push({...opening(x,y1-3.6,.3,y1-2.2),rim:.24})
        wall(g,{x0:0,x1:L,y0,y1,openings:o,seed,course:[.25,.46],length:[.42,1.15],proud:.035,bevel:.03,core:.07,age:1.4})
        for(const [i,t] of o.entries()){dressing(g,t,{width:.24,course:.4,wedge:.24,proud:.06,back:-.2,seed:seed+i,key:false});g.use('trim');frameWork(g,t,[[-.04,-.4],[-.04,-.2],[0,.05]],{n:12});glazing(g,t,-.3,{lead:.03,pane:.25,seed:i});glow(p[0]+X[0]*t.x-X[2]*.1,t.foot+.9,p[1]+X[2]*t.x+X[0]*.1,1.1,.5)}
        corbels(g,.1,L-.1,y1,{step:.7,width:.28,height:.45,out:.34,seed});g.use('trim');g.moulding([[0,0],[.36,.0],[.42,.08],[.42,.24],[.3,.3],[0,.32]],[[0,0],[L,0]],y1,{joint:1.3,random:dice(seed)})
        if(!teeth)return
        const n=Math.round(L/2.1);for(let i=0;i<n;i++){const x=(i+.5)*L/n;pile(g,x,.12,1.15,.5,y1+.3,y1+1.7,{seed:seed+i*3,course:[.4,.5],bevel:.03});g.use('trim',noise(i,seed)*.8);g.box(x-.66,y1+1.7,-.2,x+.66,y1+1.88,.44,.04);cap(g,x-.64,-.18,x+.64,.42,y1+1.88,{thick:.3,seed:i+seed,cell:.08})
          pile(g,x+L/n/2,.12,L/n-1.1,.4,y1+.3,y1+.85,{seed:seed+i*3+1,course:[.4,.6],bevel:.03});cap(g,x+.6,-.1,x+L/n-.6,.34,y1+.85,{thick:.26,seed:i+seed+.5,cell:.08})}
      })}
    curtain([-44,-86],[-26,-92],8,17.4,1400);curtain([-26,-92],[-10.5,-100],8,17.4,1420);curtain([lx+4,lz+5],[40,-104],8,20,1440)
    curtain([-3.4,-99],[8.4,-106],8,16.4,1460)
    turret(-26.2,-91.6,2.7,8,24.5,{seed:5,cap:7.6});turret(31.5,-101,2.2,8,29.5,{seed:8,cap:6.6})
    house()
  }
  function house(){ // a steep roofed house behind the wall, its gable towards us
    const x=-39.5,z=-101,w=5,y1=22,peak=31,d=16
    kit.place([x,0,z],.28,g=>{
      const o=[];for(const a of [-2.7,0,2.7]){o.push({...opening(a,17.7,.62,19.9),rim:.3})};o.push({...opening(-1.2,23.2,.5,24.8),rim:.28},{...opening(1.2,23.2,.5,24.8),rim:.28},{...opening(0,0,.55,27.6,'circle'),rim:.28})
      const steps=7,sh=(peak+.6-y1)/steps,edge=y=>y<y1?w:(w+.6)*(1-Math.floor((y-y1+.02)/sh)/(steps+.5)),limit=(a,b)=>{const m=edge((a+b)/2);return [-m,m]}
      wall(g,{x0:-w,x1:w,y0:8,y1:y1,openings:o,seed:1500,course:[.25,.44],length:[.42,1.05],proud:.03,bevel:.03,core:.07})
      for(let s=0;s<steps;s++){wall(g,{limit,y0:y1+s*sh,y1:y1+(s+1)*sh,openings:o,seed:1510+s,course:[.25,.42],length:[.4,.95],proud:.03,bevel:.03,core:.07})
        const m=edge(y1+s*sh+.05),q=s?edge(y1+(s-1)*sh+.05):w+.2
        for(const k of [-1,1]){g.use('trim',noise(s,k)*.6);g.box(Math.min(k*m,k*q)-.08,y1+s*sh-.02,-.8,Math.max(k*m,k*q)+.08,y1+s*sh+.16,.12,.04);cap(g,Math.min(k*m,k*q)-.06,-.78,Math.max(k*m,k*q)+.06,.1,y1+s*sh+.16,{thick:.3,seed:s+k*4,cell:.08});g.use('limestone',noise(s,k*3)*.6);const p=[[k*m,y1+s*sh,-.75],[k*m,y1+s*sh,0],[k*m,y1+(s+1)*sh,0],[k*m,y1+(s+1)*sh,-.75]];g.poly(k>0?p.reverse():p)}}
      const m=edge(peak);g.use('trim');g.box(-m-.12,peak+.58,-.8,m+.12,peak+.76,.12,.04);cap(g,-m-.1,-.78,m+.1,.1,peak+.76,{thick:.32,seed:4,cell:.08})
      for(const [j,t] of o.entries()){dressing(g,t,{width:.28,course:.42,wedge:.28,proud:.08,back:-.2,seed:1530+j});g.use('trim');frameWork(g,t,[[-.06,-.45],[-.06,-.25],[0,.07]],{n:t.head==='circle'?28:16});glazing(g,{...t,half:t.half-.03},-.34,{pane:.28,lead:.03,seed:j});if(t.head!=='circle')bar(g.use('trim'),[[t.x,t.foot],[t.x,t.top]],.09,.1,-.32)
        glow(x+Math.cos(.28)*t.x+Math.sin(.28)*.1,t.head==='circle'?t.spring:(t.foot+t.top)/2,z-Math.sin(.28)*t.x+Math.cos(.28)*.1,2,.8)}
      // The right slope is seen from the courtyard, the side wall under it.
      g.place([w,0,0],Math.PI/2,k=>{const q=[];for(let i=0;i<4;i++)q.push({...opening(2+i*3.4,17.7,.55,19.7),rim:.28});wall(k,{x0:0,x1:d,y0:8,y1,openings:q,seed:1550,course:[.25,.44],length:[.42,1.05],proud:.03,bevel:.03,core:.07});for(const [j,t] of q.entries()){dressing(k,t,{width:.28,course:.42,wedge:.28,proud:.08,back:-.2,seed:1560+j});glazing(k,t,-.3,{pane:.28,lead:.03,seed:j})}
        slope(k,[.5,y1-.1,.35],[d-.5,0,0],[0,peak-y1,-w-.35],{seed:15,snow:.8,thick:.3,over:.2,ice:.8,seams:.8,left:0,butt:.1,heap:-.4});for(const s of [4,9])dormer(k,s,y1+1.2,-.7,{w:1.7,h:1.5,deep:2.5,seed:90+s})})
      chimney(g,-1.4,peak-3,-5,peak+2.6,{w:1.6,d:1,pots:3,seed:16});chimney(g,.8,peak-3,-12,peak+2.4,{w:1.6,d:1,pots:3,seed:17})
      g.place([-w,0,-d],-Math.PI/2,k=>slope(k,[0,y1-.1,.35],[d-.5,0,0],[0,peak-y1,-w-.35],{seed:17,snow:.8,thick:.3,over:.2,ice:.8,seams:.8,rightEnd:0,butt:.1,heap:-.4}))
    })
  }
}
