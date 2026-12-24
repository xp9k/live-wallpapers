// Pixels of the painting to the screen. Other screen shapes show a part of it, like "cover".
uniform vec4 cut;
vec4 onScreen(vec2 at){
  vec2 st=(at/vec2(3840.,2160.)-cut.xy)/cut.zw;
  return vec4(st.x*2.-1.,1.-st.y*2.,0.,1.);
}
