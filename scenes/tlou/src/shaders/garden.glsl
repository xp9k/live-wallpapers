// Air and light for everything outdoors.
// airLow, airMid, airTop: the sky at the horizon, twelve degrees up and overhead; dome: the
// light of the whole sky on things in the open.
uniform vec3 airLow,airMid,airTop,dome,lampLight,toLamp;
vec3 heaven(float height){
  float y=max(height,0.);
  return mix(mix(airLow,airMid,smoothstep(0.,.18,y)),airTop,smoothstep(.12,.95,y));
}
// Bright air around the sun.
vec3 glow(vec3 way){
  float c=max(dot(way,toLamp),0.);
  return lampLight*(.05*pow(c,6.)+.16*pow(c,48.));
}
// Summer haze swallows whatever is far away.
vec4 haze(vec3 way){
  float distant=length(way);
  vec3 dir=way/distant;
  return vec4(heaven(.03)+glow(dir)*.7,1.-exp(-distant/HAZE));
}
// The camera sees 60 m. Beyond 30 m depth grows slower, so that the horizon still fits in.
vec4 remote(vec4 clip,mat4 lens){
  if(clip.w>30.)clip.z=clip.w-30.*(1.+lens[2][2])+lens[3][2];
  return clip;
}
