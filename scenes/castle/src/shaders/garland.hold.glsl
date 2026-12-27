// Where a thing that hangs on the fir is now, in metres, and where that is in the picture. a: branch, place
// along it, twig, place along that; b: the same for a second twig, share: how much of it. See fir.sway.glsl.
vec3 hung(vec3 p,vec4 a,vec4 b,float share){
  vec3 n=vec3(0.,0.,1.),q=grown(int(a.x),a.y,int(a.z),a.w,p,n);
  return share>0.?mix(q,grown(int(b.x),b.y,int(b.z),b.w,p,n),share):q;
}
const vec3 viewer=vec3(0.,2.3,0.);
// How much of a light comes through the needles before it: they are thin, a light just behind them glimmers
// through, deep in the crown it is gone. Seen over a spot of r points of the picture.
float glimmer(vec2 p,float metres_,float r){
  float all=exp(-max(metres_-firAway(p),0.)*11.);
  for(int i=0;i<4;i++){float a=float(i)*1.5708+.6;all+=exp(-max(metres_-firAway(p+r*vec2(cos(a),sin(a))),0.)*11.);}
  return all*.2;
}
vec3 seen(vec3 p){return vec3(640.+820.*p.x/-p.z,492.-820.*(p.y-2.3)/-p.z,820./-p.z);}   // point, points for a metre
