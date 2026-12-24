// The picture as a photograph: air, glow of bright things, film curve, grain.
uniform sampler2D frame,air,glow;
uniform highp sampler2D depthMap;
uniform highp sampler2D airDepth;
uniform vec2 airPixel;
uniform float seed;
uniform float dim;            // 0 by day, 1 by night: the eye loses colour in the dark
varying vec2 st;
float metres(float d){return .2*60./(60.-d*(60.-.2));}
vec3 airAt(vec2 st){
  float z=metres(textureLod(depthMap,st,0.).r);
  vec2 p=st/airPixel-.5,f=fract(p),b=(floor(p)+.5)*airPixel;
  vec3 sum=vec3(0.);float all_=1e-5;
  for(int i=0;i<4;i++){
    vec2 o=vec2(i&1,i>>1),uv=b+o*airPixel;
    vec2 w=mix(1.-f,f,o);
    float k=w.x*w.y/(.02+abs(metres(textureLod(depthMap,uv,0.).r)-z))+1e-5;
    sum+=textureLod(air,uv,0.).rgb*k;all_+=k;
  }
  return sum/all_;
}
// Beside an edge the air of both sides is mixed, or the edge would show steps.
vec3 airSoft(){
  vec2 p=.5*airPixel;
  float a=metres(textureLod(depthMap,st-vec2(p.x,0.),0.).r),b=metres(textureLod(depthMap,st+vec2(p.x,0.),0.).r);
  float c=metres(textureLod(depthMap,st-vec2(0.,p.y),0.).r),d=metres(textureLod(depthMap,st+vec2(0.,p.y),0.).r);
  vec3 own;
  if(abs(a+b-2.*metres(textureLod(depthMap,st,0.).r))+abs(c+d-2.*metres(textureLod(depthMap,st,0.).r))<.05*a)own=textureLod(air,st,0.).rgb;
  else own=.4*airAt(st)+.15*(airAt(st-vec2(p.x,0.))+airAt(st+vec2(p.x,0.))+airAt(st-vec2(0.,p.y))+airAt(st+vec2(0.,p.y)));
  return own;
}
// AgX (Troy Sobotka), polynomial fit by Benjamin Wrensch.
vec3 film(vec3 c){
  const mat3 into=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 back=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=into*c;
  c=clamp((log2(max(c,1e-7))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 x2=c*c,x4=x2*x2;
  c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  // A look between the flat negative and a slide.
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=pow(max(c,0.),vec3(1.53));
  c=l+(c-l)*.99;
  c=back*c;
  return clamp(c,0.,1.);
}
float dice(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
void main(){
  vec3 c=texture2D(frame,st).rgb+airSoft();
  c=mix(c,texture2D(glow,st).rgb,.045);
  float l=dot(c,vec3(.15,.6,.25));
  c=mix(c,l*vec3(.80,.95,1.38),dim*.55*(1.-smoothstep(.0,.6,l)));
  vec2 q=(st-.5)*vec2(1.,.62);
  c*=1.-.62*smoothstep(.12,.75,length(q)*1.18);
  c=film(c);
  // AgX ends in display values with a 2.2 curve already applied.
  float g=dice(gl_FragCoord.xy)+dice(gl_FragCoord.xy+91.7)-1.;
  c+=g*(1./255.+.010*sqrt(max(dot(c,vec3(.33)),0.))*(1.-dot(c,vec3(.33))));
  gl_FragColor=vec4(c,1.);
}
