varying vec3 place,facing,paint;
uniform sampler2D sandShade;
void main(){
  vec3 v=normalize(cameraPosition-place),n=normalize(facing);
  if(dot(n,v)<0.)n=-n;
  vec2 uv=sandUV(place.xz);
  float high=clamp((place.y-bed(place.xz)-texture2D(sandMap,uv).x)/.03,0.,1.);
  vec3 lampHere=lampTint*cloudLight(place)*palmLight(place)*mix(texture2D(sandShade,uv).r,1.,high*.7);
  vec3 sky=skyLight(n)*palmOpen(place)*mix(.45,1.,high);
  // Bright sand lights things from below.
  vec3 below=vec3(.5,.4,.28)*(lampHere*max(.12,toLamp.y)+sky)*(.5-.5*n.y);
  float l=dot(n,toLamp);
  vec3 c=paint*(lampHere*(max(0.,l)*.9+.12*max(0.,.4-abs(l)))+sky+below);
  vec3 h=normalize(toLamp+v);
  float shine=max(paint.r-.3,0.)*1.4,f=.04+.96*pow(1.-clamp(dot(n,v),0.,1.),5.);
  c+=shine*(skyAt(normalize(max(reflect(-v,n),vec3(-1.,.03,-1.))),4.)*f*.6+lampHere*.6*pow(max(0.,dot(n,h)),90.));
  gl_FragColor=vec4(c,1.);
}
