uniform float t;
const float tau=6.2831853;
// Integer directions give a periodic four-metre patch.
void swell(vec2 p, vec2 k, float a, float omega, inout vec3 offset, inout vec2 slope){
  float w=dot(k,p)*tau*.25 + omega*t;
  offset += a*vec3(normalize(k)*cos(w)*.62,sin(w));
  slope += k*(tau*.25*a*cos(w));
}
void sea(vec2 p,out vec3 offset,out vec2 slope){
  p+=vec2(.127,-.043)*t;
  offset=vec3(0); slope=vec2(0);
  swell(p,vec2(2,1),.048,.75,offset,slope);
  swell(p,vec2(-1,4),.024,1.08,offset,slope);
  swell(p,vec2(5,-3),.015,.97,offset,slope);
  swell(p,vec2(4,7),.009,-1.23,offset,slope);
  swell(p,vec2(9,1),.006,1.45,offset,slope);
  swell(p,vec2(-6,10),.004,1.72,offset,slope);
  swell(p,vec2(11,8),.0025,-1.93,offset,slope);
}
