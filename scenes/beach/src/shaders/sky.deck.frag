// The grey deck of bad weather before the eye, in half the size: it is soft.
varying vec2 st;
layout(location=0) out vec4 result;
uniform mat4 skyToWorld;
uniform vec4 skyWindow;
uniform float skyPixel;
uniform vec3 deckLight;
void main(){
  vec4 p=skyToWorld*vec4(skyWindow.xy+st*skyWindow.zw,1.,1.);
  result=deck(normalize(p.xyz/p.w-cameraPosition),deckLight,2.*skyPixel,gl_FragCoord.xy);
}
