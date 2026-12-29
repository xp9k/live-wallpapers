// The clear air in a direction, with the aureoles of sun and moon. Its tables have one size only: a look
// without gradients lets Direct3D keep the loops of sky.open.frag as loops.
uniform sampler2D skyClear,skySunHaze,skyMoonHaze;
vec3 airAt(vec3 d){
  vec2 at=skyPlace(d);
  // Without the moon only the stars and the glow of the air itself light the night, most near the horizon.
  // After sunset the low aerosol layer enters shadow first. The broad glow
  // remains, while the narrow aureole and its reflection die with the disc.
  float cSun=dot(d,toSun),sunHaze=mix(lobe(cSun,.70),miePhase(cSun),smoothstep(-lampRadius,lampRadius,toSun.y));
  vec3 c=phase.w*vec3(.0072,.0115,.0185)*(.55+.9*exp(-6.*max(0.,d.y)))+textureLod(skyClear,at,0.).rgb
    +textureLod(skySunHaze,at,0.).rgb*sunHaze+textureLod(skyMoonHaze,at,0.).rgb*miePhase(dot(d,toMoon));
  // Three colours give a green sky between the yellow and the blue, the whole spectrum a pale one.
  // Only the dusk has a breath of green.
  float green=c.g-.5*(c.r+c.b);
  c.g-=green*(green>0.?.55-.4*phase.z:.4*phase.z);
  return c;
}
