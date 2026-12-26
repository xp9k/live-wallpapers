// Follows plates.frag, whose main() is called plate() here and paints the place "at".
in vec2 spot;
void main(){
  at=spot;
  plate();
  colour=vec4(colour.rgb/max(colour.a,.01),1.);
}
