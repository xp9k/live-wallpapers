uniform vec4 cut;
out vec2 st,at;               // on the picture from the top left, on the screen
void main(){
  at=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;
  gl_Position=vec4(at*2.-1.,0.,1.);
  st=cut.xy+vec2(at.x,1.-at.y)*cut.zw;
}
