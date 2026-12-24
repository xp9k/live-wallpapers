layout(location=0) in vec4 cell;   // a square of the picture with plants in it: left, top, width, height
out vec2 st;
void main(){
  st=cell.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*cell.zw;
  gl_Position=onScreen(st);
}
