// The ground of the tank. A broken sand bar in front of the beach, too deep to be seen, makes the
// waves break earlier in some places than in others.
out vec4 ground_;
void main(){
  vec2 q=place(gl_FragCoord.xy);
  float r=-q.y-shoreline(q.x);
  float bar=.45+.5*sin(q.x*.33+1.3+.8*sin(q.x*.077))+.3*sin(q.x*.71+2.);
  float crest=12.+2.6*sin(q.x*.19+.9),d=(r-crest)/3.6;
  ground_=vec4(bed(q)+.36*clamp(bar,-.3,1.)*exp(-d*d),0.,0.,1.);
}
