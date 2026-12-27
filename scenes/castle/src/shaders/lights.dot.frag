// A small light: a crisp heart, and round it the little shine that a lens and the frosty air give it.
in vec2 off;
in vec2 edge;
flat in vec4 light;
flat in float wide;
uniform vec4 glare;      // strength of the heart, of the near shine, of the wide one, steepness of the wide one
out vec4 colour;
void main(){
  float d=length(off),r=d/wide,rim=max(1.-dot(edge,edge),0.);
  float heart=clamp(wide+.5-d,0.,1.)*glare.x*min(light.a*1.3,1.);
  vec3 c=light.rgb*(glare.y*exp(-r*r*.42)+glare.z*rim*rim/(1.+r*r*glare.w))*light.a;
  // The heart hides what is behind it, the shine is only added.
  colour=vec4(toScreen(mix(light.rgb,vec3(1.,.90,.70),.55)*1.5*light.a)*heart+toScreen(c)*(1.-heart),heart);
}
