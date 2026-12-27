uniform vec4 tick;                 // seconds of the step, its number, 1: begin anew, how much loose snow there is
uniform vec4 burst[8];             // snow that leaves a bough in this step: place, first grain and a quarter of the width
uniform vec4 burstGo[8];           // its speed, grain after the last
out vec4 nextHere,nextPace;
vec4 chance(float n){
  uvec4 v=uvec4(uint(gl_VertexID),uint(n),uint(gl_VertexID)*1664525u,77u)*1664525u+1013904223u;
  v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
  return vec4(v>>8u)/16777216.;
}
void main(){
  vec4 r=chance(tick.y);
  vec3 p=here.xyz,v=pace.xyz;
  float left=here.w,kind=pace.w,dt=tick.x,n=float(gl_VertexID);
  if(tick.z>.5){left=0.;v=vec3(0.);p=own.xyz;kind=0.;}
  if(left>0.){
    // Grains are light: the air has them at once. Lumps from the fir fall through it.
    float falls=mix(.22+.5*more.x,.35+2.4*more.x*more.x*more.x,kind);
    vec3 wind=airAt(p),rel=wind-v;
    float k=9.81*max(length(rel),.4*falls)/(falls*falls);
    // The small eddies behind an edge.
    vec3 shake=vec3(sin(breeze.y*7.3+more.y*40.),sin(breeze.y*8.9+more.z*40.),sin(breeze.y*6.1+more.w*40.))*(.6+1.6*length(wind));
    v=(v+dt*(k*wind+shake-vec3(0.,9.81,0.)))/(1.+dt*k);
    p+=v*dt;
    left-=dt/mix(1.2+2.6*more.y,1.5+2.5*more.y,kind);
    // On the ground it hops on as long as the wind is strong enough.
    if(p.y<.03){
      if(kind<.5&&own.y<.1&&length(wind.xz)>.7){p.y=.03;v.y=(.25+.55*r.x)*min(1.6,.35*length(wind.xz));}
      else left=0.;
    }
  }else{
    left=0.;p=own.xyz;v=vec3(0.);
    if(own.w>0.){
      vec3 wind=airAt(own.xyz+vec3(0.,.35,0.));
      float strong=length(wind);
      if(r.x<smoothstep(own.w*.75,own.w*2.4,strong)*tick.w*dt*1.6){left=1.;kind=0.;v=wind*.5+vec3(0.,.25+.12*strong*r.y,0.);}
    }
  }
  for(int i=0;i<8;i++)if(own.w<=0.&&n>=floor(burst[i].w)&&n<burstGo[i].w){
    // Dense in the middle, without an edge.
    vec3 o=(r.xyz-.5)*(.25+1.5*chance(tick.y+70000.).x*r.w)*vec3(1.4,.6,1.4)*max(.3,fract(burst[i].w)*4.);
    p=burst[i].xyz+o;v=burstGo[i].xyz+o*.8+vec3(0.,-.2*r.w,0.);left=1.;kind=1.;
  }
  nextHere=vec4(p,left);nextPace=vec4(v,kind);
  gl_Position=vec4(0.);
}
