varying vec2 disc;
varying vec3 at;
varying float shown;
void main(){
  float r=length(disc),edge=fwidth(r);
  float inside=(1.-smoothstep(1.-1.5*edge,1.,r))*shown;
  if(inside<=0.)discard;
  vec3 n=vec3(disc,sqrt(max(0.,1.-r*r))),v=normalize(at-cameraPosition),m=reflect(v,n);
  // Beyond the critical angle the wall of air is a mirror: a silver rim, clear in the middle.
  float mirror=mix(.04,1.,smoothstep(.62,.76,r));
  vec3 beam=lampTint*lampFall(at.y),sky=skyTint*skyFall(at.y);
  vec3 seen=waterGlow(m,9.)+.3*(beam*toLight.y+sky)*smoothstep(.1,-.6,m.y);
  // The bright window of the surface straight above, and the lamp itself.
  seen+=(sky*3.2+beam*.6)*smoothstep(.5,.75,m.y)+beam*9.*pow(max(dot(m,toLight),0.),90.);
  float a=inside*mirror;
  vec3 v2=at-cameraPosition;
  float s=length(v2);
  gl_FragColor=vec4((seen*exp(-waterLoss*s)+waterGlow(v2/s,s))*a+beam*inside*.5*pow(max(dot(n,normalize(vec3(-.35,.62,.7))),0.),60.),a);
}
