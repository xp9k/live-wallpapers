// Side twigs as springs, one point for each: how far they stand from their rest, up and sideways, as an angle, and how
// fast. One beat of 1/30 s, solved exactly for a steady force. treePush: jerk of the branch in its four bendings; jerk
// of its foot, of its turn; the air there, snow on it. twigForm: branch, place, length, rate; direction, area of a kilogram.
uniform highp sampler2D treePush;     // the others are in fir.sway.glsl, which stands before this
uniform vec4 span;                    // number of the beat, twigs, seconds of a beat
out vec4 next;
// Two random numbers 0..1 for a twig and a beat.
uvec3 mixed(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy);
  int n=i.y*128+i.x;
  next=vec4(0.);
  if(n>=int(span.y))return;
  vec4 a=texelFetch(twigForm,ivec2(i.x*2,i.y),0),b=texelFetch(twigForm,ivec2(i.x*2+1,i.y),0),old=texelFetch(twigNow,i,0);
  int branch=int(a.x);
  if(branch<0)return;
  float s=a.y,long_=a.z;
  vec3 d=b.xyz,side=normalize(cross(d,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),up=cross(side,d);
  vec4 bend=texelFetch(treePush,ivec2(0,branch),0),foot=texelFetch(treePush,ivec2(1,branch),0),blow=texelFetch(treePush,ivec2(2,branch),0);
  vec3 way=texelFetch(treeForm,ivec2(1,branch),0).xyz,high=texelFetch(treeForm,ivec2(2,branch),0).xyz,wide=cross(way,high);
  // The jerk of the place that carries it.
  vec2 f=bent(s),g=steep(s)/texelFetch(treeForm,ivec2(0,branch),0).w;
  vec3 about=wide*dot(bend.xy,g)-high*dot(bend.zw,g)+way*(foot.w*s*(2.-s));
  vec3 jerk=foot.xyz+high*dot(bend.xy,f)+wide*dot(bend.zw,f)+cross(about,d*long_*.7);
  // The air, with the small eddies that only this twig meets.
  vec3 dice=vec3(mixed(uvec3(uint(n),uint(span.x),7u))>>8u)/16777216.*2.-1.;
  vec3 air_=blow.xyz+dice*length(blow.xyz)*1.1;
  float r=length(air_),grip=.65*b.w*r/(1.+r*(.12+.012*r));
  vec3 push=air_*grip-jerk*1.3;
  float rate=a.w/sqrt(1.+.25*blow.w),slow=min(.13*rate+.5*grip,.9*rate),w=sqrt(rate*rate-slow*slow),h=span.z;
  vec2 to=vec2(dot(push,up),dot(push,side))/(long_*rate*rate);
  to/=sqrt(1.+dot(to,to)*6.);
  vec2 x=old.xy-to,v=(old.zw+slow*x)/w;
  float c=cos(w*h),q=sin(w*h),e=exp(-slow*h);
  vec2 now=e*(x*c+v*q);
  next=vec4(to+now,-slow*now+e*w*(v*c-x*q));
}
