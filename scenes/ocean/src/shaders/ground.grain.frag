// A square metre of coral sand that repeats: height in millimetres, tone and bits of shell or dark mineral.
varying vec2 st;
uniform int nine; // a loop of unknown length is not unrolled: that would take the compiler a second
vec4 dice(vec2 cell,float turn){
  uvec3 v=uvec3(ivec3(cell,turn)+3)*uvec3(1664525u,1013904223u,374761393u);
  v+=v.yzx*v.zxy;v^=v>>16u;v+=v.yzx*v.zxy;
  return vec4(v&0xffffu,(v.x>>16u)^(v.y>>16u))/65535.;
}
// Grains of one size: how high they stand at a point, and which grain it is.
float heap(vec2 p,float cells,float share,float turn,out vec4 grain){
  vec2 at=p*cells,home=floor(at);
  float high=0.;grain=vec4(.5);
  for(int k=0;k<nine;k++){
    vec2 cell=home+vec2(k%3-1,k/3-1);
    vec4 d=dice(mod(cell,cells),turn);
    vec2 off=at-cell-.2-.6*d.xy;
    float a=d.z*6.2832,len=1.+.9*fract(d.z*7.3);
    off=mat2(cos(a),-sin(a),sin(a),cos(a))*off*vec2(1.,len);
    // No grain is round.
    float bent=1.+.22*sin(atan(off.y,off.x+1e-5)*3.+d.y*40.)+.2*sin(atan(off.y,off.x+1e-5)*5.+d.x*40.);
    float h=d.w>share?0.:(1.-dot(off,off)*bent/.36)*(.6+.4*fract(d.x*9.7));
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
// Height in millimetres.
float look(vec2 p,out float tone,out float bit){
  vec4 a,b,c,d,e;
  float fine=heap(p,380.,1.,1.,a),mid=heap(p,190.,.36,2.,b),big=heap(p,88.,.1,3.,c),flake=heap(p,47.,.022,4.,d),chip=heap(p,26.,.012,9.,e);
  float lumps=soft(p,19.,5.)+.7*soft(p,43.,6.)+.6*soft(p,97.,7.)+.5*soft(p,190.,10.);
  tone=.34*(a.x-.5)*step(.01,fine)+.4*(b.x-.5)*step(.1,mid)+.35*(c.x-.5)*step(.1,big)+.16*lumps+.07*soft(p,7.,8.)+.05*soft(p,3.,11.);
  // Light falls less deep between the grains.
  tone+=.14*(fine-.45);
  bit=0.;
  if(mid>.1&&b.z>.93)bit=b.y>.5?.7:-.8;
  if(big>.1&&c.z>.6)bit=c.y>.5?.8:-.65;
  if(flake>.05)bit=d.y>.4?.9:-.55;
  if(chip>.05)bit=e.y>.45?.8:-.7;
  return .9*fine+1.6*mid+2.6*big+3.*smoothstep(0.,.5,flake)+4.6*smoothstep(0.,.45,chip)+3.*lumps;
}
void main(){
  float tone,bit,high=look(st,tone,bit);
  gl_FragColor=vec4(high,tone+.5,bit*.5+.5,1.);
}
