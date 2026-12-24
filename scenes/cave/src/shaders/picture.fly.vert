layout(location=0) in vec4 fly;     // place, size of the lantern
layout(location=1) in vec4 glow;    // brightness, number, wings, unused
uniform float pixels;
out vec2 vPlace,vAt;
out vec4 vGlow;
out float vPixel,vSize;
void main(){
  float far=-fly.z,close=clamp(far/5.,.2,1.);
  vSize=fly.w*close;
  vPixel=far/pixels;
  vPlace=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*(.085+vPixel*2.);
  vGlow=glow;
  vAt=seenAt(fly.xyz);
  gl_Position=onScreen(seenAt(vec3(fly.xy+vPlace,fly.z)));
}
