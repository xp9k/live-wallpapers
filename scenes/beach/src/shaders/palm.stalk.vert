// The stalk of a frond. position.x: around, position.y: along; the upper side is hollow near the trunk.
attribute float stalkOf;
varying vec3 palmP,palmN;
varying vec4 palmV; // around, along, dry, clouds
void main(){
  float s=position.y,a=position.x*6.2831853;
  Rib rib=palmRib(stalkOf,s);
  vec2 size=palmStalk(s);
  float c=cos(a),d=sin(a),hollow=d>0.?1.-.75*d*exp(-s*10.):1.15;
#ifndef PALM_CAST
  vec4 at=viewMatrix*vec4(palmFoot+rib.at,1.);
  size=max(size,vec2(.6*-at.z/(projectionMatrix[1][1]*palmScreen.y)));
#endif
  palmP=palmFoot+rib.at+rib.side*c*size.x+rib.up*d*size.y*hollow;
  palmN=normalize(rib.side*c/size.x+rib.up*d/size.y);
  palmV=vec4(d,s,rib.dry,cloudLight(palmFoot+rib.at));
  gl_Position=projectionMatrix*viewMatrix*vec4(palmP,1.);
}
