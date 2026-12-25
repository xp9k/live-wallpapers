uniform sampler2D flux;
uniform vec2 sourceAngle;
uniform float fluxLod,direct;
uniform vec4 cycle;
uniform int steps;
// Integrate single scattering through the volume below a sunlit patch.
// Coordinates are in metres, with positive z pointing into the scene.
float scatter(vec2 ray,float depth){
  float center=2.1/sourceAngle.y;
  vec2 patchCenter=vec2(sourceAngle.x*center,center);
  vec3 light=refract(normalize(vec3(-sourceAngle.x*.82,.12,-1.)),vec3(0,0,1),1./1.333);
  vec2 slope=light.xy/-light.z;
  float nearZ=center-2.25;
  float farZ=min(depth,center+2.25);
  if(farZ<=nearZ || (direct+cycle.w)<.001) return 0.;
  float ds=(farZ-nearZ)/float(steps);
  float sum=0.;
  for(int i=0;i<18;i++){
    if(i>=steps)break;
    float z=nearZ+(float(i)+.5)*ds;
    float h=max(0.,2.1-ray.y*z);
    vec2 foot=vec2(ray.x*z,z)-slope*h;
    vec2 delta=foot-patchCenter;
    // The projected footprint broadens with distance from the waves.
    float spread=1.+.38*h;
    vec2 p=delta/vec2(.87*spread,1.04);
    float window=exp(-dot(p,p));
    // Most samples lie outside the sunlit patch and add nothing visible.
    if(window<.004)continue;
    vec2 uv=vec2(foot.x-delta.x*(1.-1./spread),-foot.y)*.25;
    float lod=fluxLod+1.63+min(h*.64,2.4);
    float energy=textureLod(flux,uv,lod).r;
    // Finer shapes near the water line diffuse with depth.
    float streak=textureLod(flux,uv*vec2(1.81,.36),lod+.45).r;
    float focused=smoothstep(.074,.455,energy)*(.68+1.14*smoothstep(.07,.31,streak));
    float extinction=exp(-.51*h-.088*z);
    sum+=window*extinction*(.14+focused*2.7)*smoothstep(.0,.54,h);
  }
  return ds*sum;
}
