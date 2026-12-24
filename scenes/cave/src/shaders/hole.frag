// Adds the sky seen from one point of the hole: a depth map looks down from there.
uniform highp sampler2D holeDepth;
uniform mat4 holeView;        // world to clip space of that look
uniform vec2 holeRange;       // near and far
uniform vec3 lampAt;
uniform float area;
uniform float turn;
float linear(float d){return holeRange.x*holeRange.y/(holeRange.y-d*(holeRange.y-holeRange.x));}
void main(){
  float d=texture2D(depthMap,st).r;
  gl_FragColor=vec4(0.);
  if(d>=1.)return;
  vec3 at=worldAt(st,d);
  // The flat normal of the pixel keeps the surface from shading itself.
  vec3 n=normalAt(st,at);
  if(dot(n,eye-at)<0.)n=-n;
  vec3 to=lampAt-at;
  float far=length(to);
  to/=far;
  if(to.y<=.02)return;
  vec4 p=holeView*vec4(at+n*(.008+.02*(1.-abs(dot(n,to)))),1.);
  if(p.w<=0.)return;
  vec2 uv=p.xy/p.w*.5+.5;
  float seen=0.;
  if(all(lessThan(abs(uv-.5),vec2(.499)))){
    float z=p.w-.01;
    vec2 size=vec2(textureSize(holeDepth,0));
    float a=6.2831853*fract(dice(gl_FragCoord.xy)+turn);
    vec2 r=vec2(cos(a),sin(a))*1.3/size;
    seen=.25*(step(z,linear(texture2D(holeDepth,uv+r).r))+step(z,linear(texture2D(holeDepth,uv-r).r))
      +step(z,linear(texture2D(holeDepth,uv+vec2(-r.y,r.x)).r))+step(z,linear(texture2D(holeDepth,uv+vec2(r.y,-r.x)).r)));
  }
  gl_FragColor=vec4(to*seen*area*to.y/max(far*far,.3),1.);
}
