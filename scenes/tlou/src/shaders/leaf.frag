uniform sampler2D veins,tones;
varying vec3 grid;
varying vec2 spot;
varying vec4 tissue;
varying float open;
// The relief is known along the veins and across them; screen derivatives give both directions.
vec3 emboss(vec3 n,vec3 view,vec2 slope){
  vec3 px=dFdx(view),py=dFdy(view);
  vec2 sx=dFdx(grid.xy),sy=dFdy(grid.xy);
  vec3 u=cross(py,n),v=cross(n,px);
  vec3 along=u*sx.x+v*sy.x,across=u*sx.y+v*sy.y;
  return normalize(n-along*slope.x*inversesqrt(max(dot(along,along),1e-20))
    -across*slope.y*inversesqrt(max(dot(across,across),1e-20)));
}
// The bright sky mirrored by the wax: seen through the window from the room, all around outdoors.
float gleam(vec4 opening,vec3 at,vec3 way,float rough){
  float sky=smoothstep(-.15-rough,.35+rough,way.y)*(1.-smoothstep(-.1-rough,.5+rough,way.z));
  if(at.z<-.2||way.z>-.01)return at.z<-.2?sky:0.;
  float far=(-.1-at.z)/way.z,blur=.02+far*rough*.8;
  vec2 hit=at.xy+way.xy*far;
  vec4 edge=smoothstep(vec4(-blur),vec4(blur),vec4(hit.x-opening.x,opening.y-hit.x,hit.y-opening.z,opening.w-hit.y));
  return mix(edge.x*edge.y*edge.z*edge.w,sky,1.-smoothstep(-.2,-.1,at.z));
}
