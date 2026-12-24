// Light of the hour, the same for all layers.
uniform sampler2D room,light;    // light: r shadow of the right curtain, g greenery, b brightness
uniform float time,blow,day,gold,bright;
out vec4 colour;
// The painting was made at noon. shine: how bright its surroundings are.
vec3 tone(vec3 c,vec2 st,float shine){
  // A thin cloud passes now and then.
  c*=mix(1.,.985+.01*sin(time*.14)+.006*sin(time*.31+1.8),smoothstep(.2,.64,st.x));
  vec2 ray=st-vec2(.76,-.13);
  float slope=ray.x/max(.1,ray.y);
  float beam=pow(.5+.5*sin(slope*37.+.16*sin(time*.22)),12.)*exp(-pow((slope+.38)*2.3,2.));
  c+=vec3(.92,.9,.68)*beam*smoothstep(.1,.44,st.y)*(1.-smoothstep(.72,1.05,st.y))*.007*day*(1.+2.5*gold);
  c*=mix(vec3(1.),vec3(1.08,.93,.74),gold);
  // Cold moonlight: the window stays the brightest place.
  vec3 moon=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.3)*vec3(.62,.74,1.)*(.19+.5*shine*shine);
  c=mix(moon,c,day)*bright;
  // Grain finer than a step of the screen keeps the dark wall free of bands.
  return max(c,0.)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
}
