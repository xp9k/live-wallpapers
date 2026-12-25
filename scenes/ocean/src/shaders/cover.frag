// One slice of the volume of cover.js: how much open water a cell can see.
varying vec2 st;
uniform sampler2D topMap;
uniform float layer;
uniform vec3 low,size;
// Highest thing at a place, seen from above.
float top(vec2 q){
  vec2 u=vec2(q.x-low.x,size.z+low.z-q.y)/size.xz;
  bool out_=any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)));
  return out_?bed(q).x:10.-20.*textureLod(topMap,u,0.).r;
}
void main(){
  vec3 p=low+size*vec3(st,layer);
  float ground=bed(p.xz).x;
  p.y=max(p.y,ground+.04);
  vec4 sum=vec4(0.);
  for(int i=0;i<16;i++){
    float a=(float(i)+.5)*.3926991;
    vec2 d=vec2(cos(a),sin(a));
    float rise=0.;
    for(int j=0;j<9;j++){
      float s=.09*pow(1.55,float(j));
      vec2 q=p.xz+d*s;
      float solid=bed(q).x-p.y,grown=top(q)-p.y;
      // Corals let some of the light through.
      rise=max(rise,max(solid,min(grown,solid+.75*(grown-solid)))/s);
    }
    float h=rise/sqrt(1.+rise*rise); // sine of the horizon
    float open=1.-h*h;
    sum+=vec4(vec3(d.x,0.,d.y)*(1.-h)*.8+vec3(0.,open,0.),open);
  }
  sum/=16.;
  // Something hangs over the cell itself.
  float over=smoothstep(.1,.5,top(p.xz)-p.y);
  sum.w*=1.-.5*over;sum.y*=1.-.6*over;
  gl_FragColor=vec4(clamp(sum.xyz,-1.,1.)*.5+.5,sum.w);
}
