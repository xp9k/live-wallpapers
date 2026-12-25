precision highp sampler2DArray;
uniform sampler2DArray skinMap,reliefMap;
uniform vec4 arm;
varying vec3 at,facing,ahead,upward;
varying vec2 skinAt,tone;
varying float part;
void main(){
  vec4 skin=texture(skinMap,vec3(skinAt,arm.w));
  vec3 relief=texture(reliefMap,vec3(skinAt,arm.w)).rgb;
  bool body=part<.5,eye=part>4.5;
  float open=body||eye?1.:skin.a;
  if(open<.03)discard;
  vec3 look=normalize(cameraPosition-at),n=normalize(facing),side=normalize(cross(ahead,upward));
  if(!body&&!eye)n*=dot(n,look)<0.?-1.:1.;
  if(!eye)n=normalize(n-(body?.62:.4)*((relief.x*2.-1.)*ahead+(relief.y*2.-1.)*upward));
  vec3 albedo=skin.rgb*tone.y*(1.+tone.x*vec3(.35,.05,-.35));
  float d=dot(n,toLight),thin=body||eye?0.:.75*(1.-.4*open),silver=eye?0.:relief.z;
  vec3 beam=lampLight(at,n*sign(d)),around=aroundLight(at,n);
  // Fins let the light through, the skin of the body a little at the edge of the shadow.
  vec3 c=albedo*(1.-.45*silver)*(beam*(max(d,0.)+thin*(.45*max(-d,0.)+.2)+(body?.08*smoothstep(-.4,.2,d):0.))+around);
  // Plates of guanine stand upright in the skin: they mirror the water at the side, so that a fish hardly
  // shows from there, and flash when it rolls in the sun. Their colour turns with the angle.
  if(silver>.02){
    vec3 plate=normalize(n+side*sign(dot(side,n))*.55),r=reflect(-look,plate);
    float turn=abs(dot(plate,look)),shine=max(dot(r,toLight),0.);
    vec3 film=mix(vec3(.5,.82,1.),mix(vec3(.78,1.,.86),vec3(1.,.93,.78),smoothstep(.55,1.,turn)),smoothstep(.15,.6,turn));
    film=mix(film,film*skin.rgb/max(max(skin.r,max(skin.g,skin.b)),.05),.55);
    c+=silver*film*(.42*aroundLight(at,r)+beam*(1.1*pow(shine,9.)+3.*pow(shine,60.)));
  }
  // The wet skin and the clear dome of the eye.
  vec3 r=reflect(-look,n);
  float gleam=max(dot(r,toLight),0.),rim=pow(1.-max(dot(n,look),0.),4.);
  c+=eye?beam*(9.*pow(gleam,240.)+.12*pow(gleam,12.))+.05*aroundLight(at,r)+.12*skyTint*skyFall(at.y)*smoothstep(.75,.95,r.y)
    :(beam*(.1*pow(gleam,14.)+.35*pow(gleam,90.))+(.018+.05*rim)*aroundLight(at,r))*open;
  gl_FragColor=vec4(veil(c,at),open);
}
