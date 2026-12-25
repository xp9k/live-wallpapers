// The cumulus all around, for reflections and for the light of the sky.
varying vec2 st;
layout(location=0) out vec4 light;
layout(location=1) out vec4 distance_;
void main(){
  vec3 d=skyToward(st);
  float where;
  light=cumulus(d,.0035,.5,where);
  light=throughAir(light,d,where,airAt(d));
  distance_=vec4(where*1e-3,0.,0.,1.);
}
