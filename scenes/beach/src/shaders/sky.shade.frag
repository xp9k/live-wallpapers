// Share of the lamp that comes through the clouds to every point of the ground.
varying vec2 st;
layout(location=0) out vec4 result;
void main(){
  vec2 v=st*2.-1.;
  float far=min(length(v),.985);
  vec2 q=v/max(length(v),1e-4)*600.*far/(1.-far);
  float up=max(toLamp.y,.012),sum=0.;
  vec3 more;
  vec3 d=normalize(vec3(toLamp.x,up,toLamp.z));
  float from=reachTo(d.y,BASE),to=min(reachTo(d.y,CEILING),60e3),t=from;
  for(int i=0;i<40;i++){
    if(t>to)break;
    vec3 p=along(d,t);
    p.xz+=q;
    float deep=inside(p,45.,false,more),dense=smoothstep(0.,more.y+20.,deep),way=max(dense>.001?40.:more.x*.9,45.);
    sum+=dense*way;
    t+=way;
  }
  // A cloud still sends a part of its light on.
  result=vec4(.2+.8*exp(-sum*DENSE*.14));
}
