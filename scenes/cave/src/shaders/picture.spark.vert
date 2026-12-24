layout(location=0) in vec4 spark;   // place and strength of a lantern
out vec2 vSeen;
flat out vec4 vSpark;
void main(){
  vSpark=spark;
  // Its light reaches seven tenths of a metre.
  vec2 half_=vec2(1848./2720.,1848./1530.)*.71/max(-spark.z-.7,.5);
  vSeen=seenAt(spark.xyz)+(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*half_;
  gl_Position=onScreen(vSeen);
}
