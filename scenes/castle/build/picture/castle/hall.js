// The great hall on the right: five tall windows with star tracery, stepped gables, a porch.
import {Kit,clamp,dice,mix,noise} from './kit.js'
import {hall} from './plan.js'
import {bar,chord,corbels,column,dressing,frameWork,glazing,opening,pile,profiles,quoins,ring,star,sun,tracery,wall} from './masonry.js'
import {cap,coat,drape,icicles,ledge,ledgeLine,swell} from './snow.js'
import {chimney,dormer,slope} from './roof.js'
import {climber,door,wallLantern} from './things.js'

export function greatHall(lamps){
  const kit=new Kit(.0135),{length:L,width:W,eaves:E,ridge:R,turn}=hall
  const far=[hall.corner[0]-Math.sin(turn)*L,0,hall.corner[1]-Math.cos(turn)*L],a=turn-Math.PI/2
  // Here x runs from the far end to the corner near us, z out of the long wall into the courtyard.
  const world=(x,y,z)=>[far[0]+Math.cos(a)*x+Math.sin(a)*z,y,far[2]-Math.sin(a)*x+Math.cos(a)*z]
  const lamp=(x,y,z,kind,power,radius,colour=[1,.62,.27])=>lamps.push({at:world(x,y,z),colour,power,radius,kind,plate:'middle'})
  kit.place(far,a,k=>{
    const middles=[3,6,9,12,15].map(x=>x+.35),windows=middles.map(x=>opening(x,2.35,.88,6.35)),porch=19.1
    // The long wall.
    wall(k,{x0:0,x1:L,y0:.5,y1:E-.35,openings:windows.map(o=>({...o,rim:.34})),seed:11})
    wall(k,{x0:0,x1:L,y0:-.2,y1:.5,seed:12,course:[.34,.36],length:[.6,1.2],lift:()=>.14,skin:'limestone',age:1.6})
    k.use('trim');k.moulding([[.17,0],[.17,.05],[.1,.14],[.02,.17],[0,.17]],[[0,0],[L,0]],.5,{joint:1.1,random:dice(3)})
    ledgeLine(k,[[0,0],[L,0]],.62,{depth:.16,thick:.07,seed:4,gaps:.45})
    // A course under the sills and one high up turn the corner to the gable.
    k.use('trim');k.moulding(profiles.string(.13),[[0,0],[L,0]],2.0,{joint:1.1,random:dice(40)});ledgeLine(k,[[0,0],[L,0]],2.14,{depth:.12,thick:.06,seed:40,gaps:.35})
    k.use('trim');k.moulding(profiles.string(.13),[[17.1,0],[L,0]],6.75,{joint:1.1,random:dice(43)});ledgeLine(k,[[17.2,0],[L,0]],6.89,{depth:.12,thick:.07,seed:43,gaps:.1})
    windows.forEach((o,i)=>{
      dressing(k,o,{width:.3,seed:20+i,proud:.045,back:-.1})
      k.use('trim',.15);frameWork(k,o,[[-.16,-.3],[-.16,-.25],[-.12,-.22],[-.1,-.18],[-.125,-.15],[-.11,-.115],[-.07,-.1],[-.05,-.05],[-.02,-.02],[0,.046]],{n:40})
      const inner={...o,half:o.half-.14,top:o.spring+o.half-.14}
      tracery(k,inner,-.29,{width:.1,depth:.12})
      glazing(k,inner,-.27,{pane:.19,lead:.017,seed:40+i})
      // A hood moulding and the sill with its snow.
      k.use('trim',-.2);frameWork(k,o,[[.3,.04],[.3,.12],[.34,.15],[.4,.12],[.44,.04]],{n:40,foot:o.spring-.25})
      k.slab([[-.3,o.foot+.04],[-.3,o.foot-.16],[.1,o.foot-.16],[.16,o.foot-.12],[.16,o.foot-.04]],o.x-o.half-.22,o.x+o.half+.22)
      ledge(k,[[o.x-o.half+.02,o.foot,-.24],[o.x+o.half-.02,o.foot,-.24]],[[0,0,1],[0,0,1]],{depth:.38,thick:.13,seed:60+i,gaps:-.2})
      icicles(k,[o.x-o.half-.1,o.foot-.14,.15],[o.x+o.half+.1,o.foot-.14,.15],{long:.28,seed:70+i,share:.45})
      // Snow on the hood.
      const n=14,arc=t=>{const q=Math.PI*(.2+.6*t);return [Math.cos(Math.PI-q),Math.sin(q)]}
      ledge(k,Array.from({length:n+1},(_,j)=>{const [p,q]=arc(j/n);return [o.x+p*(o.half+.43),o.spring+q*(o.half+.43),.02]}),Array(n+1).fill([0,0,1]),{depth:.11,thick:.06,seed:80+i,gaps:.25,over:.01})
      lamp(o.x,mix(o.foot,o.top,.5),-.1,'window',5,1.9)
    })
    // Flat buttresses between the windows, each with two set-offs.
    for(const [i,x] of [1.85,4.85,7.85,10.85,13.85,16.85].entries()){
      const steps=[[0,3.1,.42,.8],[3.1,6.3,.32,.72],[6.3,E-.35,.2,.64]]
      for(const [n,[y0,y1,d,w]] of steps.entries()){
        pile(k,x,d/2,w,d,y0?y0-.02:-.2,y1-.1,{seed:100+i*7+n})
        k.use('trim',.1);const up=n<2?steps[n+1][2]:.05
        k.slab([[0,y1-.12],[d+.05,y1-.12],[d+.05,y1-.05],[up,y1+.2],[0,y1+.2]],x-w/2-.04,x+w/2+.04)
        drape(k,x-w/2-.03,x+w/2+.03,y1-.05,d+.05,y1+.2,up,{thick:.12,seed:130+i*3+n})
        icicles(k,[x-w/2,y1-.1,d+.05],[x+w/2,y1-.1,d+.05],{long:.3,seed:150+i*3+n,share:.4})
      }
    }
    // Cornice on corbels, gutter, roof.
    corbels(k,.2,L-.2,E-.12,{step:.46,seed:5,out:.24,height:.3})
    k.use('trim');k.moulding(profiles.cornice(.3),[[0,.02],[L,.02]],E-.14,{joint:1.2,random:dice(6)})
    k.use('copper',-.5);k.sweep([[0,.0],[.02,-.09],[.09,-.14],[.17,-.1],[.19,.01],[.165,.01],[.15,-.07],[.09,-.11],[.04,-.07],[.03,0]].reverse(),[{o:[.35,E+.24,.3],a:[0,0,1],b:[0,1,0]},{o:[L-.35,E+.24,.3],a:[0,0,1],b:[0,1,0]}])
    const run=W/2+.4,rise=R-E-.2,z0=.4
    slope(k,[.45,E+.2,z0],[L-.9,0,0],[0,rise,-run],{seed:7,snow:.78,butt:.16,heap:-.45,thick:.21,over:.16,ice:.75,seams:.6,left:0,rightEnd:0,marks:[[4.15,2.3,1.05],[8.65,2.3,1.05],[13.15,2.3,1.05],[1.75,6.4,1.0],[15.95,6.2,1.15]]})
    k.use('dark');k.poly([[L-.45,E,-W-.3],[.45,E,-W-.3],[.45,R-.1,-W/2],[L-.45,R-.1,-W/2]])
    // Ridge: a copper roll with small spikes under snow.
    k.use('copper',.3);k.rod([[.4,R+.02,-W/2],[L-.4,R+.02,-W/2]],.075,{sides:8})
    for(let x=.9;x<L-.8;x+=.42){k.use('copper',.1);k.box(x-.018,R+.02,-W/2-.018,x+.018,R+.34,-W/2+.018);k.place([x,R+.38,-W/2],0,q=>q.lathe([[0,-.07],[.045,0],[0,.09]],{sides:4}))}
    k.box(.8,R+.2,-W/2-.012,L-.8,R+.23,-W/2+.012)
    ledge(k,[[.45,R+.05,-W/2-.07],[L-.45,R+.05,-W/2-.07]],[[0,0,1],[0,0,1]],{depth:.2,thick:.12,seed:8,gaps:.1})
    for(const [i,x] of [4.6,9.1,13.6].entries()){dormer(k,x,E+1.35,-.62,{seed:200+i*11,w:1.25,h:1.2,deep:2.3});lamp(x,E+2,-.5,'window',1.1,.9)}
    chimney(k,2.2,R-2.2,-W/2+1.2,R+1.3,{w:1.15,d:.75,seed:31});chimney(k,16.4,R-2.4,-W/2+1.3,R+1.5,{w:1.3,d:.75,pots:3,seed:33})
    // Gables with steps at both ends.
    gable(k,L,true);gable(k,.75,false)
    k.place([L,0,0],0,q=>quoins(q,.5,E-.35,{seed:9}))
    // A stepped buttress stands across the corner and ends in a small pinnacle.
    k.place([L,0,0],Math.PI/4,q=>{
      for(const [n,[y0,y1,d]] of [[-.3,2.95,1.0],[2.95,6.1,.74],[6.1,E+.9,.5]].entries()){
        pile(q,0,d/2-.3,.78-n*.05,d+.6,y0,y1-.1,{seed:500+n})
        const up=n<2?d-.26:.1
        q.use('trim',.1);q.slab([[-.2,y1-.12],[d+.06,y1-.12],[d+.06,y1-.04],[up,y1+.24],[-.2,y1+.24]],-.42+n*.025,.42-n*.025)
        drape(q,-.41,.41,y1-.04,d+.06,y1+.24,up,{thick:.13,seed:510+n})
        icicles(q,[-.36,y1-.1,d+.06],[.36,y1-.1,d+.06],{long:.34,seed:520+n,share:.5})
      }
      const y=E+1.0;q.use('trim');q.place([0,0,.12],0,p=>{p.box(-.27,y,-.27,.27,y+.7,.27,.03,'b');p.box(-.33,y+.7,-.33,.33,y+.8,.33,.03);p.lathe([[.36,y+.8],[.05,y+1.9],[.11,y+1.96],[.12,y+2.06],[.07,y+2.12],[0,y+2.26]],{sides:8});p.use('snow');p.lathe([[.375,y+.81],[.36,y+.92],[.2,y+1.38],[.1,y+1.66]],{sides:14})})
    })
    porchOf(k,porch)
    lamp(L/2,4,-W/2,'inside',14,9)
  })
  function gable(k,x,near){
    const steps=6,half=W/2+.62,sw=half/(steps+.55),sh=(R-E+.75)/steps
    // The face towards us; the wall is .75 thick and stands above the roof.
    k.place([x,0,0],Math.PI/2,g=>{
      const middle=W/2,edge=y=>y<E+.05?half:Math.max(sw*.68,half-sw*(1+Math.floor((y-E-.05)/sh))),o=[]
      if(near)o.push({...opening(middle,0,1.42,8.7,'circle'),rim:.36},{...opening(middle-1.7,2.6,.5,5.3),rim:.26},{...opening(middle,2.6,.5,5.7),rim:.26},{...opening(middle+1.7,2.6,.5,5.3),rim:.26},{...opening(middle,11.7,.34,12.5),rim:.2})
      const y1=E+.05+sh*steps
      if(near){
        wall(g,{x0:0,x1:W,y0:-.2,y1:E,openings:o,seed:301})
        for(let s=0;s<steps;s++)wall(g,{x0:middle-edge(E+.1+sh*s),x1:middle+edge(E+.1+sh*s),y0:E+sh*s+(s?.05:0),y1:E+.05+sh*(s+1),openings:o,seed:310+s})
        g.use('trim');g.moulding(profiles.string(.13),[[.0,0],[W,0]],2.0,{joint:1.1,random:dice(41)});ledgeLine(g,[[0,0],[W,0]],2.14,{depth:.12,thick:.07,seed:41,gaps:.2})
        g.use('trim');g.moulding(profiles.string(.13),[[.0,0],[W,0]],6.75,{joint:1.1,random:dice(42)});ledgeLine(g,[[0,0],[W,0]],6.89,{depth:.12,thick:.07,seed:42,gaps:.2})
        // The round window stands in a wide blind arch; two small niches with carved stars above.
        const bow=opening(middle,6.95,2.1,8.7);dressing(g,bow,{width:.27,seed:360,proud:.13,wedge:.3,keyRise:.12})
        g.use('trim',-.2);frameWork(g,bow,[[-.09,.0],[-.09,.05],[-.04,.1],[0,.14]],{n:52});frameWork(g,bow,[[.27,.12],[.27,.19],[.32,.22],[.38,.15],[.4,.02]],{n:52,foot:8.5})
        for(const s of [-1,1]){g.use('trim',s*.2);g.box(middle+s*2.24-.23,6.93,0,middle+s*2.24+.23,7.12,.19,.025);g.box(middle+s*2.24-.23,8.5,0,middle+s*2.24+.23,8.68,.2,.03)}
        ledge(g,Array.from({length:25},(_,j)=>{const t=Math.PI*(.86-.72*j/24);return [middle+Math.cos(t)*2.48,8.7+Math.sin(t)*2.48,.01]}),Array(25).fill([0,0,1]),{depth:.17,thick:.09,seed:361,gaps:.15,over:.015})
        for(const s of [-1,1]){
          const q=opening(middle+s*1.3,11.25,.27,11.95)
          dressing(g,q,{width:.18,seed:365+s,proud:.05,wedge:.17,course:.24,keyRise:.04});g.use('limestone',-.5);g.poly([[q.x-.3,q.foot,-.03+.045],[q.x+.3,q.foot,.015],[q.x+.3,q.top+.02,.015],[q.x-.3,q.top+.02,.015]]);g.use('trim');sun(g,q.x,q.spring-.12,.2,.015,.035,.045)
          g.box(q.x-.42,q.foot-.13,0,q.x+.42,q.foot,.17,.02);cap(g,q.x-.4,.02,q.x+.4,.16,q.foot,{thick:.1,seed:367+s})}
        climber(g,1.15,{height:9.6,spread:.8,seed:7,avoid:[...o,{...bow,half:2.35}],left:.35,right:3.4,z:.03,thick:.05})
        climber(g,W-2.2,{height:6.2,spread:1,seed:12,avoid:o,right:W,z:.03})
        for(const [i,w] of o.entries()){
          dressing(g,w,{width:i?.24:.34,seed:320+i,proud:.045,wedge:i?.2:.27})
          g.use('trim',.1);frameWork(g,w,[[-.13,-.28],[-.13,-.22],[-.09,-.18],[-.11,-.14],[-.06,-.1],[-.03,-.04],[0,.045]],{n:i?24:56})
          const inner={...w,half:w.half-.11,top:w.top-.11}
          glazing(g,inner,-.26,{pane:.17,lead:.016,seed:330+i})
          g.use('trim')
          if(!i){sun(g,w.x,w.spring,inner.half*.98,-.28,.09,.12);bar(g,ring(w.x,w.spring,inner.half*.5,32),.06,.1,-.28,{closed:true})}
          else if(i<4){bar(g,[[w.x,w.foot],[w.x,w.spring]],.08,.1,-.28);bar(g,ring(w.x,w.spring+.08,.2,18),.06,.1,-.28,{closed:true})}
          if(i)ledge(g,[[w.x-w.half,w.foot,-.2],[w.x+w.half,w.foot,-.2]],[[0,0,1],[0,0,1]],{depth:.28,thick:.09,seed:340+i,gaps:-.4})
          lamps.push({at:world(x+.1,w.head==='circle'?w.spring:mix(w.foot,w.top,.5),-w.x),colour:[1,.62,.27],power:i?1.4:3.4,radius:i?1:1.6,kind:'window',plate:'middle'})
        }
      }
      for(let s=0;s<=steps;s++){
        // Every step has a coping, a cushion of snow and shows its thickness.
        const y=E+.05+sh*s,w=s<steps?edge(y+.02):sw*.68,out=s?edge(y-.02):half+.22
        if(s<steps){g.use('limestone',-.1);for(const q of [-1,1])for(let c=0;c<3;c++){const h=sh/3;g.use('limestone',noise(s*3.1+c,q*2+x)*.9);if(near)continue;const p=[[middle+q*w,y+h*c+.005,-.75],[middle+q*w,y+h*c+.005,.0],[middle+q*w,y+h*(c+1)-.005,.0],[middle+q*w,y+h*(c+1)-.005,-.75]];g.poly(q>0?p.reverse():p)}
          if(near){g.place([middle-w,0,-.75],-Math.PI/2,z=>wall(z,{x0:0,x1:.75,y0:y,y1:y+sh,seed:370+s,length:[.3,.5]}));g.place([middle+w,0,0],Math.PI/2,z=>wall(z,{x0:0,x1:.75,y0:y,y1:y+sh,seed:380+s,length:[.3,.5]}))}
          g.use('limestone');g.poly([[middle+w,y,-.75],[middle-w,y,-.75],[middle-w,y+sh,-.75],[middle+w,y+sh,-.75]])}
        for(const q of s===steps?[0]:[-1,1]){
          const a=q?Math.min(q*w,q*out):-w-.07,b=q?Math.max(q*w,q*out):w+.07
          g.use('trim',noise(s+q,x)*.8);g.box(middle+a-(q<0?.06:0),y-.02,-.82,middle+b+(q>0?.06:0),y+.1,.08,.025)
          cap(g,middle+a-(q<0?.05:-.01),-.8,middle+b+(q>0?.05:-.01),.06,y+.1,{thick:.17,seed:s*2.3+q+x,over:.02})
          icicles(g,[middle+a,y,.08],[middle+b,y,.08],{long:.25,seed:350+s*3+q,share:.35})
        }
      }
      // A stone star on the top.
      const top=E+.05+sh*steps+.2
      if(near){pile(g,middle,-.37,.3,.3,top,top+.45,{seed:5,course:[.2,.25]});g.use('trim');g.prism(star(middle,top+.95,.42,.2).slice(0,-1),-.44,-.3,.02,undefined,true);cap(g,middle-.15,-.52,middle+.15,-.22,top+.45,{thick:.08,seed:3})}
    })
  }
  // A small porch with its own stepped gable, double door and lanterns.
  function porchOf(k,x){
    const w=1.42,d=.95,h=3.45,pitch=1.1,peak=h+w*pitch
    k.place([x-.1,0,d],0,g=>{
      const o={...opening(0,.36,.92,2.45),rim:.3}
      const limit=(a,b)=>{const m=b<=h?w:clamp((peak-(a+b)/2)/pitch,.06,w);return [-m,m]}
      wall(g,{x0:-w,x1:w,y0:-.2,y1:peak-.06,limit,openings:[o],seed:401,length:[.25,.65]})
      g.place([w,0,0],Math.PI/2,q=>wall(q,{x0:0,x1:d,y0:-.2,y1:h,seed:408,length:[.25,.6]}));g.place([-w,0,-d],-Math.PI/2,q=>wall(q,{x0:0,x1:d,y0:-.2,y1:h,seed:409,length:[.25,.6]}))
      g.use('trim',-.4);g.box(-1,.28,-d,1,.36,.03,.012)
      dressing(g,o,{width:.3,seed:402,proud:.05})
      g.use('trim');frameWork(g,o,[[-.3,-.75],[-.3,-.52],[-.24,-.5],[-.22,-.44],[-.25,-.4],[-.2,-.34],[-.15,-.32],[-.15,-.24],[-.1,-.22],[-.08,-.16],[-.11,-.12],[-.05,-.06],[0,.05]],{n:36})
      door(g,{...o,half:.63,top:o.spring+.63},-.7)
      for(const s of [-1,1]){
        wallLantern(g,s*1.23,2.35,.03,{seed:s+3});lamps.push({at:world(x-.1+s*1.23,2.3,d+.3),colour:[1,.6,.25],power:2.2,radius:.16,kind:'lantern',plate:'middle'})
      }
      // A steep little roof under one blanket of snow, a moulded edge, a carved star over the arch.
      const e=.15,f=.24,low=h-e*pitch,up=[w+e,(w+e)*pitch,0],o2={seams:.42,snow:.98,thick:.17,over:.08,ice:.34,sheet:1.2,butt:.1,heap:.5}
      slope(g,[-w-e,low,-d],[0,0,d+f],up,{...o2,left:0,seed:421});slope(g,[w+e,low,f],[0,0,-d-f],[-up[0],up[1],0],{...o2,rightEnd:0,seed:425,over:.04,heap:-.55})
      g.use('trim',.1);bar(g,[[-w-e+.05,low-.06],[0,peak-.11],[w+e-.05,low-.06]],.2,.16,f-.2);bar(g,[[-w-.02,low+.02],[0,peak-.3],[w+.02,low+.02]],.1,.1,.0)
      for(const s of [-1,1]){g.use('trim',s*.4);g.slab([[-.3,h-.34],[.05,h-.34],[.16,h-.2],[.2,h-.02],[-.3,h-.02]],s*(w+.03)-.13,s*(w+.03)+.13)}
      g.use('trim',.2);bar(g,ring(0,4.13,.3,30),.07,.09,0,{closed:true});sun(g,0,4.13,.265,0,.04,.07)
      g.place([0,0,f-.1],0,q=>{q.use('trim');q.lathe([[.09,peak-.05],[.09,peak+.14],[.13,peak+.18],[.13,peak+.22],[.05,peak+.26],[.045,peak+.34]],{sides:10});q.prism(star(0,peak+.52,.21,.095).slice(0,-1),-.045,.045,.012,undefined,true)})
      // Three steps.
      for(let i=0;i<3;i++){for(let c=0;c<3;c++){const a=1.25+i*.22;g.use('trim',noise(c,i*2.1)*.8);g.stone(-a+c*a*2/3+.004,-.1,-.2,-a+(c+1)*a*2/3-.004,.34-i*.13,.42+i*.3,{round:.03,rough:.008,seed:c+i*3,chip:.04,worn:c===1?.035:.012,cell:.06,without:'bf'})}
}
      // Snow swept to both sides, one bank over all three steps.
      for(const s of [-1,1])coat(g,34,36,(u,v)=>{const z=mix(1.6,.04,v),far=1.27+.7*Math.max(0,z-.42),x=s<0?mix(-far,-.5,u):mix(.5,far,u);return [x,Math.max(-.1,.34-.433*Math.max(0,z-.42))-.15,z]},(u,v)=>{
        const z=mix(1.6,.04,v),far=1.27+.7*Math.max(0,z-.42),x=s<0?mix(far,.5,u):mix(.5,far,u)
        return .27*swell((x-.62-.13*noise(z*2.6+s*4,.5)+.05*noise(z*9,s))/.2)*swell((far-x)/.14)*swell((1.6-z)/.3)*(1+.3*noise(x*3,z*3+s*7)+.1*noise(x*9,z*9))},{up:.7})
    })
  }
  return kit
}
