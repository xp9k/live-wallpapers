// What the air and the corners of the room do to the light, at a reduced size.
// r: sun or moon scattered by dusty air, g: nearness, to join the result with the sharp
// picture, b: sky light scattered near the window, a: how open a corner is.
varying vec2 st;
uniform sampler2D depthMap,air;
uniform highp sampler2DShadow shadowDepth;
uniform mat4 toRoom,toShadow,toScreen;
uniform vec3 eye,toLamp;
uniform vec4 pane;
uniform vec2 airPixel;
uniform int steps,probes;
vec3 place(vec2 at,float depth){
  vec4 p=toRoom*vec4(vec3(at,depth)*2.-1.,1.);
  return p.xyz/p.w;
}
vec3 surface(vec2 at){return place(at,textureLod(depthMap,at,0.).r);}
// Both loops start at one of 16 steps; soften.frag averages exactly this pattern away.
float order(){
  ivec2 p=ivec2(gl_FragCoord.xy)&3;
  int x=p.x^p.y;
  return (float(((x&1)<<3)|((p.y&1)<<2)|(x&2)|(p.y>>1))+.5)/16.;
}
float beam(vec3 ray,float depth,float start){
  // Seen along the light, the beam is the opening itself: cut the ray with its sides.
  vec2 skew=toLamp.xy/toLamp.z;
  vec2 from=eye.xy-skew*eye.z, way=ray.xy-skew*ray.z;
  way+=vec2(lessThan(abs(way),vec2(1e-5)))*1e-5;
  vec2 a=(pane.xz-from)/way,b=(pane.yw-from)/way;
  vec2 low=min(a,b),high=max(a,b);
  float room=(-.08-eye.z)/ray.z;
  float t0=max(0.,max(low.x,low.y)),t1=min(depth,min(high.x,high.y));
  if(ray.z<0.)t1=min(t1,room);else t0=max(t0,room);
  if(t1<=t0)return 0.;
  vec3 p=(toShadow*vec4(eye+ray*t0,1.)).xyz,q=(toShadow*vec4(eye+ray*t1,1.)).xyz-p;
  float sum=0.;
  for(int i=0;i<steps;i++){
    float k=(float(i)+start)/float(steps);
    sum+=textureGrad(shadowDepth,p+q*k,vec2(0.),vec2(0.));
  }
  // Small dust throws most of the light forward.
  float c=dot(ray,toLamp);
  return sum/float(steps)*(t1-t0)*.75/pow(1.5625-1.5*c,1.5);
}
// Light around a small bright source in even haze, integrated along the ray.
float haze(vec3 ray,float depth){
  vec3 way=vec3((pane.x+pane.y)*.5,(pane.z+pane.w)*.5,.1)-eye;
  float near=dot(way,ray),h=sqrt(max(0.,dot(way,way)-near*near)+.16);
  return (atan((depth-near)/h)+atan(near/h))/(h*h);
}
// Share of the light that reaches a point past its neighbours. They are looked up in the
// small picture before this one: far jumps in the big depth map would be slow.
float corner(vec3 p,float start){
  vec3 dx=surface(st+vec2(airPixel.x,0.))-p,ex=p-surface(st-vec2(airPixel.x,0.));
  vec3 dy=surface(st+vec2(0.,airPixel.y))-p,ey=p-surface(st-vec2(0.,airPixel.y));
  vec3 n=normalize(cross(dot(dx,dx)<dot(ex,ex)?dx:ex,dot(dy,dy)<dot(ey,ey)?dy:ey));
  const float reach=.12;
  float far=distance(p,eye),sum=0.,angle=6.2832*start;
  vec2 size=min(vec2(toScreen[0][0],toScreen[1][1])*.5*reach/far,.12);
  for(int i=0;i<probes;i++){
    vec2 at=st+vec2(cos(angle),sin(angle))*sqrt((float(i)+start)/float(probes))*size;
    vec3 v=eye+normalize(place(at,.5)-eye)/max(.01,textureLod(air,at,0.).g)-p;
    float d=length(v)+1e-4;
    sum+=max(0.,dot(v,n)/d-.12-.003*far/d)*max(0.,1.-d*d/(reach*reach));
    angle+=2.4;
  }
  return pow(max(0.,1.-1.7*sum/float(probes)),2.);
}
void main(){
  vec3 p=surface(st);
  float depth=distance(p,eye),start=order();
  vec3 ray=(p-eye)/depth;
  gl_FragColor=vec4(beam(ray,depth,start),1./depth,haze(ray,depth),depth<12.?corner(p,start):1.);
}
