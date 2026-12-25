// All wind waves at one moment, as amplitudes of plane waves. Three squares side by side.
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D random;
uniform int size;
uniform float time,wind,sides[3],angles[3],edges[4],loud[3];
uniform vec2 heading;
layout(location=0) out vec4 one;
layout(location=1) out vec4 two;
const float PI=3.14159265;
vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
// Energy of a young sea that a wind has raised over ten kilometres (JONSWAP), per unit of the plane
// of wave numbers, with a spread around its direction that is narrow at the peak only.
float energy(vec2 k,float n){
  if(wind<.05)return 0.;
  float surface=7.4e-5*n*n,rate=sqrt(n*(9.81+surface)),group=.5*(9.81+3.*surface)/rate;
  float fetch=1e4,top=22.*pow(96.2/(wind*fetch),1./3.),level=.076*pow(wind*wind/(fetch*9.81),.22);
  float r=rate/top,w=(r-1.)/(r<1.?.07:.09);
  float s=level*96.2/pow(rate,5.)*exp(-1.25/(r*r*r*r))*pow(2.6,exp(-.5*w*w));
  // cos^2m around the wind; m falls away from the peak, and the shortest waves run almost everywhere.
  float m=r<1.?9.*pow(r,4.):max(.9,9.*pow(r,-1.6)),c=max(0.,.5+.5*dot(k/n,heading));
  float norm=.5/sqrt(PI)*sqrt(m+.318);
  return s*group/n*norm*pow(c,m)*exp(-n*n/24000.);
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  int square=at.x/size;
  ivec2 i=ivec2(at.x-square*size,at.y);
  one=two=vec4(0.);
  if(i.x==size/2||i.y==size/2)return;
  float step_=2.*PI/sides[square],a=angles[square];
  vec2 k=vec2(i.x<size/2?i.x:i.x-size,i.y<size/2?i.y:i.y-size)*step_;
  float n=length(k);
  if(n<edges[square]||n>=edges[square+1])return;
  k=vec2(cos(a)*k.x-sin(a)*k.y,sin(a)*k.x+cos(a)*k.y);
  vec4 g=texelFetch(random,at,0);
  float rate=floor(100.*sqrt(n*(9.81+7.4e-5*n*n))+.5)/100.;
  // The clock is long: whole turns are taken off before the sine.
  float p=2.*PI*fract(rate*time/(2.*PI));
  vec2 with=g.xy*.5*step_*sqrt(energy(k,n)),against=g.zw*vec2(1.,-1.)*.5*step_*sqrt(energy(-k,n));
  vec2 h=loud[square]*(mul(with,vec2(cos(p),-sin(p)))+mul(against,vec2(cos(p),sin(p))));
  // Two real pictures in every complex one: height + i shift x, shift z + i slope x,
  // slope z + i squeeze xx, squeeze zz + i squeeze xz.
  one=vec4(h*(1.-k.x/n),mul(h,vec2(-k.x,k.y/n)));
  two=vec4(mul(h,vec2(0.,k.y-k.x*k.x/n)),mul(h,vec2(-k.y*k.y/n,-k.x*k.y/n)));
}
