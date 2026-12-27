// One step of the falling snow, the result goes into the other buffer. Drag grows with the square of the
// speed against the air and carries the weight at the speed of the free fall.
uniform vec4 tick;                 // seconds of the step, its number, 1: begin anew
out vec4 nextHere,nextPace;
vec4 chance(float n){
  uvec4 v=uvec4(uint(gl_VertexID),uint(n),uint(gl_VertexID)*1664525u+uint(own.z*65535.),uint(range.x*64.))*1664525u+1013904223u;
  v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
  return vec4(v>>8u)/16777216.;
}
// What the picture shows at a distance, and a little more.
float halfWidth(float d){return d*.82+.4;}
float top(float d){return 2.7+d*.62;}
float low(float d){return max(-.12,1.9-d*.29);}
// Stone and roofs of build/picture/castle/plan.js: hall, gallery, fountain, plinths and piers.
bool solid(vec3 p){
  vec2 o=p.xz-vec2(14.4,-29.4);
  float along=dot(o,vec2(-.33,-.944)),out_=dot(o,vec2(-.944,.33));
  if(along>0.&&along<20.6&&out_<-.15&&out_>-10.3)return p.y<8.25+6.2*(1.-abs(out_+5.2)/5.2);
  float back=-46.55-p.z,left=-24.2+(p.z+46.4)*.2482-p.x-.15;
  if(back>0.&&back<4.2&&p.x<9.)return p.y<5.2+2.4*(1.-abs(back-2.1)/2.1);
  if(left>0.&&left<4.2&&p.z<-19.&&p.z>-50.)return p.y<5.2+2.4*(1.-abs(left-2.1)/2.1);
  float r=length(p.xz-vec2(2.9,-26.4));
  if(r<2.3)return p.y<(r<.55?3.:r<1.25?1.9:.75);
  vec2 q=abs(vec2(abs(p.x)-6.42,p.z+11.4));
  if(max(q.x,q.y)<.8)return p.y<1.25;
  q=abs(vec2(abs(p.x)-8.24,p.z+11.));
  return max(q.x,q.y)<.55&&p.y<(p.x<0.?4.6:6.5);
}
void main(){
  nature();
  vec4 r=chance(tick.y);
  vec3 p=here.xyz,v=pace.xyz;
  float left=here.w,born=min(1.,pace.w+tick.x/.45),dt=tick.x;
  if(tick.z>.5){
    // Snow that has fallen for long: everywhere alike.
    p=vec3((r.x*2.-1.)*halfWidth(own.x),mix(low(own.x),top(own.x),r.y),-own.x);
    v=airAt(p)-vec3(0.,falls,0.);left=1.;born=1.;
  }
  vec3 wind=airAt(p),rel=wind-v;
  float fast=length(rel),k=9.81*max(fast,.35*falls)/(falls*falls);
  // It flutters and falls in spirals: some swing in one plane, some go round.
  float a=rate*breeze.y+more.x*6.283,b=own.w*6.283;
  vec2 swing=vec2(cos(a),sin(a)*(more.z*2.-1.));
  swing=vec2(swing.x*cos(b)-swing.y*sin(b),swing.x*sin(b)+swing.y*cos(b));
  float lift=9.81*side*min(fast*fast/(falls*falls),2.2);
  v=(v+dt*(k*wind+lift*vec3(swing.x,.22*cos(2.*a+b),swing.y)-vec3(0.,9.81,0.)))/(1.+dt*k);
  // Boughs, roofs and walls hold what touches them: it stays there and is gone in a moment.
  float crown=4.6*(1.-max(0.,p.y-1.2)/13.8);
  if(left>=1.&&(solid(p)||(p.y>.9&&p.y<15.&&length(p.xz-vec2(-6.5,-24.))<crown&&r.z<1.-exp(-dt*length(v)*1.5))))left=.999;
  if(left<1.){v*=exp(-dt*22.);left-=dt/.22;}
  p+=v*dt;
  float d=-p.z;
  // Out of one side, in at the other, where nobody sees it.
  float w=halfWidth(d);
  if(abs(p.x)>w)p.x-=sign(p.x)*2.*w*floor((abs(p.x)+w)/(2.*w));
  // The same for the depth, at the same place of the picture: the shader that draws it hides both ends.
  if(d<range.x||d>range.y){
    float to=d<range.x?range.y-.001:range.x+.001,f=to/max(d,.01);
    p=vec3(p.x*f,2.3+(p.y-2.3)*f,-to);d=to;
  }
  if(left<=0.||p.y<low(d)||p.y>top(d)+3.){
    // It has landed. The next one comes in above the picture.
    p=vec3((r.x*2.-1.)*halfWidth(own.x),top(own.x)+r.y*falls*dt,-own.x);
    v=vec3(wind.x,-falls,wind.z);left=1.;
    // A storm mixes the snow over the walls down into the courtyard: many come in at any height.
    if(r.w<.62*smoothstep(.3,1.,storm)){p.y=mix(low(own.x),top(own.x),fract(r.w*37.));v=airAt(p)-vec3(0.,falls,0.);born=0.;}
  }
  nextHere=vec4(p,left);nextPace=vec4(v,born);
  gl_Position=vec4(0.);
}
