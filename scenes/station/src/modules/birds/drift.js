// Leaves, petals and seeds that the wind carries, in centimetres.
const leaf=(name,body,light,dark)=>({name,box:[-3.2,-1.7,3.6,1.7],k:14,width:.09,ink:'#3c4a26',draw(b){
  b.limb('-3,-.35 -2.2,0',.14,dark,.4)
  b.form('-2.3,0! -1.2,1.15 .5,1.35 3.3,.1! .7,-1.2 -1.1,-1.05',body,()=>{
    b.dab('-2.3,0! -1,1.6 1,1.7 3.4,.1! .6,.1',light)
    b.line('-2.2,0 .4,.08 3,.1',.12,dark)
    b.line('-.9,.05 -.2,.75',.07,dark);b.line('.3,.05 1,.65',.07,dark);b.line('-.6,0 .2,-.75',.07,dark);b.line('.6,.05 1.4,-.5',.07,dark)
    b.shade('-2.4,-.05 .6,0 3.4,0 1,-2 -1.4,-2',.3)
  })
}})
const petal=(name,body,dark)=>({name,box:[-1,-.9,1.3,.9],k:22,width:.06,ink:dark,draw(b){
  b.form('-.8,0! -.3,.5 .5,.7 1.05,.3 .85,0! 1.05,-.35 .4,-.65 -.3,-.45',body,()=>{b.line('-.8,0 .6,.05',.06,dark);b.shade('-.9,-.05 1.2,-.05 1,-1 -.6,-1',.35)})
}})
export const drift=[
  leaf('leafGreen','#6f9a3c','#a9cc55','#4a6a2a'),leaf('leafYellow','#d2a93a','#f0d264','#8a6a26'),leaf('leafRust','#b8683a','#dc9450','#74402a'),
  petal('petalWhite','#fdfaf0','#b9b39c'),petal('petalYellow','#f8d23c','#b98a1e'),
  // Dandelion seed: an umbrella of fine rays.
  {name:'seed',box:[-1.7,-2.4,1.7,1.9],k:15,width:.05,ink:'#8d8f86',draw(b){
    for(const a of [-82,-62,-42,-21,0,21,42,62,82]){
      const s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180)
      b.limb(`0,.2 ${s*.8},${.2+c*.65} ${s*1.5},${.2+c*1.45}`,.07,'#fffef4',.35)
    }
    b.dab('-1.2,.9 -.7,1.45 0,1.6 .7,1.45 1.2,.9 .5,.8 0,.75 -.5,.8','rgba(255,255,250,.35)')
    b.limb('0,.2 .04,-.8 0,-1.6',.07,'#f1ecd8',.5)
    b.form('0,-1.5 .15,-1.8 .06,-2.25 -.08,-2.25 -.14,-1.8','#8a6a48')
  }}
]
