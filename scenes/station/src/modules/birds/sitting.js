// Birds that sit, in centimetres, the feet at 0,0. The sparrow is in sparrow.js.
const round=(x,y,w,h=w)=>[0,1,2,3,4,5,6,7].map(i=>[x+w*Math.cos(i*Math.PI/4),y+h*Math.sin(i*Math.PI/4)].map(v=>v.toFixed(3)).join()).join(' ')

// The owl of the deep forests, from the front: pale heart of a face, amber eyes that are seen by night.
const owl=(turn,open=1)=>b=>{
  b.form('-4,8! -4.6,-3 0,-4.4 4.6,-3 4,8!','#6d5a49',()=>{b.line('-1.5,4 -1.6,-4',.5,'#4b3c31');b.line('1.5,4 1.6,-4',.5,'#4b3c31')})
  b.form('0,.6 4.4,1.4 9,6 12.4,15 12.4,26 9.4,34 0,37 -9.4,34 -12.4,26 -12.4,15 -9,6 -4.4,1.4','#dccdb5',()=>{
    for(const [x,y,l] of [[-3.6,27,5],[.4,29,5],[4,26.5,5],[-5.6,20,5],[-1.7,20.5,6],[2.4,20,6],[6,19,5],[-4,12.5,5],[0,12.6,6],[4,12,5],[-1.8,6.6,4],[2,6.4,4]])
      b.dab(`${x-.75},${y} ${x},${y+l*.45} ${x+.75},${y} ${x},${y-l*.55}`,'#8a7560')
    b.shade('2,40 13,38 13,0 0,-1 4,8 6,20 5,32',.25)
  })
  for(const m of [-1,1])b.form(`${m*7.4},34 ${m*12.6},30 ${m*14.4},20 ${m*12.6},9 ${m*7.8},1.6! ${m*8.6},11 ${m*9.6},21`,'#7d6853',()=>{
    for(const [y,x] of [[27,11.4],[21,12],[15,11.4],[9,10]])b.dab(`${m*(x-2.4)},${y} ${m*x},${y+1.3} ${m*(x+2.4)},${y-.6} ${m*x},${y-.7}`,'#b9a588')
    if(m>0)b.shade('6,40 14,40 14,0 6,0',.25)
  })
  for(const m of [-1,1])for(const t of [-1.2,.2,1.6])b.limb(`${m*4.2+t},2.2 ${m*4.2+t*1.15},-.4`,1.1,'#8f7b5e',.5)
  b.at(0,39.4,0,()=>{
    const sweep=a=>(turn+a)*Math.PI/180,x=(a,r=11)=>r*Math.sin(sweep(a)),near=a=>Math.cos(sweep(a))
    b.form('0,-9 8.2,-7.8 12.6,-2.2 12.4,3.6 8.2,8.6 0,10.6 -8.2,8.6 -12.4,3.6 -12.6,-2.2 -8.2,-7.8','#8d7862',()=>{
      for(const [a,y] of [[-60,6],[-30,8.6],[0,9.4],[30,8.6],[60,6],[90,2],[120,6],[150,2],[180,6],[210,2],[240,6],[270,2],[90,-4],[150,-4],[210,-4],[270,-4]])
        if(near(a)>.15)b.dab(`${x(a)-1.2*near(a)},${y} ${x(a)},${y+1.5} ${x(a)+1.2*near(a)},${y} ${x(a)},${y-1.6}`,'#5c4a3b')
      for(const m of [-1,1]){
        const at=near(m*27)
        if(at<.05)continue
        b.dab(round(x(m*27,10.4),-.6,6*Math.max(.3,at),7.3),'#6b5846')
      }
      for(const m of [-1,1]){
        const at=near(m*27)
        if(at<.05)continue
        b.dab(round(x(m*27,10.4),-.7,5.5*Math.max(.3,at),6.9),'#f3e9d3')
        b.dab(round(x(m*20,10.4),-.4,3.1*Math.max(.3,at),4),'#dccbab')
      }
      b.shade('3,12 13,12 13,-10 -2,-10 5,-6 7,3',.25)
    })
    for(const m of [-1,1])if(near(m*23)>.15){
      const ex=x(m*23,10.8),w=Math.max(.45,near(m*23))
      if(open){b.dot(ex,.2,2.5*w**.5,'#2a1d14');b.dot(ex,.2,2.1*w**.5,'#ffb52e',true);b.dot(ex,.2,1.15*w**.5,'#120d0a',false);b.dot(ex-.6,.95,.5,'#fffdf4',true)}
      else b.line(`${ex-1.8*w},.4 ${ex},-.6 ${ex+1.8*w},.4`,.6,'#3a2c24')
    }
    if(near(0)>.05)b.form(`${x(0)-1.1*near(0)},-.8! ${x(0)},.4 ${x(0)+1.1*near(0)},-.8! ${x(0,12)},-4.2!`,'#d3bd80',null,.6)
  })
}
const night=(name,...pose)=>({name,box:[-16,-6,16,52],k:3.7,width:.32,ink:'#2b2320',draw:owl(...pose)})

export const sitting=[
  // The dark dab under a bird.
  {name:'spot',box:[-5.4,-1.3,5.4,1.3],k:5,width:0,draw(b){b.form('-5,-.1 -2.4,.8 1.4,.7 4.6,.2 3.4,-.7 -.8,-.9',null,null,0)}},
  night('owl0',0),night('owlBlink',0,0),night('owl1',34),night('owl2',72),night('owl3',128),night('owl4',180)
]
