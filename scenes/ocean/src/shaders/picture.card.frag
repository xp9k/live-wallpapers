// A coral as it was taken from the three-dimensional reef, in the light of the hour.
uniform sampler2D reef,reefLight,flux;
uniform float direct;
uniform vec3 sunTint;
varying vec2 tile;
varying vec3 site;
varying float shine;
void main(){
  vec4 c=texture2D(reef,tile);
  if(c.a<.03)discard;
  // Share of the sun, answer to the caustics.
  vec2 light=texture2D(reefLight,tile).rg;
  float caustic=texture2D(flux,(site.xz+.44*site.y)*.25).r;
  vec3 a=c.rgb*(1.-light.r*(1.-direct)+direct*light.g*1.5*caustic);
  a+=direct*sunTint*(.08+c.rgb)*.31*shine*smoothstep(.34,.87,caustic);
  gl_FragColor=vec4(finish(a),c.a);
}
