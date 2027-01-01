// Drawing kit of the animals: soft bodies made of tapered limbs, drawn as flat shapes with an ink
// line of living width. All lengths are centimetres of the animal, y down, the ground is y = 0.

// Outline of a body: the limbs (x0, y0, r0, x1, y1, r1, ...) flow into each other over "blend".
let limbs=[],soft=1,gx=0,gy=0
function field(px,py){
  let d=1e9,x=0,y=0
  for(let i=0;i<limbs.length;i+=6){
    const ax=limbs[i],ay=limbs[i+1],ra=limbs[i+2],bx=limbs[i+3]-ax,by=limbs[i+4]-ay,rb=limbs[i+5]
    const l=Math.hypot(bx,by),qx=px-ax,qy=py-ay
    let e,ex,ey
    if(l<=Math.abs(ra-rb)+1e-4){
      const ox=ra>=rb?qx:qx-bx,oy=ra>=rb?qy:qy-by,o=Math.hypot(ox,oy)||1e-6
      e=o-Math.max(ra,rb);ex=ox/o;ey=oy/o
    }else{
      const ux=bx/l,uy=by/l,side=qx*-uy+qy*ux<0?-1:1,along=qx*ux+qy*uy,off=side*(qx*-uy+qy*ux)
      const b=(ra-rb)/l,a=Math.sqrt(1-b*b),k=a*along-b*off
      if(k<0){const o=Math.hypot(qx,qy)||1e-6;e=o-ra;ex=qx/o;ey=qy/o}
      else if(k>a*l){const ox=qx-bx,oy=qy-by,o=Math.hypot(ox,oy)||1e-6;e=o-rb;ex=ox/o;ey=oy/o}
      else{e=a*off+b*along-ra;ex=a*side*-uy+b*ux;ey=a*side*ux+b*uy}
    }
    const h=Math.max(0,Math.min(1,.5+.5*(d-e)/soft))
    d=d+(e-d)*h-soft*h*(1-h);x+=(ex-x)*h;y+=(ey-y)*h
  }
  const n=Math.hypot(x,y)||1
  gx=x/n;gy=y/n
  return d
}
const most=760,pool=Array.from({length:48},()=>({n:0,x:new Float32Array(most),y:new Float32Array(most),nx:new Float32Array(most),ny:new Float32Array(most)}))
let turn=0
// Walks once round the outline. The shape lives until 47 others have been made.
export function flesh(list,blend=2,step=.6){
  limbs=list;soft=blend
  const shape=pool[turn=(turn+1)%pool.length]
  let x=list[0],y=list[1],d
  for(let i=0;i<60&&(d=field(x,y))<0;i++)y-=Math.max(.05,-d)
  for(let i=0;i<4;i++){d=field(x,y);x-=gx*d;y-=gy*d}
  field(x,y)
  const sx=x,sy=y
  let n=0,length=0
  while(n<most){
    shape.x[n]=x;shape.y[n]=y;shape.nx[n]=gx;shape.ny[n]=gy;n++
    const ax=gx,ay=gy,ox=x,oy=y
    let ds=step
    // Short steps where the line bends strongly.
    for(let i=0;i<5;i++){
      x=ox-ay*ds;y=oy+ax*ds
      d=field(x,y);x-=gx*d;y-=gy*d
      if(gx*ax+gy*ay>.9||ds<.07)break
      ds*=.5
    }
    length+=ds
    if(length>step*4&&Math.hypot(x-sx,y-sy)<ds*.8)break
  }
  shape.n=n
  return shape
}
// Limbs moved towards the light: where they still cover the body, the body is lit.
export function moved(list,x,y,scale=1){
  const out=new Array(list.length)
  for(let i=0;i<list.length;i+=3){const r=list[i+2];out[i]=list[i]+x*r;out[i+1]=list[i+1]+y*r;out[i+2]=r*scale}
  return out
}
// A closed line through points, rounded.
export function outline(shape){
  const path=new Path2D(),{x,y,n}=shape
  path.moveTo((x[n-1]+x[0])/2,(y[n-1]+y[0])/2)
  for(let i=0;i<n;i++){const j=(i+1)%n;path.quadraticCurveTo(x[i],y[i],(x[i]+x[j])/2,(y[i]+y[j])/2)}
  path.closePath()
  return path
}
// The same line drawn with ink, to be filled below the shape: heavier on the side away from the
// light and in hollows, fading out at the places in "fade" (x, y, radius), where a limb joins the body.
export function inked(shape,width,heavy=[.45,.89],fade=[],seed=0,inset=0){
  const path=new Path2D(),{x,y,nx,ny,n}=shape
  let px=0,py=0
  for(let i=0;i<=n+1;i++){
    const j=i%n,k=(j+2)%n,hollow=Math.max(0,Math.min(1,(ny[j]*nx[k]-nx[j]*ny[k])*2.2))
    let w=width*(.72+.34*(nx[j]*heavy[0]+ny[j]*heavy[1])+.16*Math.sin(j*.13+seed)+.1*Math.sin(j*.31+seed*2.3)+.5*hollow)
    for(let f=0;f<fade.length;f+=3){
      const t=Math.max(0,Math.min(1,Math.hypot(x[j]-fade[f],y[j]-fade[f+1])/fade[f+2]*2-1))
      // Pull fully faded ink inside the fill to avoid an antialiased seam.
      const amount=t*t*(3-2*t)
      w=w*amount-inset*(1-amount)
    }
    const qx=x[j]+nx[j]*w,qy=y[j]+ny[j]*w
    if(!i)path.moveTo(qx,qy)
    else path.quadraticCurveTo(px,py,(px+qx)/2,(py+qy)/2)
    px=qx;py=qy
  }
  path.closePath()
  return path
}
// A curve through points (x, y, ...) as a dense list, Catmull-Rom.
export function curve(points,closed=false,parts=7){
  const n=points.length/2,out=[],at=i=>closed?(i+n)%n:Math.max(0,Math.min(n-1,i))
  for(let i=0;i<(closed?n:n-1);i++){
    const a=at(i-1)*2,b=at(i)*2,c=at(i+1)*2,d=at(i+2)*2
    for(let j=0;j<parts;j++){
      const t=j/parts,t2=t*t,t3=t2*t
      for(let k=0;k<2;k++)out.push(.5*(2*points[b+k]+(points[c+k]-points[a+k])*t+(2*points[a+k]-5*points[b+k]+4*points[c+k]-points[d+k])*t2+(3*points[b+k]-points[a+k]-3*points[c+k]+points[d+k])*t3))
    }
  }
  if(!closed)out.push(points[2*n-2],points[2*n-1])
  return out
}
export function closed(points,path=new Path2D()){
  for(let i=0;i<points.length;i+=2)i?path.lineTo(points[i],points[i+1]):path.moveTo(points[0],points[1])
  path.closePath()
  return path
}
export const blob=points=>closed(curve(points,true))
// One stroke of the pen through points: thin at the ends, "start" and "end" say how thin.
export function stroke(points,width,start=.1,end=.1,path=new Path2D()){
  const c=curve(points),n=c.length/2,back=[]
  for(let i=0;i<n;i++){
    const a=Math.max(0,i-1)*2,b=Math.min(n-1,i+1)*2,dx=c[b]-c[a],dy=c[b+1]-c[a+1],l=Math.hypot(dx,dy)||1
    const t=i/(n-1),w=width*.5*Math.min(1,start+(1-start)*Math.min(1,t*3.2),end+(1-end)*Math.min(1,(1-t)*3.2))
    const ox=-dy/l*w,oy=dx/l*w
    i?path.lineTo(c[2*i]+ox,c[2*i+1]+oy):path.moveTo(c[0]+ox,c[1]+oy)
    back.push(c[2*i]-ox,c[2*i+1]-oy)
  }
  for(let i=back.length-2;i>=0;i-=2)path.lineTo(back[i],back[i+1])
  path.closePath()
  return path
}
export function oval(x,y,a,b=a,angle=0,path=new Path2D()){path.ellipse(x,y,a,b,angle,0,Math.PI*2);path.closePath();return path}

// Two canvases: the colours, as they are in the full sun of the painting, and the light: red is the
// share of the lamp, green what shines by itself.
export function easel(){
  const make=()=>document.createElement('canvas').getContext('2d'),g=make(),m=make()
  return {g,m,colours:g.canvas,lights:m.canvas,
    scale:1,
    open(width,height,scale,x,y){
      this.scale=scale
      for(const c of [g,m]){
        if(c.canvas.width!==width||c.canvas.height!==height){c.canvas.width=width;c.canvas.height=height}
        c.setTransform(1,0,0,1,0,0)
        c.clearRect(0,0,width,height)
        c.setTransform(scale,0,0,scale,x,y)
      }
    },
    paint(path,colour,share){
      if(colour){g.fillStyle=colour;g.fill(path)}
      if(share){m.fillStyle=share;m.fill(path)}
    },
    within(path,work){
      for(const c of [g,m]){c.save();c.clip(path)}
      work()
      g.restore();m.restore()
    }}
}
// WHAT LIES BEFORE WHAT, and which marks show, is decided for the nearest of the 16 headings: "as", in degrees.
// Half way between two of them the picture of the one melts into that of the other: the body is the same in both,
// so no leg, mark or tail changes its place at once while an animal turns. Who rests a few degrees beside a heading
// is drawn once.
export function melting(b,turn,draw){
  const at=turn/22.5,one=Math.floor(at),share=Math.max(0,Math.min(1,(at-one-.5)/.28+.5)),as=i=>i*22.5
  if(share===0||share===1)return draw(as(one+share),b)
  const next=b.next??=easel()
  next.open(b.colours.width,b.colours.height,b.scale,0,0)
  next.g.setTransform(b.g.getTransform());next.m.setTransform(b.m.getTransform())
  draw(as(one),b);draw(as(one+1),next)
  for(const [c,from] of [[b.g,next.colours],[b.m,next.lights]]){
    c.save();c.setTransform(1,0,0,1,0,0)
    c.globalCompositeOperation='destination-out';c.globalAlpha=share;c.fillRect(0,0,from.width,from.height)
    c.globalCompositeOperation='lighter';c.drawImage(from,0,0)
    c.restore()
  }
}
// Shares of the lamp.
export const lit='#ff0000',shaded='#5c0000',deep='#380000',line='#700000'

// How an animal is painted: gives part(limbs, ...): ink below, the flat colour, marks of the fur
// ("dye"), and the light as one clear shape. share: shaded, deep, or a number between deep (0) and shaded (1)
// for a leg that comes out of the shade of the body as the body turns.
export function painter(b,sun,width,ink){
  const {paint,within,g}=b,x=sun.x*sun.m*.9,y=sun.y*sun.m*.9,heavy=[.1-sun.x*.5,.86]
  return function part(limbs,{blend=2,step=.6,colour,fade,dye,seed=0,share=shaded,rim=true,inkInset=0}){
    // Small on the screen: fewer points do.
    step=Math.max(step,Math.min(step*1.8,2.6/b.scale))
    const shape=flesh(limbs,blend,step),path=outline(shape),reach=share===shaded?1:typeof share==='number'?share:0,base=Math.round(56+36*reach)
    if(typeof share==='number')share=`rgb(${base},0,0)`
    paint(inked(shape,width,heavy,fade,seed,Math.min(width,inkInset/b.scale)),ink,line)
    paint(path,colour,share)
    within(path,()=>{
      dye?.()
      const rest=new Path2D()
      rest.rect(-99,-99,198,198)
      const bright=reach>.02&&outline(flesh(moved(limbs,x,y,.98),blend,step*1.4))
      if(bright){paint(bright,null,reach<1?`rgb(${Math.round(base+(255-base)*reach)},0,0)`:lit);rest.addPath(bright)}
      // Shade on fur is a little violet.
      g.globalCompositeOperation='multiply';g.fillStyle='#e9e2f6';g.fill(rest,'evenodd')
      if(bright&&reach<1){g.globalAlpha=1-reach;g.fill(bright);g.globalAlpha=1}
      g.globalCompositeOperation='source-over'
      // The edge that the lantern of the shelter reaches.
      if(sun.lantern>.03&&rim){
        const edge=new Path2D(),way=new DOMMatrix([1,0,0,1,-sun.lx*width*2.7,-sun.ly*width*2.7])
        edge.rect(-99,-99,198,198);edge.addPath(path,way)
        b.m.globalCompositeOperation='lighter';b.m.fillStyle='#0000ff';b.m.fill(edge,'evenodd');b.m.globalCompositeOperation='source-over'
      }
    })
    return path
  }
}
// The dark place under a body, on the ground: x from, x to, depth. It is lost when the body leaps, lift centimetres high.
export function under(b,from,to,deep=1.9,y=.3,lift=0){
  const near=1-lift/8,dark=(.42*near).toFixed(3)
  if(near<=.02)return
  const m=(from+to)/2,l=(to-from)/2*(.45+.55*near)
  deep*=.45+.55*near;y+=lift
  b.paint(blob([m-l,y-.2,m-l*.6,y-deep*.8,m+l*.1,y-deep,m+l*.7,y-deep*.7,m+l,y,m+l*.6,y+deep*.75,m,y+deep*.95,m-l*.65,y+deep*.7]),`rgba(26,20,44,${dark})`,`rgba(0,0,0,${dark})`)
}
// Marks on a body in shares of it: along its middle line 0..1 from behind to the front, across from the
// belly -1 to the back 1. way: x, y, ..., radii: one for each point.
export function coat(way,radii){
  const c=curve(way,false,8),count=c.length/2-1,last=radii.length-1
  const at=(s,across)=>{
    const i=Math.max(0,Math.min(1,s))*count,a=Math.min(count-1,Math.floor(i)),f=i-a,k=a*2
    const dx=c[k+2]-c[k],dy=c[k+3]-c[k+1],l=Math.hypot(dx,dy)||1
    const j=i/count*last,b=Math.min(last-1,Math.floor(j)),r=(radii[b]+(radii[b+1]-radii[b])*(j-b))*across
    return [c[k]+dx*f-dy/l*r,c[k+1]+dy*f+dx/l*r]
  }
  return list=>{const out=[];for(let i=0;i<list.length;i+=2)out.push(...at(list[i],list[i+1]));return blob(out)}
}
// Draws something that leans by so many degrees about its foot, on a limb or a roof: the light stays where it is.
export function leaning(b,sun,degrees,draw){
  if(!degrees)return draw(sun)
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),back=(x,y)=>[x*c+y*s,y*c-x*s],[x,y]=back(sun.x,sun.y),[lx,ly]=back(sun.lx||0,sun.ly||0)
  for(const g of [b.g,b.m])g.rotate(a)
  draw({...sun,x,y,lx,ly})
  for(const g of [b.g,b.m])g.rotate(-a)
}
