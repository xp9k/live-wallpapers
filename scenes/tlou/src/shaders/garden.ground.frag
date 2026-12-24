varying vec3 at;
varying vec4 air;
uniform sampler2D noise;
void main(){
  // The house of the wallpaper stands here.
  if(at.z>-.36&&at.z<9.&&abs(at.x-1.7)<7.)discard;
  float field=texture2D(noise,at.xz*.013).r,tuft=texture2D(noise,at.xz*.11,1.).g,blade=texture2D(noise,at.xz*.9,1.).b;
  vec3 grass=mix(vec3(.042,.068,.016),vec3(.115,.12,.045),smoothstep(.3,.75,field*.6+tuft*.4));
  grass*=.55+.5*tuft+.4*blade;
  vec3 light=lampLight*max(0.,toLamp.y)*(.45+.5*tuft)/3.1416+dome*.8;
  gl_FragColor=vec4(mix(grass*light,air.rgb,air.a),1.);
}
