// From the light of a point to the colour on the screen.
uniform sampler2D beams;
uniform vec2 pixel;
uniform float bright;
varying vec3 keep,grey,blush,veil,shaft;
vec3 finish(vec3 c){
  float l=dot(c,vec3(.21,.72,.07));
  c=c*keep+l*grey+min(1.,l*3.)*blush+veil+shaft*texture2D(beams,gl_FragCoord.xy*pixel).r;
  c*=vec3(1.015,1.008,1.)*bright;
  c=min(c,.88+(.12*(1.-exp(-max(c-.88,0.)*8.33))));
  c=mix(1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
  // Hides the steps between the dark blues.
  return c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
}
