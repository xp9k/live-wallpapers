// How soft bodies take the light. thin: share that comes through, open: light in the crevices.
// Gives the light on the skin and, for the down of polyps along the outline, the light around it.
void softLight(vec3 p,vec3 n,float thin,float open,out vec3 skin_,out vec3 rim){
  float d=dot(n,toLight);
  vec3 m=n*(d<0.?-1.:1.);
#ifdef POINTS
  // One sample of the shadow: between the points the light is smooth anyway.
  vec3 beam=lampTint*lampFall(p.y)*caustic(p)*shadeSoft(p+m*.022);
#else
  vec3 beam=lampLight(p,m);
#endif
  beam*=.45+.55*open;
  vec3 round=aroundLight(p,n)*open;
  skin_=beam*(max(d,0.)+thin*(.4*max(-d,0.)+.16))+round;
  rim=.35*beam+.5*round;
}
