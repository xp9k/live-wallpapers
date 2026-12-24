// Shared by the passes that read the depth of the standing picture.
uniform highp sampler2D depthMap;
uniform mat4 unproject;       // clip space to world
uniform mat4 cameraWorld;
uniform vec3 eye;
varying vec2 st;
vec3 worldAt(vec2 uv,float d){
  vec4 p=unproject*vec4(vec3(uv,d)*2.-1.,1.);
  return p.xyz/p.w;
}
// Flat normal at a pixel from the neighbours that lie on the same surface.
vec3 normalAt(vec2 uv,vec3 at){
  vec2 px=1./vec2(textureSize(depthMap,0)),x=vec2(px.x,0.),y=vec2(0.,px.y);
  vec3 l=worldAt(uv-x,textureLod(depthMap,uv-x,0.).r),r=worldAt(uv+x,textureLod(depthMap,uv+x,0.).r);
  vec3 b=worldAt(uv-y,textureLod(depthMap,uv-y,0.).r),t=worldAt(uv+y,textureLod(depthMap,uv+y,0.).r);
  vec3 dx=dot(l-at,l-at)<dot(r-at,r-at)?at-l:r-at,dy=dot(b-at,b-at)<dot(t-at,t-at)?at-b:t-at;
  return normalize(cross(dx,dy));
}
float dice(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
