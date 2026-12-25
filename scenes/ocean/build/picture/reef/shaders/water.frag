uniform sampler2D lagoon, zones, details, flux, contact;
uniform float t;
uniform vec4 cycle;
uniform vec2 sourceAngle;
uniform float direct;
uniform vec3 sunTint;
uniform vec3 shadows[2];
varying vec2 st;
varying vec3 world;
void main(){
  vec3 m=texture2D(zones,st).rgb;
  vec2 uv=st;
  uv.x+=.00029*m.r*sin(uv.y*117.+t*.73+sin(uv.x*72.+t));
  vec3 c=texture2D(lagoon,uv).rgb;
  c=mix(c,waterColumn(st.y),m.r);
  vec4 mat=texture2D(details,st);
  vec2 n=mat.xy*2.-1.;
  // Project down on the floor, obliquely onto the reef walls.
  vec2 floorUV=(st-vec2(.5,.51))*vec2(1.5,1.)*1.62/max(.09,.51-st.y);
  floorUV.y=1.62/max(.09,.51-st.y);
  vec2 rock=world.xz+world.y*vec2(.31,.76)+n*.06;
  float a=textureLod(flux,(floorUV+vec2(sourceAngle.x,0.)*1.3)*.366,1.52).r;
  float key=direct+.18*cycle.w;
  if(m.g>.01){
    for(int i=0;i<2;i++){
      vec3 fish=shadows[i];
      vec2 delta=(vec2(floorUV.x,-floorUV.y)-fish.xz-vec2(-sourceAngle.x,-.27)*(fish.y+1.62))*vec2(4.6,4.);
      c*=1.-.27*key*m.g*exp(-dot(delta,delta));
    }
  }
  float b=texture2D(flux,rock*.25).r;
  float focus=mix(b,a,m.g);
  float power=mix(.38,1.49,m.g)*mat.a*(1.-m.r)*key;
  c*=1.+key*(1.-m.r)*clamp(n.x*(sourceAngle.x+.37)*1.45,-.57,.54);
  float shine=smoothstep(.161,.68,focus);
  c*=1.+power*(focus-.19)*.66;
  c+=sunTint*vec3(1.,.94,.76)*power*shine*(.17+.54*c.g)*(1.13-.48*mat.b);
  c*=mix(1.,texture2D(contact,st).r,.89*(1.-m.r));
  gl_FragColor=vec4(c,1.);
}
