uniform vec2 sourceAngle;
uniform vec4 cycle;
uniform float direct;
uniform vec3 sunTint;
// Light of the sea from below. ray: from the eye, angle: the same as a slope, slope: of the wave.
vec3 seaLight(vec3 ray,vec2 angle,vec2 slope){
  vec3 n=normalize(vec3(slope.x,-1.,slope.y));
  float incidence=max(0.,-dot(ray,n));
  // Refraction through the water/air boundary, including the critical angle.
  vec3 sky=refract(ray,n,1.333);
  vec3 reflected=reflect(ray,n);
  float window=smoothstep(.633,.68,incidence);
  float skyLight=.54+.46*abs(sky.y);
  float facing=clamp(-reflected.y,0.,1.);
  vec2 fromSun=angle-sourceAngle;
  float r=length(fromSun);
  float halo=exp(-r*5.7);
  float fold=smoothstep(.3,.74,incidence);
  vec3 deep=vec3(.001,.052,.134)+vec3(.002,.072,.126)*facing;
  vec3 light=deep+vec3(.002,.105,.139)*fold;
  float rim=smoothstep(.502,.624,incidence);
  light+=vec3(.009,.17,.22)*rim+window*skyLight*vec3(.19,.62,1.14)*sunTint;
  light+=sunTint*(direct+cycle.z*.36)*halo*(.19+.38*fold);
  vec2 flash=fromSun+slope*vec2(.58,.42);
  float glints=exp(-dot(flash,flash)*811.);
  float silver=exp(-abs(incidence-.628)*58.);
  light+=vec3(.37,.75,1.)*silver*(.31+.62*halo*direct);
  light+=sunTint*direct*(glints*3.1+1.55*exp(-r*r*395.)+window*halo*3.1);
  light+=vec3(.42,.85,1.6)*cycle.w*(glints*1.3+2.7*exp(-r*r*850.));
  light+=sunTint*halo*(cycle.y+cycle.z)*(.55+1.55*rim);
  return light;
}
