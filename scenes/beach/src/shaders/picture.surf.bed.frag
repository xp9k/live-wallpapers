// The ground of the tank. A broken sand bar before the beach makes the waves break earlier in some places than in
// others, and the water that they pile up runs back through its low parts.
out vec4 made;
void main(){
  vec2 q=surfPlace.xy+gl_FragCoord.xy*surfCell;
  float b=bed(vec2(q.x,-q.y)),r=q.y-shoreline(q.x);
  float bar=.45+.5*sin(q.x*.33+1.3+.8*sin(q.x*.077))+.3*sin(q.x*.71+2.),d=(r-.82*sandbar(q.x))/3.2;
  made=vec4(b+.30*clamp(bar,-.3,1.)*exp(-d*d),0.,0.,1.);
}
