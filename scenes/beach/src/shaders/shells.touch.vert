// A soft patch around everything that lies on the sand: less of the sky reaches the ground there.
attribute vec4 spot; // centre xz, half sizes
varying vec2 at;
uniform float sandLod;
void main(){
  at=position.xy;
  vec2 q=spot.xy+position.xy*spot.zw,uv=sandUV(q);
  gl_Position=projectionMatrix*viewMatrix*vec4(q.x,bed(q)+textureLod(sandMap,uv,sandLod).x*sandShare(uv),q.y,1.);
}
