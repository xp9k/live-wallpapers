import vertex from '../../shaders/birds.sheet.vert'
import fragment from '../../shaders/birds.sheet.frag'
import {paint} from './brush.js'
import {sitting} from './sitting.js'
import {sparrows} from './sparrow.js'
import {wings} from './wings.js'
import {drift} from './drift.js'

// One sheet of drawings and one program for all that flies: birds.js and air.js share them.
const known=new WeakMap()
export function puppets(stage){
  if(known.has(stage))return known.get(stage)
  const {gl}=stage,{canvas,cells}=paint([...sitting,...sparrows(),...wings,...drift])
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  const sheet=stage.texture('flyersSheet',canvas,{mips:true})
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  // Wings are seen from every side: keeps them sharp when they are narrow.
  const extra=gl.getExtension('EXT_texture_filter_anisotropic')
  if(extra)gl.texParameterf(gl.TEXTURE_2D,extra.TEXTURE_MAX_ANISOTROPY_EXT,8)
  canvas.width=canvas.height=1
  const program=stage.program(vertex,fragment),all={cells,sheet,program}
  known.set(stage,all)
  return all
}
const parts=18
// A troupe is a list of flat pieces of the sheet, laid down from the back to the front.
export function troupe(stage,most){
  const {cells,program}=puppets(stage),data=new Float32Array(most*parts),batch=stage.buffer(data,[4,4,4,4,2],1,stage.gl.DYNAMIC_DRAW)
  let n=0
  const all={
    clear(){n=0},
    // x, y: the pivot in pixels. (ax, ay) and (bx, by): pixels for a centimetre to the right and up on
    // the drawing. now: share of the lamp, far: haze, cover: 1 opaque, kind: 1 only a shadow.
    put(name,x,y,ax,ay,bx,by,now,far=0,cover=1,kind=0){
      if(n>=most||cover<=0)return
      const {uv,box}=cells[name],i=n++*parts
      data[i]=x;data[i+1]=y;data[i+2]=ax;data[i+3]=ay
      data[i+4]=bx;data[i+5]=by;data[i+6]=now;data[i+7]=far
      data.set(uv,i+8);data.set(box,i+12)
      data[i+16]=cover;data[i+17]=kind
    },
    draw(values){
      if(!n)return
      batch.fill(n)
      stage.use(program,values)
      stage.quads(batch,n)
    }
  }
  return all
}

// A flying puppet in three dimensions: x right, y up, z to the viewer. A round body along its way and
// flat wings of one or two pieces that turn on hinges.
const v=(x=0,y=0,z=0)=>({x,y,z})
export const vector=v
export const norm=a=>{const l=Math.hypot(a.x,a.y,a.z)||1;a.x/=l;a.y/=l;a.z/=l;return a}
const cross=(a,b,o)=>{const x=a.y*b.z-a.z*b.y,y=a.z*b.x-a.x*b.z,z=a.x*b.y-a.y*b.x;o.x=x;o.y=y;o.z=z;return o}
const side=v(),above=v(),way=v(),out=v(),tip=v(),flat=v(),wide=v(),ahead=v()
let c=1,s=0
const up=a=>a.y*c+a.z*s,close=a=>a.z*c-a.y*s

// The heading of a bird that moves on the picture by dx to the right and dy down, and by "near" towards the
// viewer, for an eye that looks up by "tilt": the drawn body then lies exactly along its movement.
export function steer(o,dx,dy,near,tilt){
  // Straight up or down there would be no left and right.
  const least=dy*dy*.12-dx*dx
  if(near*near<least)near=Math.sqrt(least)*(near<0?-1:1)
  const c=Math.cos(tilt),s=Math.sin(tilt)
  o.x=dx;o.y=-dy*c-near*s;o.z=near*c-dy*s
}
// body: {trunk, tail, arm, hand, reach: length of the arm, root: [aside, ahead], both: true if the wing
// looks the same from below, dull: light on the side of a wing that is turned away, .5}. tilt: how far the eye looks up (+) or down (-). arm, hand: angles of the
// wing pieces above the level of the back. sweep: how far they are laid back. lamp: unit vector.
// solid: cover of the trunk and the tail; trunk null: wings alone.
export function fly(troupe,body,x,y,scale,heading,lift,tilt,{arm=0,hand=arm,sweep=0,back=0,now=1,far=0,cover=1,lamp,trunk=body.trunk,wingless=false,solid=cover}){
  c=Math.cos(tilt);s=Math.sin(tilt)
  norm(Object.assign(way,heading))
  norm(cross(way,lift,side))
  cross(side,way,above)
  const k=scale/100
  const wing=(m)=>{
    const [aside,forth]=body.root
    let px=x+k*(side.x*m*aside+way.x*forth),py=y-k*(up(side)*m*aside+up(way)*forth)
    for(let part=0;part<(body.hand?2:1);part++){
      const turn=part?hand:arm,lay=part?sweep:back,name=part?body.hand:body.arm
      const cs=Math.cos(turn),sn=Math.sin(turn),cl=Math.cos(lay),sl=Math.sin(lay)
      out.x=side.x*m*cs+above.x*sn;out.y=side.y*m*cs+above.y*sn;out.z=side.z*m*cs+above.z*sn
      wide.x=out.x*cl-way.x*sl;wide.y=out.y*cl-way.y*sl;wide.z=out.z*cl-way.z*sl
      ahead.x=way.x*cl+out.x*sl;ahead.y=way.y*cl+out.y*sl;ahead.z=way.z*cl+out.z*sl
      // The upper side of the wing: seen from above or from below, in the sun or not.
      cross(wide,ahead,flat)
      const top=m*close(flat)>0,sun=m*(flat.x*lamp.x+flat.y*lamp.y+flat.z*lamp.z)*(top?1:-1)
      troupe.put(body.both||top?name:name+'Below',px,py,k*wide.x,-k*up(wide),k*ahead.x,-k*up(ahead),now*(sun>.05?1:body.dull??.5),far,cover)
      px+=k*wide.x*body.reach;py-=k*up(wide)*body.reach
    }
  }
  const first=close(side)>0?-1:1
  if(!wingless)wing(first)
  if(body.tail){
    const wag=body.wag||0,bx=x-k*way.x*wag,by=y+k*up(way)*wag
    troupe.put(body.tail,bx,by,k*side.x,-k*up(side),k*way.x,-k*up(way),now*.7,far,solid)
  }
  // The body is round: its long axis follows the way, the short one stays as wide as it is.
  const dx=way.x,dy=-up(way),l=Math.max(.02,Math.hypot(dx,dy)),long=Math.max(l,body.least||.45)
  const ax=dx/l,ay=dy/l,flip=ax<0?-1:1
  if(trunk)troupe.put(trunk,x,y,k*ax*long,k*ay*long,k*ay*flip,-k*ax*flip,now,far,solid)
  if(!wingless)wing(-first)
}
