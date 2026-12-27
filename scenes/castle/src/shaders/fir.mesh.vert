// Wood and snow of the fir, already moved. SHADE: for the shadow map.
layout(location=0) in vec4 spot;      // metres, snow on the branch
layout(location=1) in vec4 spin;      // normal
layout(location=2) in vec3 rest;      // place of the still tree
layout(location=3) in vec4 strings;   // light of the four circuits
layout(location=4) in float sky;      // open sky
layout(location=5) in float last;     // snow: it lies here until the load of the branch falls below this; star: its skin
#ifdef SHADE
uniform vec4 shadeRows[3];
#else
uniform vec4 boxLow,boxSize;
out vec3 at,stay,normal;
out vec4 glow;
flat out float load;
#endif
out vec2 own;
void main(){
  own=vec2(sky,last);
#ifdef SHADE
  vec4 h=vec4(spot.xyz,1.);
  gl_Position=vec4(dot(shadeRows[0],h),dot(shadeRows[1],h),dot(shadeRows[2],h),1.);
#else
  at=spot.xyz;normal=spin.xyz;stay=boxLow.xyz+rest*boxSize.xyz;glow=max(strings,vec4(.11*smoothstep(.36,.22,stay.y)));load=spot.w;
  gl_Position=stand(at);
#endif
}
