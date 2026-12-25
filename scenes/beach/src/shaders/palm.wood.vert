// Trunk, heart of the crown, nuts and roots.
// woodKind: 0 bark, 1 fibre, 2 smooth nut, 3 root: its height counts from the ground below it.
attribute vec3 woodTint;
attribute vec2 woodKind; // kind, open sky
uniform sampler2D palmBark;
uniform vec2 palmLean;
uniform float palmTall;
varying vec3 palmP,palmN,palmC;
varying vec4 palmV; // uv, kind, open sky
varying float palmCloud;
void main(){
  vec3 p=position;
  if(woodKind.x<.5)p+=normal*.016*(textureLod(palmBark,uv,1.).a-.75);
  float k=max(0.,p.y/palmTall);
  p.xz+=palmLean*(k<1.?k*k*(1.5-.5*k):1.5*k-.5);
  p+=palmFoot;
#ifndef PALM_CAST
  // Strands thinner than a pixel would break into dots.
  if(woodKind.x>1.5)p+=normal*.3*-(viewMatrix*vec4(p,1.)).z/(projectionMatrix[1][1]*palmScreen.y);
#endif
  if(woodKind.x>2.5)p.y=position.y+bed(p.xz);
  palmP=p;
  palmN=normal;
  palmC=woodTint;
  palmV=vec4(uv,woodKind);
  palmCloud=cloudLight(p);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
