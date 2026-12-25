// Joins the shafts and the glare with the picture and develops it: exposure, film curve, vignette, dither.
varying vec2 st;
uniform sampler2D frame,halo,soft,depthMap,rayMap;
uniform mat4 unproject;
uniform vec3 eyeAt,waterLoss;
uniform float exposure,rayAmount,seaLevel;
uniform vec4 phase;
// The small picture of the shafts in full size. Samples that belong to another object are left out.
vec3 shafts(float s){
  ivec2 size=textureSize(rayMap,0);
  vec2 at=st*vec2(size)-.5,f=fract(at);
  ivec2 low=ivec2(floor(at));
  vec4 sum=vec4(0.);
  for(int i=0;i<4;i++){
    ivec2 corner=ivec2(i&1,i>>1);
    vec4 c=texelFetch(rayMap,clamp(low+corner,ivec2(0),size-1),0);
    vec2 w=mix(1.-f,f,vec2(corner));
    sum+=vec4(c.rgb,1.)*((w.x*w.y+.002)*(exp(-abs(c.a-s)*6./s)+1e-4));
  }
  return sum.rgb/sum.a;
}
// AgX by Troy Sobotka, the polynomial fit by Benjamin Wrensch: bright light goes to white
// through paler colours, like on film.
vec3 film(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;
  c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);
  vec3 a=c*c,b=a*a;
  c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  // The neutral curve is made for later grading: a print has deeper shadows, cleaner whites
  // and more colour.
  c=pow(max(c*1.06,0.),vec3(1.68));
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.2);
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(c,0.,1.); // already encoded for the screen
}
void main(){
  vec3 c=texture2D(frame,st).rgb,glow=texture2D(halo,st).rgb;
  vec4 q=unproject*vec4(vec3(st,texture2D(depthMap,st).r)*2.-1.,1.);
  vec3 v=q.xyz/q.w-eyeAt;
  float s=length(v),up=v.y/s;
  if(up>.001)s=min(s,(seaLevel-eyeAt.y)/up);
  // Water scatters mostly forwards: far things lose their edges before they fade.
  c=mix(c,texture2D(soft,st).rgb,.55*(1.-exp(-.5*waterLoss.b*max(0.,s-2.5))));
  if(rayAmount>0.)c=max(c+shafts(s),c*.35);
  vec2 off=(st-.5)*vec2(1.,.75);
  c=mix(c,glow,.05);
  // By moonlight the eye sees hardly any colour, only cold grey, and some of it in the blue hour.
  float dim=dot(c,vec3(.2,.55,.25)),dark=(.6*phase.w+.15*phase.z*(1.-phase.y))/(1.+3.*dim);
  c=mix(c,dim*vec3(.74,.97,1.3),dark);
  c*=exposure*(2.75+.2*phase.w)/(1.+.45*dot(off,off));
  gl_FragColor=vec4(film(c),1.);
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor.rgb+=(grain-.5)/255.;
}
