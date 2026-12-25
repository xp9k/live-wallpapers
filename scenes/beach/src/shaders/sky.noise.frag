// One slice of a volume of noise that repeats in all directions.
varying vec2 st;
layout(location=0) out vec4 result;
uniform float skySlice;
uniform vec4 skyCells; // cells across the volume for each channel, 0: soft noise in alpha
vec3 dice(vec3 p){
  uvec3 v=uvec3(ivec3(p))*uvec3(1664525u,1013904223u,374761393u)+uvec3(1013904223u,2246822519u,3266489917u);
  v+=v.yzx*uvec3(747796405u,2891336453u,1181783497u);v^=v>>16;v+=v.zxy*v.yzx;v^=v>>15;
  return vec3(v&0xffffffu)/16777215.;
}
// Round bulges around scattered points, 1 in their middle and creases of 0 between them.
float billow(vec3 p,float n){
  p*=n;
  vec3 cell=floor(p),f=p-cell;
  float near=9.;
  for(int i=0;i<27;i++){
    vec3 c=vec3(i%3,i/3%3,i/9)-1.,way=c+.08+.84*dice(mod(cell+c,n))-f;
    near=min(near,dot(way,way));
  }
  return 1.-min(1.,near*1.02);
}
float soft(vec3 p,float n){
  p*=n;
  vec3 cell=floor(p),f=p-cell,w=f*f*f*(f*(f*6.-15.)+10.);
  float sum=0.;
  for(int i=0;i<8;i++){
    vec3 c=vec3(i&1,i>>1&1,i>>2&1),g=dice(mod(cell+c,n)+57.)*2.-1.,s=mix(1.-w,w,c);
    sum+=dot(g,f-c)*s.x*s.y*s.z;
  }
  return sum;
}
void main(){
  vec3 p=vec3(st,skySlice);
  float own=skyCells.w,cloudy=own>0.?soft(p,own)+.5*soft(p,own*2.)+.25*soft(p,own*4.):0.;
  result=vec4(billow(p,skyCells.x),billow(p,skyCells.y),billow(p,skyCells.z),clamp(.5+.62*cloudy,0.,1.));
}
