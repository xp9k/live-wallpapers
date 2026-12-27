#version 300 es
// One slice of a cube of noise that joins at its borders. red: soft, green: round heaps, blue: finer heaps, alpha: fine soft.
precision highp float;precision highp int;
out vec4 colour;
uniform float slice;
uvec3 mixed(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 chance(ivec3 c,int n){c=((c%n)+n)%n;return vec3(mixed(uvec3(c+n*7))>>8u)/16777216.;}
float heaps(vec3 p,int n){
  vec3 q=p*float(n),f=fract(q);ivec3 c=ivec3(floor(q));float d=9.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 o=ivec3(x,y,z);vec3 r=vec3(o)+chance(c+o,n)-f;d=min(d,dot(r,r));}
  return 1.-min(1.,sqrt(d));
}
float soft(vec3 p,int n){
  vec3 q=p*float(n),f=fract(q),u=f*f*f*(f*(f*6.-15.)+10.);ivec3 c=ivec3(floor(q));float s=0.;
  for(int i=0;i<8;i++){ivec3 o=ivec3(i&1,i>>1&1,i>>2);vec3 g=normalize(chance(c+o,n)*2.-1.+1e-4),w=mix(1.-u,u,vec3(o));s+=w.x*w.y*w.z*dot(g,f-vec3(o));}
  return s;
}
void main(){
  vec3 p=vec3(gl_FragCoord.xy/128.,slice);
  float a=.5+.75*(soft(p,4)+.5*soft(p,8)+.25*soft(p,16)),b=.5+.75*(soft(p,8)+.5*soft(p,16)+.25*soft(p,32));
  colour=vec4(a,heaps(p,4)*.6+heaps(p,8)*.27+heaps(p,16)*.13,heaps(p,8)*.55+heaps(p,16)*.29+heaps(p,32)*.16,b);
}
