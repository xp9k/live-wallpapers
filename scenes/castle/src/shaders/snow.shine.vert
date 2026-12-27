// The light on every flake, once for all its corners. It changes slowly: a quarter of them in every frame.
layout(location=0) in vec4 here;
out vec4 shine;
void main(){
  shine=vec4(air(snowlight(here.xyz,1.),max(-here.z,.1)),1.);
  gl_Position=vec4(0.);
}
