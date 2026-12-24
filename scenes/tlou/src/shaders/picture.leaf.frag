uniform sampler2D cards;
in vec2 st,at;
void main(){
  vec4 leaf=texture(cards,at,-.4);
  colour=vec4(tone(leaf.rgb,st,texture(light,st).b),leaf.a);
}
