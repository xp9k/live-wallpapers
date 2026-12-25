// Slopes of the surface at every point of the two tiles of sea-waves.js: waves in xy, ripples in zw.
varying vec2 st;
uniform vec4 broad[LONG],small[SHORT]; // whole waves on both sides of the tile, slope by their number, phase
void main(){
  // Crests are sharper than troughs: the water at the surface also moves to and fro.
  vec2 p=6.2831853*st,push=vec2(0.);
  for(int i=0;i<LONG;i++){
    vec4 w=broad[i];
    push+=w.xy*(w.z*inversesqrt(dot(w.xy,w.xy))*sin(dot(w.xy,p)+w.w));
  }
  vec2 q=p-1.15*push,a=vec2(0.),b=vec2(0.);
  for(int i=0;i<LONG;i++){vec4 w=broad[i];a+=w.xy*(w.z*sin(dot(w.xy,q)+w.w));}
  for(int i=0;i<SHORT;i++){vec4 w=small[i];b+=w.xy*(w.z*sin(dot(w.xy,p)+w.w));}
  gl_FragColor=vec4(a,b);
}
