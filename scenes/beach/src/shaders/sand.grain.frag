// A square of sand, 1.3 m wide, that repeats: slopes, tone and bits of shell or dark mineral.
varying vec2 st;
uniform float size;
vec4 dice(vec2 cell,float turn){
  uvec3 v=uvec3(ivec3(cell,turn)+3)*uvec3(1664525u,1013904223u,374761393u);
  v+=v.yzx*v.zxy;v^=v>>16u;v+=v.yzx*v.zxy;
  return vec4(v&0xffffu,(v.x>>16u)^(v.y>>16u))/65535.;
}
// Grains of one size: how high they stand at a point, and which grain it is.
float heap(vec2 p,float cells,float share,float turn,out vec4 grain){
  vec2 at=p*cells,home=floor(at);
  float high=0.;grain=vec4(.5);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cell=home+vec2(i,j);
    vec4 d=dice(mod(cell,cells),turn);
    if(d.w>share)continue;
    vec2 off=at-cell-.2-.6*d.xy;
    float a=d.z*6.2832,len=1.+.8*fract(d.z*7.3);
    off=mat2(cos(a),-sin(a),sin(a),cos(a))*off*vec2(1.,len);
    // No grain is round.
    float bent=1.+.22*sin(atan(off.y,off.x+1e-5)*3.+d.y*40.)+.2*sin(atan(off.y,off.x+1e-5)*5.+d.x*40.);
    float h=(1.-dot(off,off)*bent/.36)*(.6+.4*fract(d.x*9.7));
    if(h>high){high=h;grain=dice(mod(cell,cells),turn+17.);}
  }
  return high;
}
float soft(vec2 p,float cells,float turn){
  vec2 at=p*cells,home=floor(at),f=at-home;
  f=f*f*(3.-2.*f);
  vec4 c=vec4(dice(mod(home,cells),turn).x,dice(mod(home+vec2(1.,0.),cells),turn).x,dice(mod(home+vec2(0.,1.),cells),turn).x,dice(mod(home+1.,cells),turn).x);
  return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y)-.5;
}
vec4 look(vec2 p,out float tone,out float bit){
  vec4 a,b,c,d;
  float fine=heap(p,430.,1.,1.,a),mid=heap(p,240.,.34,2.,b),big=heap(p,131.,.07,3.,c),flake=heap(p,97.,.009,4.,d);
  float lumps=soft(p,24.,5.)+.7*soft(p,57.,6.)+.6*soft(p,121.,7.)+.55*soft(p,223.,10.);
  // Heights in millimetres.
  float high=1.*fine+2.*mid+2.6*big+1.6*smoothstep(0.,.5,flake)+2.4*lumps;
  tone=.4*(a.x-.5)*step(.01,fine)+.45*(b.x-.5)*step(.1,mid)+.4*(c.x-.5)*step(.1,big)+.2*lumps+.07*soft(p,9.,8.)+.05*soft(p,4.,9.);
  // Light falls less deep between the grains.
  tone+=.16*(fine-.45);
  bit=0.;
  if(mid>.1&&b.z>.94)bit=b.y>.45?.8:-.8;
  if(big>.1&&c.z>.78)bit=c.y>.45?.8:-.6;
  if(flake>.05)bit=d.y>.25?.9:-.5;
  return vec4(high);
}
void main(){
  float tone,bit,t,b,e=.5/size;
  float here=look(st,tone,bit).x;
  vec2 slope=vec2(look(st+vec2(e,0.),t,b).x-look(st-vec2(e,0.),t,b).x,look(st+vec2(0.,e),t,b).x-look(st-vec2(0.,e),t,b).x)/(1300./size);
  gl_FragColor=vec4(clamp(slope,-2.,2.)*.25+.5,tone+.5,bit*.5+.5);
}
