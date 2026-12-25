// Where a point along the stalk of a frond is now. The knots come from palm-sway.js.
uniform highp sampler2D palmKnots;
uniform vec2 palmScreen; // half the size of the picture in pixels
struct Rib{vec3 at,along,side,up;float dry;};
Rib palmRib(float frond,float s){
  int row=int(frond+.5)*3;
  float k=min(floor(pow(s,.740741)*16.+1e-4),15.);
  float a=pow(k/16.,1.35),b=pow((k+1.)/16.,1.35),f=clamp((s-a)/(b-a),0.,1.),g=f*f*(3.-2.*f);
  int i=int(k);
  vec4 p=texelFetch(palmKnots,ivec2(i,row),0),q=texelFetch(palmKnots,ivec2(i+1,row),0);
  vec4 t=texelFetch(palmKnots,ivec2(i,row+1),0),v=texelFetch(palmKnots,ivec2(i+1,row+1),0);
  vec4 m=texelFetch(palmKnots,ivec2(i,row+2),0),n=texelFetch(palmKnots,ivec2(i+1,row+2),0);
  Rib r;
  r.at=mix(p.xyz,q.xyz,g)+t.w*(f*(1.-f)*(1.-f)*t.xyz-f*f*(1.-f)*v.xyz);
  r.along=normalize(mix(t.xyz,v.xyz,f));
  r.side=mix(m.xyz,n.xyz,f);
  r.side=normalize(r.side-r.along*dot(r.side,r.along));
  r.up=cross(r.side,r.along);
  r.dry=p.w;
  return r;
}
// Half width and thickness of the stalk: broad where it clasps the trunk, a wire at the tip.
vec2 palmStalk(float s){
  float w=.0045+.017*pow(1.-s,1.3)+.034*exp(-s*22.);
  return vec2(w,mix(.95,.55,exp(-s*14.))*w);
}
// Sky that is left between the other fronds, less the deeper in the crown.
float palmGap(vec3 at){
  vec3 d=(at-palmCrown)*vec3(1.,1.1,1.);
  return mix(.32,1.,smoothstep(.15,2.1,length(d)))*mix(.75,1.,smoothstep(-1.6,1.2,d.y));
}
