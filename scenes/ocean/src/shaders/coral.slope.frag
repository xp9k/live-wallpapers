// One layer of heights becomes slopes (xy), the height itself (z) and how deep a point lies among its neighbours (w).
varying vec2 st;
uniform sampler2D from;
uniform int layer;
uniform bool repeat;
uniform float steep;
float high(ivec2 p){
  int n=textureSize(from,0).x;
  p=repeat?ivec2((p.x+n)%n,(p.y+n)%n):clamp(p,ivec2(0),ivec2(n-1));
  return texelFetch(from,p+ivec2(0,n*layer),0).r;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float h=high(p),mean=0.;
  vec2 s=vec2(high(p+ivec2(1,0))-high(p-ivec2(1,0)),high(p+ivec2(0,1))-high(p-ivec2(0,1)));
  for(int i=0;i<8;i++){float a=float(i)*.7853982;mean+=high(p+ivec2(round(5.*vec2(cos(a),sin(a)))));}
  gl_FragColor=vec4(.5+.5*clamp(s*steep,-1.,1.),h,clamp(.5+.9*(h-mean/8.),0.,1.));
}
