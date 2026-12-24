// film: r how hard a flake holds, g relief of the coat, b dirt and cracks, a bare wood.
uniform sampler2D film;
const vec2 texel=vec2(1./2048.,1./1024.);
// Height of the surface in millimetres: wood, an old undercoat, the last coat.
float height(vec4 m,float worn,float soft,out float under,out float cover){
  cover=smoothstep(worn-soft,worn+soft,m.r);
  under=smoothstep(worn+.04-soft,worn+.04+soft,m.r);
  return mix(1.1*m.a,.5+3.2*(m.g-.5)+.35*under,cover);
}
