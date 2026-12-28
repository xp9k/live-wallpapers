// Birds that sit, in centimetres, the feet at 0,0. The sparrow is in sparrow.js.
const round=(x,y,w,h=w)=>[0,1,2,3,4,5,6,7].map(i=>[x+w*Math.cos(i*Math.PI/4),y+h*Math.sin(i*Math.PI/4)].map(v=>v.toFixed(3)).join()).join(' ')

// The open wing of the owl, from the front: the feathers hang like a fan from the shoulder.
function spreadWing(b,wing,m){
  const s=(x,y)=>`${(m*(8+(x-8)*wing)).toFixed(2)},${(20+(y-20)*(.55+.45*wing)).toFixed(2)}`,tips=[[13,2],[17.6,.8],[21.8,1.6],[25.4,4.2],[28,8.2]]
  b.form([s(7.6,33.5),s(13,33.6),s(19,29),s(25,20),s(28.8,9.6)+'!',...[...tips].reverse().flatMap(([x,y],i)=>[s(x,y)+'!',s(x-2.2,y+(i<4?1.9:2.6))+'!']),s(8,10)].join(' '),'#b7a083',()=>{
    b.dab([s(7,35),s(14,35),s(20,30),s(27,19),s(24,17.5),s(18,24.5),s(12,28),s(7,28)].join(' '),'#7d6853')
    for(const [r,w] of [[.5,.9],[.68,1],[.86,1.1]])b.line([[9,8],...tips,[30,10]].map(([x,y])=>s(10+(x-10)*r,30+(y-30)*r)).join(' '),w,'#84705a')
    for(const [x,y] of tips)b.line(`${s(11+(x-11)*.3,29+(y-29)*.3)} ${s(x-1.4,y+2)}`,.4,'#5c4a3b')
    if(m>0)b.shade('9,34 16,30 20,-2 8,-2',.18)
  })
}
// Its head, the middle at 0,0. turn: 0 at the viewer, 180 away. down: how far the face looks down.
function owlHead(b,turn,open,down){
  const sweep=a=>(turn+a)*Math.PI/180,x=(a,r=11)=>r*Math.sin(sweep(a)),near=a=>Math.cos(sweep(a))
  b.form('0,-9 8.2,-7.8 12.6,-2.2 12.4,3.6 8.2,8.6 0,10.6 -8.2,8.6 -12.4,3.6 -12.6,-2.2 -8.2,-7.8','#8d7862',()=>{
    for(const [a,y] of [[-60,6],[-30,8.6],[0,9.4],[30,8.6],[60,6],[90,2],[120,6],[150,2],[180,6],[210,2],[240,6],[270,2],[90,-4],[150,-4],[210,-4],[270,-4]])
      if(near(a)>.15)b.dab(`${x(a)-1.2*near(a)},${y} ${x(a)},${y+1.5} ${x(a)+1.2*near(a)},${y} ${x(a)},${y-1.6}`,'#5c4a3b')
    b.at(0,down,0,()=>{for(const m of [-1,1]){
      const at=near(m*27)
      if(at<.05)continue
      b.dab(round(x(m*27,10.4),-.6,6*Math.max(.3,at),7.3),'#6b5846')
    }
    for(const m of [-1,1]){
      const at=near(m*27)
      if(at<.05)continue
      b.dab(round(x(m*27,10.4),-.7,5.5*Math.max(.3,at),6.9),'#f3e9d3')
      b.dab(round(x(m*20,10.4),-.4,3.1*Math.max(.3,at),4),'#dccbab')
    }})
    b.shade('3,12 13,12 13,-10 -2,-10 5,-6 7,3',.25)
  })
  b.at(0,down,0,()=>{for(const m of [-1,1])if(near(m*23)>.15){
    const ex=x(m*23,10.8),w=Math.max(.45,near(m*23))
    if(open){b.dot(ex,.2,2.5*w**.5,'#2a1d14');b.dot(ex,.2,2.1*w**.5,'#ffb52e',true);b.dot(ex,.2,1.15*w**.5,'#120d0a',false);b.dot(ex-.6,.95,.5,'#fffdf4',true)}
    else b.line(`${ex-1.8*w},.4 ${ex},-.6 ${ex+1.8*w},.4`,.6,'#3a2c24')
  }
  if(near(0)>.05)b.form(`${x(0)-1.1*near(0)},-.8! ${x(0)},.4 ${x(0)+1.1*near(0)},-.8! ${x(0,12)},-4.2!`,'#d3bd80',null,.6)
  })
}
// The owl of the deep forests, from the front: pale heart of a face, amber eyes that are seen by night.
// puff: how far the feathers stand off. head: [to the side, up, tilt, how far the face looks down].
// wing: how far the wing on one side (m: 1 right, -1 left) is stretched down. bare: without the folded wings.
const owl=(turn,open=1,{puff=1,head=[0,0,0,0],wing=0,m:arm=1,bare=false}={})=>b=>{
  const wide=x=>x*puff
  if(wing)spreadWing(b,wing,arm)
  b.form('-4,8! -4.6,-3 0,-4.4 4.6,-3 4,8!','#6d5a49',()=>{b.line('-1.5,4 -1.6,-4',.5,'#4b3c31');b.line('1.5,4 1.6,-4',.5,'#4b3c31')})
  b.form(`0,.6 ${wide(4.4)},1.4 ${wide(9)},6 ${wide(12.4)},15 ${wide(12.4)},26 ${wide(9.4)},34 0,37 ${wide(-9.4)},34 ${wide(-12.4)},26 ${wide(-12.4)},15 ${wide(-9)},6 ${wide(-4.4)},1.4`,'#dccdb5',()=>{
    for(const [x,y,l] of [[-3.6,27,5],[.4,29,5],[4,26.5,5],[-5.6,20,5],[-1.7,20.5,6],[2.4,20,6],[6,19,5],[-4,12.5,5],[0,12.6,6],[4,12,5],[-1.8,6.6,4],[2,6.4,4]])
      b.dab(`${x-.75},${y} ${x},${y+l*.45} ${x+.75},${y} ${x},${y-l*.55}`,'#8a7560')
    b.shade('2,40 13,38 13,0 0,-1 4,8 6,20 5,32',.25)
  })
  for(const side of [-1,1]){const m=side*puff;if(!bare&&(!wing||side!==arm))b.form(`${m*7.4},34 ${m*12.6},30 ${m*14.4},20 ${m*12.6},9 ${m*7.8},1.6! ${m*8.6},11 ${m*9.6},21`,'#7d6853',()=>{
    for(const [y,x] of [[27,11.4],[21,12],[15,11.4],[9,10]])b.dab(`${m*(x-2.4)},${y} ${m*x},${y+1.3} ${m*(x+2.4)},${y-.6} ${m*x},${y-.7}`,'#b9a588')
    if(m>0)b.shade('6,40 14,40 14,0 6,0',.25)
  })}
  for(const m of [-1,1])for(const t of [-1.2,.2,1.6])b.limb(`${m*4.2+t},2.2 ${m*4.2+t*1.15},-.4`,1.1,'#8f7b5e',.5)
  const [aside,up,tilt,down]=head
  b.at(aside,39.4+up,tilt,()=>owlHead(b,turn,open,down))
}
const night=(name,turn,open,more={})=>{
  const {head=[0,0],wing,m=1}=more,wide=side=>wing&&m===side?32:head[0]*side>2?19:16
  return {name,box:[-wide(-1),-6,wide(1),head[1]>0?55:52],k:3.7,width:.32,ink:'#2b2320',draw:owl(turn,open,more)}
}
// To the right and to the left. The body and its shade stay as they are: mirrored, the whole owl would jump.
const either=(name,turn,open=1,more={})=>{
  const {head}=more,left={...more,m:-1}
  if(head)left.head=[-head[0],head[1],-head[2],head[3]]
  return [night(name,turn,open,more),night(name+'Left',-turn,open,left)]
}

// On the wing, seen along its way: the middle of the body at 0,0.
const away=b=>{
  b.form('-4,-4! 4,-4! 7,-12.4 0,-13.6 -7,-12.4','#6d5a49',()=>{b.line('-8,-9.4 0,-10.4 8,-9.4',1,'#4b3c31')})
  b.at(0,5.4,0,()=>owlHead(b,180,1,0),.82)
  b.form('0,8.4 7,6.6 10.4,.4 8.4,-6 0,-8.8 -8.4,-6 -10.4,.4 -7,6.6','#7d6853',()=>{
    for(const [x,y] of [[-6,3.4],[0,4.6],[6,3.4],[-7,-1.6],[-2.4,-.4],[2.4,-.4],[7,-1.6],[-4,-5],[0,-4.6],[4,-5]])b.dab(`${x-1.1},${y} ${x},${y+1.7} ${x+1.1},${y} ${x},${y-1.7}`,'#b9a588')
    b.shade('3,10 12,8 12,-10 0,-10 6,-4',.25)
  })
}
const near=b=>{
  b.form('0,5 7,4 10.4,-1.6 8.4,-7.6 0,-10.4 -8.4,-7.6 -10.4,-1.6 -7,4','#dccdb5',()=>{
    for(const [x,y] of [[-6,-3],[-2.4,-6.4],[2.4,-6.4],[6,-3],[0,-8.6]])b.dab(`${x-.75},${y} ${x},${y+1.8} ${x+.75},${y} ${x},${y-2.2}`,'#8a7560')
    b.shade('3,8 12,6 12,-12 0,-12 6,-6',.25)
  })
  b.at(0,3.4,0,()=>owlHead(b,0,1,0),.86)
}
const wing=(name,draw)=>({name,box:[-13,-15,13,15],k:3.7,width:.32,ink:'#2b2320',draw})

export const sitting=[
  // The dark dab under a bird.
  {name:'spot',box:[-5.4,-1.3,5.4,1.3],k:5,width:0,draw(b){b.form('-5,-.1 -2.4,.8 1.4,.7 4.6,.2 3.4,-.7 -.8,-.9',null,null,0)}},
  night('owl0',0),night('owlBlink',0,0),night('owlBare',0,1,{bare:true}),wing('owlAway',away),wing('owlNear',near),...either('owl1',34),...either('owl2',72),...either('owl3',128),
  // It nods and sways to see how far something is, cleans the breast, shakes itself, stretches a wing.
  night('owlHigh',0,1,{head:[0,3,0,1.2]}),night('owlLow',0,1,{head:[0,-3.4,0,-2]}),night('owlSide',0,1,{head:[4.4,-.6,-9,0]}),night('owlOther',0,1,{head:[-4.4,-.6,9,0]}),
  ...either('owlPreen',30,0,{puff:1.03,head:[3.6,-5.6,-34,-2.6]}),...either('owlNibble',22,0,{puff:1.03,head:[2.8,-7.4,-24,-3.2]}),
  night('owlShake',0,0,{puff:1.13,head:[1.2,-1.6,-15,0]}),night('owlShook',0,0,{puff:1.13,head:[-1.2,-1.6,15,0]}),night('owlPuff',0,1,{puff:1.13,head:[0,-1.6,0,0]}),
  ...either('owlWing',0,1,{wing:.6,head:[-1,-.4,3,0]}),...either('owlSpan',-14,0,{wing:1,head:[-2,-1,7,0]})
]
