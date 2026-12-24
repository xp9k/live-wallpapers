out vec2 st;
void main(){
  vec2 at=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  st=at*cut.zw+cut.xy;
  gl_Position=vec4(at.x*2.-1.,1.-at.y*2.,0.,1.);
}
