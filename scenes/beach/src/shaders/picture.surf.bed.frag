out vec4 made;
void main(){
  vec2 q=surfPlace.xy+gl_FragCoord.xy*surfCell;
  float b=bed(vec2(q.x,-q.y));
  made=vec4(b,0.,0.,1.);
}
