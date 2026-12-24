uniform sampler2D panes;
in float alpha;
in vec2 st;
in float size;
out vec4 colour;
void main(){
  vec2 q=gl_PointCoord-.5;
  float r=length(q)*2.,core=exp(-r*r*60.),halo=exp(-r*r*3.2)*(1.-smoothstep(.55,1.,r));
  // Bars and frame stand in front of them.
  float open=texture(panes,st+q*size*vec2(.5625,1.)).r;
  colour=vec4(mix(vec3(.72,.95,.35),vec3(1.,1.,.75),core)*(core+halo*.8)*alpha*(.12+.88*open),0.);
}
