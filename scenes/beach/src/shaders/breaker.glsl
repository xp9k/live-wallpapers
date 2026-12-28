// Sections of breaking waves, computed from the equations of the flow: see build/breaker. The front stands still at x = 0.
uniform highp sampler2D breakerMap; // 128 places along the surface, 64 moments, 3 kinds one above another
const float BREAKER_FIRST=-6.,BREAKER_LAST=14.;
// u: 0..1 along the surface from the sea over the back, .40 the crest, .60 the tip of the lip, .80 the deepest point of the
// hollow, to the trough before the wave. After the blow .60 is the top of the splash. tau: time since the lip struck in units
// of sqrt(H/g). kind: 0 spilling, 1 strong plunger. Gives x towards shore and y above the trough in units of the height H of
// the wave, z air in the water 0..1, w thickness of the sheet, in H too.
vec4 breakerAt(float u,float tau,float kind){
  float t=asinh(clamp(tau,BREAKER_FIRST,BREAKER_LAST)/1.5);
  float row=BREAKER_ROW+(t<0.?t*BREAKER_STEPS.x:1.+t*BREAKER_STEPS.y); // two rows for the contact: the marks move at once, the shape does not
  float k=clamp(kind,0.,1.)*2.,n=min(floor(k),1.);
  vec2 at=vec2((clamp(u,0.,1.)*127.+.5)/128.,(row+.5)/192.);
  return mix(textureLod(breakerMap,at+vec2(0.,n/3.),0.),textureLod(breakerMap,at+vec2(0.,(n+1.)/3.),0.),k-n);
}
// x: distance of the contact from x = 0 towards shore, y: height that the lip falls, z: speed of the lip at the contact,
// w: speed of the splash that rises. Units H and sqrt(g H).
vec4 breakerLip(float kind){
  float k=clamp(kind,0.,1.)*2.;
  return k<1.?mix(BREAKER_LIP[0],BREAKER_LIP[1],k):mix(BREAKER_LIP[1],BREAKER_LIP[2],k-1.);
}
