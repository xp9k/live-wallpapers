// Nine numbers that hold the light of sky and ground on a sheet of any direction (spherical
// harmonics after Ramamoorthi and Hanrahan, already folded with the cosine).
varying vec2 st;
layout(location=0) out vec4 result;
// Without lightning, which is much shorter than the time until these numbers are made anew.
vec3 seen(vec3 d){return textureLod(skyMap,skyPlace(d),4.).rgb;}
void main(){
  int n=int(gl_FragCoord.x);
  vec3 sum=vec3(0.),ground=vec3(0.);
  // First what falls on level ground, then the sand behind the eye and the sea in front send some back.
  for(int j=0;j<8;j++)for(int i=0;i<24;i++){
    float y=(float(j)+.5)/8.,a=(float(i)+.5)/24.*6.2831853;
    ground+=seen(vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y)))*y*2./192.;
  }
  ground+=lampTint*max(0.,toLamp.y);
  for(int j=0;j<16;j++)for(int i=0;i<24;i++){
    float y=(float(j)+.5)/8.-1.,a=(float(i)+.5)/24.*6.2831853,s=sqrt(1.-y*y);
    vec3 d=vec3(cos(a)*s,y,sin(a)*s);
    vec3 light=y>0.?seen(d):mix(ground*vec3(.05,.10,.12)+.25*seen(vec3(d.x,-y,d.z)),ground*vec3(.40,.32,.23),smoothstep(-.3,.1,d.z));
    float b=n==0?.282095*.282095*3.14159265:n==1?.488603*.488603*2.0943951*d.y:n==2?.488603*.488603*2.0943951*d.z:n==3?.488603*.488603*2.0943951*d.x:
      n==4?1.092548*1.092548*.7853982*d.x*d.y:n==5?1.092548*1.092548*.7853982*d.y*d.z:n==6?.315392*.315392*.7853982*(3.*d.z*d.z-1.):
      n==7?1.092548*1.092548*.7853982*d.x*d.z:.546274*.546274*.7853982*(d.x*d.x-d.y*d.y);
    sum+=light*b;
  }
  result=vec4(sum*4./384.,1.);
}
