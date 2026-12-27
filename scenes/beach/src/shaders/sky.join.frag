// The panorama of the sky: air, high clouds and cumulus, or the grey deck of bad weather.
varying vec2 st;
layout(location=0) out vec4 result;
uniform vec3 deckLight;
vec2 reelPlace(vec3 way){return skyPlace(normalize(way));}
void main(){
  vec3 d=skyToward(st);
  vec4 grey=weather.x>0.?deck(d,deckLight,.006,gl_FragCoord.xy):vec4(0.,0.,0.,1.);
  if(grey.a<.002){result=vec4(grey.rgb,1.);return;}
  vec4 near=reel(d,st),high=cirrus(d);
  result=vec4(((airAt(d)*high.a+high.rgb)*near.a+near.rgb)*grey.a+grey.rgb,1.);
}
