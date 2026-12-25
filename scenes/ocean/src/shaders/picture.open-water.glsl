// The water column has no photographic lighting. Both surfaces use this
// same background where the wave mesh fades into the distance.
vec3 waterColumn(float v){
  vec3 horizon=vec3(.001,.195,.302);
  vec3 deep=vec3(.001,.108,.247);
  vec3 shallow=vec3(.002,.171,.312);
  return mix(horizon,deep,smoothstep(.43,.64,v))
       +(shallow-deep)*smoothstep(.64,.94,v);
}
