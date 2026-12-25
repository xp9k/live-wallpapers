uniform sampler2D specimens,flux;
uniform vec2 sourceAngle;
uniform float direct;
uniform vec3 sunTint;
varying vec2 tile;
varying vec3 site,tint;
varying float species,height;
void main(){
  vec3 albedo=texture2D(specimens,tile,-.46).rgb;
  // Remove the chroma key in the atlas, including its filtered boundary.
  float blue=albedo.b-max(albedo.r,albedo.g);
  vec3 n=normalize(cross(dFdx(site),dFdy(site)));
  float keyMask=smoothstep(.03,.24,albedo.r);
  if(blue>.405||albedo.r<.054)discard;
  albedo.b=min(albedo.b,albedo.r*(species==0.?.68:1.13));
  albedo.rg/=1.-.43*max(0.,blue);
  vec3 c=pow(max(albedo,vec3(0)),vec3(2.2))*tint;
  vec3 key=normalize(vec3(sourceAngle.x,1.,.52));
  float light=max(0.,dot(n,key));
  float caustic=texture2D(flux,(site.xz+.44*site.y)*.25).r;
  float occlusion=.26+.74*smoothstep(.04,.64,height);
  c*=occlusion*(.57+direct*(.48*light+.44*caustic));
  c+=direct*sunTint*(.08+c)*.31*smoothstep(.34,.87,caustic);
  c+=vec3(.008,.023,.027)*(1.-keyMask);
  float d=max(0.,-site.z-1.6);
  vec3 absorption=exp(-d*vec3(.22,.105,.083));
  c=mix(vec3(.002,.126,.217),c,absorption);
  gl_FragColor=vec4(c,1.);
}
