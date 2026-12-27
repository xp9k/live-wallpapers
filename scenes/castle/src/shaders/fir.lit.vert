// Sun or moon at the foot and at the tip of a moved shoot, light of the lamps there: once for the shoot.
layout(location=0) in vec4 spot;
layout(location=1) in vec4 spin;
out vec4 reach;
void main(){
  vec3 way=vec3(2.*(spin.x*spin.y-spin.w*spin.z),1.-2.*(spin.x*spin.x+spin.z*spin.z),2.*(spin.y*spin.z+spin.w*spin.x))*spot.w*.2;
  vec2 here=room(spot.xyz+way*.5);
  bool day=here.x>.004&&lampTone.g>.002;
  float own=fract(float(gl_VertexID)*.618034);
  reach=vec4(day?here.x*vec2(sunlit(spot.xyz+way*.1,own,4),sunlit(spot.xyz+way,own+.5,4)):vec2(0.),here.y,0.);
  gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;
}
