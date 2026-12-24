// Cloth moves by a mixture of the recorded shapes: across, down and light.
layout(location=0) in vec2 point;
SHAPES
uniform float shares[COUNT];
uniform vec4 area;
uniform int layer;               // 0 left curtain, 1 right curtain, 2 its shadow
out vec2 st,at,seen;
out float shine;
void main(){
  vec3 move=MIXED;
  // The cloth goes on beyond the picture: no gap may open at its border.
  move.y*=smoothstep(0.,300.,point.y)*(1.-smoothstep(2060.,2160.,point.y));
  shine=exp(move.z/60.);
  st=point/vec2(3840.,2160.);
  at=(point-area.xy)/area.zw;
  vec2 to=point+move.xy+(layer==2?vec2(14.,6.):vec2(0.));
  seen=to/vec2(3840.,2160.);
  gl_Position=onScreen(to);
}
