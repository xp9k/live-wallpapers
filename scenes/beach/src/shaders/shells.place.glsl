attribute vec2 anchor;  // where a thing lies, world xz; its position is an offset from there
attribute float drape; // 1: soft, follows the ground under every point. 0: stiff, lies on the ground at its anchor
uniform float sandLod;
float sandGround(vec2 q){vec2 uv=sandUV(q);return bed(q)+textureLod(sandMap,uv,sandLod).x*sandShare(uv);}
vec3 shellsPlace(){
  vec2 slope=textureLod(sandMap,sandUV(anchor),2.5).yz;
  float base=mix(sandGround(anchor)+dot(slope,vec2(position.x,-position.z)),sandGround(anchor+position.xz),drape);
  return vec3(anchor.x,base,anchor.y)+position;
}
