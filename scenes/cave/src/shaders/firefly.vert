attribute vec4 at;      // place, size of the lantern
attribute vec4 glow;    // brightness, number of the fly 0..1, wings beating 0..1, unused
uniform vec2 pixel;     // size of a pixel at one metre
varying vec2 vPlace;    // metres from the lantern on the picture plane
varying vec4 vGlow;
varying float vPixel,vSize;
const float reach=.085;
void main(){
  vec4 centre=viewMatrix*vec4(at.xyz,1.);
  // Those that come close to the eye stay small, as a camera set for the room shows them.
  float close=clamp(-centre.z/5.,.2,1.);
  vSize=at.w*close;
  vPixel=pixel.y*-centre.z;
  vPlace=position.xy*(reach+vPixel*2.);
  vGlow=glow;
  centre.xy+=vPlace;
  gl_Position=projectionMatrix*centre;
}
