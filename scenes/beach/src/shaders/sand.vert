varying vec3 place;
varying vec3 ground; // slopes of bed() along x and z, distance beyond the waterline
#ifndef SHADOW_OF_THINGS
uniform vec2 sandReach; // first and last row, distance from the eye
uniform float sandLod;
#endif
void main(){
#ifdef SHADOW_OF_THINGS
  // Every point of a thing goes down along the light until it meets the ground.
  vec3 p=shellsPlace();
  for(int i=0;i<7;i++)p-=toLamp*max(0.,(p.y-sandGround(p.xz))/(max(0.,toLamp.y)+.15));
  vec2 q=p.xz;
#else
  // Rows even in the picture: near ones are close together.
  float s=1./mix(1./sandReach.x,1./sandReach.y,position.y);
  vec2 q=vec2(position.x*s*.77,-s);
#endif
  vec2 uv=sandUV(q);
  float h=bed(q),e=.03;
  ground=vec3((vec2(bed(q+vec2(e,0.)),bed(q+vec2(0.,e)))-h)/e,-q.y-shoreline(q.x));
  place=vec3(q.x,h+textureLod(sandMap,uv,sandLod).x*sandShare(uv),q.y);
#ifdef SHADOW_OF_THINGS
  // Above the flat pieces that the ground is drawn with.
  place.y+=.004;
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
}
