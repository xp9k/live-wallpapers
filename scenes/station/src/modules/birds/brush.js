// Cel drawings for the small puppets. A drawing is a function that lays flat forms on a sheet with
// the pen below. The sheet is painted once, at the size of the 4K picture: above the colours, below
// the same drawings as a map of light (white: tone in the sun, dark: tone in the shade).
const numbers=text=>text.trim().split(/\s+/).map(p=>[...p.replace('!','').split(',').map(Number),p.endsWith('!')])

// A curve through points "x,y x,y! ..": y goes up, "!" is a corner. to(x1,y1,x2,y2,x,y) gets its pieces.
function bend(text,closed,start,to){
  const p=numbers(text),n=p.length,at=i=>closed?p[(i+n)%n]:p[Math.max(0,Math.min(n-1,i))]
  start(p[0][0],p[0][1])
  for(let i=0;i<(closed?n:n-1);i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    const out=b[2]?[(c[0]-b[0])/3,(c[1]-b[1])/3]:[(c[0]-a[0])/6,(c[1]-a[1])/6]
    const into=c[2]?[(c[0]-b[0])/3,(c[1]-b[1])/3]:[(d[0]-b[0])/6,(d[1]-b[1])/6]
    to(b[0]+out[0],b[1]+out[1],c[0]-into[0],c[1]-into[1],c[0],c[1])
  }
}
// The curve as text, or ready outlines [[x,y],..],.. that belong together.
function trace(g,path,closed=true){
  g.beginPath()
  if(typeof path==='string')bend(path,closed,(x,y)=>g.moveTo(x,y),(...c)=>g.bezierCurveTo(...c))
  else for(const loop of path){
    loop.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    if(closed)g.closePath()
  }
  if(closed&&typeof path==='string')g.closePath()
}
// Points along the curve, for forms that are bent before they are drawn (round.js).
const known=new Map()
export function sample(text,closed=true,fine=5){
  const key=text+closed
  if(known.has(key))return known.get(key)
  const list=[]
  let px=0,py=0
  bend(text,closed,(x,y)=>{px=x;py=y;list.push([x,y])},(a,b,c,d,x,y)=>{
    for(let i=1;i<=fine;i++){const t=i/fine,w=1-t;list.push([w*w*w*px+3*w*w*t*a+3*w*t*t*c+t*t*t*x,w*w*w*py+3*w*w*t*b+3*w*t*t*d+t*t*t*y])}
    px=x;py=y
  })
  if(closed)list.pop()
  known.set(key,list)
  return list
}
// First all contours in ink, then all forms over them: only the outer line of the whole stays.
function pen(g,light,contour,ink,width){
  const tone=v=>`rgb(${v*255|0},${v*255|0},${v*255|0})`
  const one={
    // A form of its own with a contour. inside: draws on it and nowhere else.
    form(path,colour,inside,edge=1){
      trace(g,path)
      if(contour){
        if(!edge)return
        g.strokeStyle=g.fillStyle=light?tone(.6):ink
        g.lineWidth=width*edge*2
        g.stroke()
        g.fill()
        return
      }
      g.fillStyle=light?tone(1):colour
      g.fill()
      if(inside){g.save();g.clip();inside();g.restore()}
    },
    limb(path,wide,colour,edge=1){
      trace(g,path,false)
      if(contour&&!edge)return
      g.lineWidth=wide+(contour?width*edge*2:0)
      g.strokeStyle=light?tone(contour?.6:1):contour?ink:colour
      g.stroke()
    },
    dab(path,colour){if(contour||light)return;trace(g,path);g.fillStyle=colour;g.fill()},
    line(path,wide,colour){if(contour||light)return;trace(g,path,false);g.lineWidth=wide;g.strokeStyle=colour;g.stroke()},
    // shine: true for eyes that glow by themselves (birds.sheet.frag), false for what lies on them.
    dot(x,y,r,colour,shine){if(contour||(light&&shine===undefined))return;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=!light?colour:shine?'#ffff00':tone(1);g.fill()},
    shade(path,lit=.12){if(contour||!light)return;trace(g,path);g.fillStyle=tone(lit);g.fill()},
    at(x,y,angle,draw,wide=1,high=wide){g.save();g.translate(x,y);g.rotate(angle*Math.PI/180);g.scale(wide,high);draw();g.restore()}
  }
  return one
}

// list: {name, box: [left, bottom, right, top] in centimetres, k: pixels of the sheet per centimetre,
// ink: colour, width: of the contour in centimetres, draw(pen)}. Returns the canvas and the cells.
export function paint(list){
  const wide=1536,pad=6,cells={}
  let x=0,y=0,row=0
  for(const one of [...list].sort((a,b)=>(b.box[3]-b.box[1])*b.k-(a.box[3]-a.box[1])*a.k)){
    const [l,b,r,t]=one.box,w=Math.ceil((r-l)*one.k)+pad*2,h=Math.ceil((t-b)*one.k)+pad*2
    if(x+w>wide){x=0;y+=row;row=0}
    cells[one.name]={one,x:x+pad,y:y+pad}
    x+=w
    row=Math.max(row,h)
  }
  const half=y+row,canvas=document.createElement('canvas'),g=canvas.getContext('2d')
  canvas.width=wide
  canvas.height=half*2
  g.lineJoin=g.lineCap='round'
  for(const cell of Object.values(cells)){
    const {name,box:[l,b,r,t],k,ink='#3b2b24',width=.12,draw}=cell.one
    for(const light of [false,true]){
      g.save()
      g.translate(cell.x,cell.y+(light?half:0))
      g.beginPath()
      g.rect(-pad+1,-pad+1,(r-l)*k+pad*2-2,(t-b)*k+pad*2-2)
      g.clip()
      g.transform(k,0,0,-k,-l*k,t*k)
      for(const contour of [true,false])draw(pen(g,light,contour,ink,width))
      g.restore()
    }
    // Place on the sheet and box around the pivot, a pixel wider than the drawing.
    const e=2/k
    cells[name]={uv:[(cell.x-2)/wide,(cell.y+(t-b)*k+2)/half/2,(cell.x+(r-l)*k+2)/wide,(cell.y-2)/half/2],box:[l-e,b-e,r+e,t+e]}
  }
  return {canvas,cells}
}
