uniform sampler2D sandMap,sandGrain;
const vec4 sandPlace=vec4(PLACE); // left, near, width, depth
struct Sand{vec3 albedo;vec3 normal;float open;}; // open: share of the sky seen from its hollows
vec2 sandUV(vec2 q){return (vec2(q.x,-q.y)-sandPlace.xy)/sandPlace.zw;}
// Share of the relief at a point: it ends softly at the borders of its picture.
float sandShare(vec2 uv){vec2 e=min(uv,1.-uv);return smoothstep(0.,.03,e.x)*smoothstep(-.02,.04,e.y);}
// Two looks at the grains, turned and scaled against each other, so that no square can be found.
const mat2 sandTurn=mat2(.8290,-.5592,.5592,.8290);
vec4 sandGrains(vec4 a,vec4 b){
  return vec4((a.xy-.5)*4.+(b.xy-.5)*4.*sandTurn,a.z+b.z-1.,(abs(a.w-.5)>abs(b.w-.5)?a.w:b.w)*2.-1.);
}
// How fast the ground of bed() falls towards the sea, without the mound of the palm.
float sandFall(float r){
  float t=clamp((-r-1.7)/2.4,0.,1.);
  return r<0.?.0851*exp(r*.185)+.75*t*(1.-t):.036+.049*exp(-r*.2);
}
// map: height, slopes along x and out to sea, openness. grain: slopes, tone and bits, all about 0.
// r: distance beyond the waterline. wet: 0..1.
Sand sandMix(vec2 q,float r,float wet,vec4 map,vec4 grain){
  Sand s;
  vec2 slope=map.yz+grain.xy*mix(.5,.12,wet);
  // Slope of the ground itself, and below the water ripples across the way of the waves.
  slope.y-=sandFall(r);
  float tone=grain.z*.62;
  if(r>.3){
    float way=r*62.+2.3*sin(q.x*1.9+r*1.1)+1.6*sin(q.x*4.3-r*2.3+1.)+1.1*sin(q.x*9.1+r*5.1+2.);
    float high=smoothstep(.3,1.6,r)*(.55+.45*sin(q.x*.83+r*.61+.7*sin(r*1.7)));
    slope.y+=high*.2*cos(way+.5*sin(way));
    tone+=high*.12*sin(way);
  }
  // Moist sand lies open in the hollows, dry pale sand on the crests.
  float dry=smoothstep(-.03,.035,map.x)*(1.-smoothstep(-3.6,-2.2,r)*.75);
  vec3 c=mix(vec3(.475,.39,.29),vec3(.64,.54,.405),dry)*(1.+tone);
  // Bits of shell and dark minerals, more of them where the highest waves have left them.
  float bits=.25+.75*exp(-(r+2.7+.5*sin(q.x*1.3))*(r+2.7)*1.6)+.35*sin(q.x*2.1+r*3.3)*sin(q.x*.7-r*2.9+2.);
  c=mix(c,vec3(.78,.72,.62),smoothstep(.2,.8,grain.w)*.6*clamp(bits,0.,1.));
  c=mix(c,vec3(.12,.085,.06),smoothstep(.12,.6,-grain.w)*.7*clamp(bits+.2,0.,1.));
  // Water between the grains lets light in, but not out again: darker, hardly any other colour.
  c*=mix(vec3(1.),vec3(.49,.50,.51),wet);
  s.albedo=c;
  s.normal=normalize(vec3(-slope.x,1.,slope.y));
  s.open=map.w;
  return s;
}
// wet 0..1. width: footprint of the pixel in metres.
Sand sandAt(vec2 q,float wet,float width){
  float r=-q.y-shoreline(q.x);
  vec2 uv=sandUV(q);
  vec4 map=vec4(0.,0.,0.,1.);
  if(r<.2)map=mix(map,textureLod(sandMap,uv,log2(width/.006)),sandShare(uv));
  float lod=log2(width/.00127);
  return sandMix(q,r,wet,map,sandGrains(textureLod(sandGrain,q/1.3,lod),textureLod(sandGrain,sandTurn*q/.94+.37,lod+.47)));
}
