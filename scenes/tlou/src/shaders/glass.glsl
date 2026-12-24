uniform sampler2D dirt;
float density;
// Adds what the sheet itself does: it swallows a little light and mirrors the reveal and the
// curtain on the right, which lie in the direction of the reflected eye ray.
void finish(inout vec3 light,inout float opacity,vec3 site,vec3 facing,vec3 sky){
  vec3 ray=normalize(site-cameraPosition),n=dot(ray,facing)>0.?-facing:facing;
  float grazing=max(0.,1.-abs(dot(ray,n))),mirror=.05+.95*pow(grazing,5.);
  vec3 way=reflect(ray,n);
  vec2 hit=site.yz+way.yz*max(0.,3.4-site.x)/max(.2,way.x);
  float seen=.10+.55*smoothstep(-.4,-.25,hit.y)*(1.-smoothstep(-.06,.1,hit.y));
  vec3 image=sky*seen*vec3(.30,.29,.24)*(.8+.35*sin(hit.x*9.+2.*sin(hit.x*23.)));
  float veil=1.-(1.-density)*.95;
  light=(light*density+image*mirror*2.*(1.-density))/veil;
  opacity=veil;
}
