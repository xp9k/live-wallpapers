// Nonlinear shallow water: HLL fluxes with hydrostatic reconstruction, so that a lake at rest stays
// at rest on any ground. Steep fronts become bores by themselves.
out vec4 made;
vec3 flux(vec3 l,vec3 r){ // depth, speed through the side, speed along it
  float a=sqrt(G*l.x),b=sqrt(G*r.x),lo=min(0.,min(l.y-a,r.y-b)),hi=max(0.,max(l.y+a,r.y+b)),span=hi-lo;
  if(span<1e-5)return vec3(0.);
  vec3 u=vec3(l.x,l.x*l.y,l.x*l.z),w=vec3(r.x,r.x*r.y,r.x*r.z);
  vec3 f=vec3(u.y,u.y*l.y+.5*G*l.x*l.x,u.y*l.z),g=vec3(w.y,w.y*r.y+.5*G*r.x*r.x,w.y*r.z);
  return (hi*f-lo*g+lo*hi*(w-u))/span;
}
// What passes the side between the cell and its neighbour. way: +1 when the neighbour lies ahead.
vec3 side(vec3 own,float ground,vec3 next,float ground2,float way){
  float top=max(ground,ground2),h=max(0.,own.x+ground-top),k=max(0.,next.x+ground2-top);
  vec3 a=vec3(h,own.yz),b=vec3(k,next.yz),f=way>0.?flux(a,b):flux(b,a);
  f.y+=.5*G*(own.x*own.x-h*h);
  return f;
}
vec3 cell(vec4 u){return vec3(u.x,speedOf(u.xyz));}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),edge=textureSize(surfWater,0)-1;
  vec4 own=waterAt(c);
  vec3 u=cell(own);
  float b=groundAt(c),dt=surfTime.y;
  vec3 l=cell(waterAt(c-ivec2(1,0))),r=cell(waterAt(c+ivec2(1,0)));
  vec3 n=cell(waterAt(c-ivec2(0,1))),f=cell(waterAt(c+ivec2(0,1)));
  float bn=groundAt(c-ivec2(0,1)),bf=groundAt(c+ivec2(0,1));
  if(c.y==edge.y){
    // The open side: what comes from the beach leaves, the swell comes in.
    // High waves break before they reach the tank and lose a part of their height.
    float swell=SWELL/(.72+.28*max(1.,breeze.z)),still=-b,x=surfPlace.x+gl_FragCoord.x*surfCell.x;
    float gone=u.z+2.*sqrt(G*u.x),come=2.*sqrt(G*still)-4.*sqrt(G*max(.05,still+swell*trainAt(x,surfTime.x)));
    f=vec3(pow((gone-come)*.25,2.)/G,u.y,(gone+come)*.5);
    bf=b;
  }
  vec3 fl=side(u,b,l,groundAt(c-ivec2(1,0)),-1.),fr=side(u,b,r,groundAt(c+ivec2(1,0)),1.);
  vec3 fn=side(u.xzy,b,n.xzy,bn,-1.),ff=side(u.xzy,b,f.xzy,bf,1.);
  vec3 q=vec3(u.x,u.x*u.yz)-dt*((fr-fl)/surfCell.x+(ff.xzy-fn.xzy)/surfCell.y);
  // The beach drinks the last film of water, and more of it higher up, where the sand is dry.
  float dry=smoothstep(.10,.34,b);
  q.x=max(0.,q.x-(b>-.02?dt*(.0022+.03*dry):0.));
  vec2 v=speedOf(q);
  // Rubbing on the sand grows as the sheet gets thin (Manning).
  v/=1.+dt*9.81*(.0006+.006*dry)*length(v)/pow(max(q.x,.012),1.3333);
  v*=min(1.,5./max(length(v),.01));
  made=vec4(q.x,q.x*v,1.);
}
