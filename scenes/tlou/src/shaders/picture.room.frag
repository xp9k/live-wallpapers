in vec2 st;
void main(){
  // Dense greenery behind the panes barely stirs; it ends before the bars.
  float stir=texture(light,st).g*blow;
  vec2 at=st+stir*vec2(sin(time*.9+st.y*7.)*2.5/3840.,sin(time*.7+st.x*9.)*1.5/2160.);
  colour=vec4(tone(texture(room,at,-.4).rgb,st,texture(light,st).b),1.);
}
