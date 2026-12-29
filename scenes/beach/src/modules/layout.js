import {Vector3} from '../../../../build/libs/three/three.module.min.js'

// Metres. Y is up, the sea lies towards -Z, the mean water level is y = 0.
// view: the lens of the reference photo, 2720 x 1530. It looks level and is shifted down, so
// that upright things stay upright. s below is the distance from the eye out to sea, s = -z.
export const view={width:2720,height:1530,horizon:521,focal:1836,focus:.45,eye:[0,3.6,0]}

// The part of the reference that a screen of another shape shows, in shares of its size.
export function crop(width,height){
  const aspect=width/height/(view.width/view.height),w=Math.min(1,aspect),h=Math.min(1,1/aspect),level=view.horizon/view.height
  return {left:view.focus*(1-w),top:Math.min(.42*(1-h),level-.23*h),width:w,height:h}
}

// The palm stands on a mound of its roots. A narrow screen moves it into the picture.
export const palm={x:5.82,z:-9.3,mound:.24,spread:.85}
export const palmX=frame=>Math.min(palm.x,((frame.left+frame.width-.5)*view.width-210)/view.focal*-palm.z)

// Distance of the mean waterline from the eye: farther on the right, with shallow cusps.
export function shoreline(x){
  const t=Math.max(0,Math.min(1,(x+1.4)/7.5))
  return 11.35+.95*t*t*(3-2*t)+.22*Math.sin(x*.41+.6)+.1*Math.sin(x*1.13+2.1)
}
// Height of the smooth ground, dry beach and sea floor. The relief of the sand is added to it.
export function bed(x,z,trunk=palm.x,depth=palm.z){
  const r=-z-shoreline(x)
  let y
  // Above the reach of common waves the beach climbs a low berm, where the swash dies.
  if(r<0){const t=Math.max(0,Math.min(1,(-r-1.7)/2.4));y=.46*(1-Math.exp(r*.185))+.3*t*t*(3-2*t)}
  else{const far=Math.max(0,r-34);y=-(.036*r+.245*(1-Math.exp(-r/5))+.0009*far*far/(1+.004*far))}
  const dx=x-trunk,dz=z-depth
  return y+palm.mound*Math.exp(-(dx*dx+dz*dz)/(palm.spread*palm.spread))
}

// The photographed trunk meets the sand lower in the frame than the 3D trunk.
// Follow the ray through the roots until it meets the top of the mound.
export const roots=[2513,1200]
export function picturePalm(frame){
  const shift=(palmX(frame)-palm.x)*view.focal/-palm.z
  const side=(roots[0]+shift-view.width/2)/view.focal,down=(roots[1]-view.horizon)/view.focal
  let near=0,far=view.eye[1]/down
  for(let i=0;i<20;i++){
    const s=(near+far)/2
    if(view.eye[1]-down*s>bed(side*s,-s,side*s,-s))near=s
    else far=s
  }
  const s=(near+far)/2
  return {shift,foot:[side*s,view.eye[1]-down*s,-s]}
}

// The mound follows the foot of the palm in either version of the scene.
export const shore={
  uniforms:{palmFoot:{value:new Vector3(palm.x,bed(palm.x,palm.z),palm.z)}},
  glsl:`
uniform vec3 palmFoot;
float sandbar(float x){return 12.+2.6*sin(x*.19+.9);}
float shoreline(float x){
  float t=clamp((x+1.4)/7.5,0.,1.);
  return 11.35+.95*t*t*(3.-2.*t)+.22*sin(x*.41+.6)+.1*sin(x*1.13+2.1);
}
float bed(vec2 q){ // q = world xz
  float r=-q.y-shoreline(q.x),far=max(0.,r-34.);
  float t=clamp((-r-1.7)/2.4,0.,1.);
  float y=r<0.?.46*(1.-exp(r*.185))+.3*t*t*(3.-2.*t):-(.036*r+.245*(1.-exp(-r/5.))+.0009*far*far/(1.+.004*far));
  vec2 d=q-palmFoot.xz;
  return y+${palm.mound.toFixed(3)}*exp(-dot(d,d)/${(palm.spread*palm.spread).toFixed(4)});
}
// A grazing ray from the sea can pass under the trunk. Keep contact shadows
// at the foot, then raise the lookup just enough to clear the skirt of roots.
float palmGround(vec3 p,vec3 light){
  float k=dot(palmFoot.xz-p.xz,light.xz)/max(.001,dot(light.xz,light.xz));
  float clearance=${palm.mound.toFixed(3)}*smoothstep(0.,${(2*palm.spread).toFixed(2)},k);
  float height=p.y+k*max(0.,light.y);
  return p.y+smoothstep(.15,.55,k)*max(0.,palmFoot.y+clearance-height);
}
`}
// The rectangle of the simulated surf, world x and distance s. Beyond it the swell is analytic.
export const area={left:-36,right:36,near:6,far:46}
