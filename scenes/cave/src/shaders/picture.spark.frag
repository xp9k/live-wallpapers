uniform sampler2D sky;
in vec2 vSeen;
flat in vec4 vSpark;
out vec4 colour;
// The light of a firefly on the rock and the furniture around it.
void main(){
  float z=metres(vSeen);
  vec3 at=vec3((vSeen.x*2720.-1360.)/1848.*z,1.57-(vSeen.y*1530.-728.)/1848.*z,-z),to=vSpark.xyz-at;
  float near=dot(to,to);
  if(near>.5)discard;
  // What the sky lights well is pale and open.
  vec3 pale=min(pow(texture(sky,vSeen).rgb,vec3(2.2))*.75,vec3(.6));
  vec3 e=vec3(.62,1.,.10)*vSpark.w*.4*pow(1.-near*2.,2.)/(near+.004)*.3183*.6;
  colour=vec4(film(e*pale),1.);
}
