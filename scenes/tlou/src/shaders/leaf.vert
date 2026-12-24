// One blade: bent, folded and waved in its own way, then turned about its joint.
attribute vec3 vein;
attribute vec4 joint;  // place of the joint, length of the blade
attribute vec4 turn;   // orientation
attribute vec2 flex;   // curl and twist by the wind
attribute vec4 bend;   // fold of the halves, roll of the rim, curl of the midrib, droop of the tip
attribute vec4 rim;    // height and phase of the waves, twist, open sky above
attribute vec4 look;   // variegation, yellowing, dryness, seed
varying vec3 grid;
varying vec2 spot;
varying vec4 tissue;
varying float open;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 form(vec2 p){
  const vec3 node=vec3(.1127,.5,.8873),weight=vec3(.27778,.44444,.27778);
  float u=abs(p.x),k=bend.y*(1.+.5*sin(rim.y*1.7+3.*p.y)),curl=bend.z+flex.x;
  vec3 s=u*node,l=p.y*node;
  vec3 a=bend.x*s/(s+.025)+k*2.4*s,b=curl*l+bend.w*l*l*l;
  float across=p.x*dot(weight,cos(a));
  float up=u*dot(weight,sin(a))+rim.x*u*u*6.*sin(p.y*(7.+3.*sin(rim.y*5.))+rim.y+(p.x>0.?2.:0.));
  float w=(rim.z+flex.y)*p.y,end=curl*p.y+bend.w*p.y*p.y*p.y;
  vec2 q=mat2(cos(w),sin(w),-sin(w),cos(w))*vec2(across,up);
  return vec3(q.x,p.y*dot(weight,cos(b))+q.y*sin(end),q.y*cos(end)-p.y*dot(weight,sin(b)));
}
