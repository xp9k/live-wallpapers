// Unresolved ripples spread the reflection across a patch of sky. Only steep
// facets looking beyond the extended view need the approximation for the zenith.
vec3 dome(vec3 d,float spread){
  vec2 uv=domeUV(d);
  float edge=min(min(uv.x,1.-uv.x)*domePlace.y,(1.-uv.y)*domePlace.z);
  float inside=smoothstep(.0,.085,edge);
  vec3 reflected=textureLod(domeMap,uv,log2(1.+spread/domePlace.w)).rgb;
  if(inside>=1.)return reflected;
  vec3 high=weather.x<1.?airAt(d):vec3(0.);
  if(weather.x>0.)high=deckMirror(d,deckLight,high);
  return mix(high,reflected,inside);
}
