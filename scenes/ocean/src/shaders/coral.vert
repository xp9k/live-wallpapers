// KIND: 0 staghorn, 1 cluster, 2 table, 3 boulder, 4 brain, 5 leaf. SHEET: a surface instead of branches,
// FAR: a coarse level of detail.
attribute vec3 tint,tipTint;
attribute vec2 look; // a number of the colony, its size against the specimen
varying vec3 at,facing;
flat varying vec3 skinTint,endTint;
flat varying vec2 own;
#if SHEET
attribute float open,share;
varying vec3 spot; // on the specimen, in metres, along the axes of the world, for tables along their own
varying vec2 bare; // light in the crevices, nearness of the rim
#if KIND==4
varying vec3 ray,north;
#elif KIND==2
flat varying vec3 axisX;
#endif
#else
attribute vec4 axis,grow;
attribute vec2 place;
varying vec3 along;
varying vec4 age; // light in the crevices, nearness of the tip, height in the colony, a number of the branch
varying vec2 tile;
#endif
void main(){
  mat3 m=mat3(instanceMatrix);
  vec4 p=instanceMatrix*vec4(position,1.);
  at=p.xyz;
  facing=m*(normal.xyz/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
  skinTint=tint;endTint=tipTint;own=look;
#if SHEET
#if KIND==2
  spot=position;axisX=normalize(m[0]);
#else
  spot=m*position;
#endif
#if KIND>2
  bare=vec2(open,position.y);
#else
  bare=vec2(open,share);
#endif
#if KIND==5
  bare.y=share;
#endif
#if KIND==4
  ray=m*normalize(position);north=m[1];
  spot=normalize(position);
#endif
#else
  along=m*axis.xyz;age=grow;tile=place;
#endif
  gl_Position=projectionMatrix*viewMatrix*p;
}
