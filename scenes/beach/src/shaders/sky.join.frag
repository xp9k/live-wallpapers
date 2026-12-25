// The panorama of the sky: air, high clouds and cumulus.
varying vec2 st;
layout(location=0) out vec4 result;
vec2 reelPlace(vec3 way){return skyPlace(normalize(way));}
void main(){
  vec3 d=skyToward(st);
  vec4 near=reel(d,st),high=cirrus(d);
  result=vec4((airAt(d)*high.a+high.rgb)*near.a+near.rgb,1.);
}
