out vec2 at;   // pixel of the painting
void main(){
  vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  at=(cut.xy+cut.zw*vec2(q.x*.5+.5,.5-q.y*.5))*size;
  gl_Position=vec4(q,0.,1.);
}
