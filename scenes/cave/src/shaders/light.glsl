// Light of the cave inside surface(): beam, sky through the hole, bounced light, fireflies.
#include <beam>
uniform highp sampler2D holeMap;  // direction and strength of the open sky seen by every pixel, summed
uniform highp sampler2D nookMap;  // how open the near surroundings are, summed; g: distance
uniform vec4 gathered;            // 1/number of sums, pixels of the two summed pictures for one of this picture
uniform vec3 skyHole;             // radiance of the sky above the hole, exposed
uniform vec3 hole;
uniform vec2 holeRadius;
uniform highp sampler3D probes;   // red, green and blue grids one above another along z
uniform vec3 probeMin,probeSpan,probeCount;
uniform vec4 sparks[12];
uniform vec3 sparkColour;
uniform float bare;
uniform float moving;             // 1 while the plants are drawn: they are not in the gathered pictures
uniform vec2 strip;               // where the strip in work begins, pixels
uniform vec3 through;
varying vec3 litAt;
uniform int taps;                 // looks that soften the edge of a shadow
float shade(vec2 uv,float z){return step(z,min((BEAM_RANGE*textureLod(bodyMap,uv,0.).r),(BEAM_RANGE*textureLod(movingMap,uv,0.).r)));}
// Share of the disc that is seen: the farther the caster, the wider its soft edge.
float beamAt(vec3 at,vec3 n,float slope){
  vec3 p=(bodyMatrix*vec4(at+n*.004,1.)).xyz;
  if(any(greaterThan(abs(p.xy-.5),vec2(.5))))return 0.;
  p.z-=.003+.004*slope;
  float turn=6.2831853*grainOf(gl_FragCoord.xy+strip),sum=0.,casters=0.;
  vec2 wide=vec2(min(.075,bodyDisc*p.z*.5))/bodySpan.xy;
  for(int i=0;i<16;i++){
    float a=turn+float(i)*2.3999632,r=sqrt((float(i)+.5)/16.);
    vec2 uv=p.xy+vec2(cos(a),sin(a))*r*wide;
    float z=min((BEAM_RANGE*textureLod(bodyMap,uv,0.).r),(BEAM_RANGE*textureLod(movingMap,uv,0.).r));
    if(z<p.z){sum+=z;casters++;}
  }
  if(casters<.5)return openGap(at);
  if(casters>15.5)return 0.;
  float soft=max(bodyDisc*.5*(p.z-sum/casters),bodySpan.x*bodySpan.z*2.6);
  float lit=0.;
  for(int i=0;i<taps;i++){
    float a=turn+1.+float(i)*2.3999632,r=sqrt((float(i)+.5)/float(taps));
    lit+=shade(p.xy+vec2(cos(a),sin(a))*r*soft/bodySpan.xy,p.z);
  }
  return lit/float(taps)*openGap(at);
}
vec4 gatherMoving(out float open){
  ivec2 at=ivec2((gl_FragCoord.xy+strip)*gathered.yz),last=textureSize(nookMap,0)-1;
  float far=1./gl_FragCoord.w;
  // A plant takes the light of its wider surroundings at about its distance.
  vec4 sum=vec4(0.);float all_=1e-4;open=0.;
  float px=float(last.y)*.55/far*.05;
  for(int i=0;i<12;i++){
    float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/12.)*px;
    ivec2 p=clamp(at+ivec2(vec2(cos(a),sin(a))*r),ivec2(0),last);
    vec2 other=texelFetch(nookMap,p,0).rg*gathered.x;
    float m=(other.g-far)/.15,w=1./(1.+m*m);
    sum+=texelFetch(holeMap,p,0)*gathered.x*w;open+=other.r*w;all_+=w;
  }
  open=clamp(open/all_*1.25,.35,1.);
  return sum/all_;
}
// The two gathered pictures hold the solid things without soft edges. A pixel is used when its
// distance fits this surface; beside edges and in narrow gaps the fitting neighbours are mixed,
// each by how well it fits, so there is always an answer.
// They have a size of their own: a larger picture mixes the four pixels around, a smaller one
// takes the nearest.
vec4 gather(out float open){
  vec2 spot=(gl_FragCoord.xy+strip)*gathered.yz;
  ivec2 at=ivec2(spot),last=textureSize(nookMap,0)-1;
  float far=1./gl_FragCoord.w;
  vec2 lean=clamp(vec2(dFdx(far),dFdy(far)),-.02*far,.02*far)/gathered.yz;
  float slack=.0012*far+.6*(abs(lean.x)+abs(lean.y));
  vec4 sum=vec4(0.);
  float all_=0.;
  open=0.;
  if(gathered.y>.999){
    vec2 nook=texelFetch(nookMap,at,0).rg*gathered.x;
    if(abs(nook.g-far-dot(lean,vec2(at)+.5-spot))<=slack){sum=texelFetch(holeMap,at,0)*gathered.x;open=nook.r;all_=1.;}
  }else{
    ivec2 low=ivec2(floor(spot-.5));
    vec2 f=spot-.5-vec2(low);
    for(int i=0;i<4;i++){
      ivec2 o=ivec2(i&1,i>>1),p=clamp(low+o,ivec2(0),last);
      vec2 other=texelFetch(nookMap,p,0).rg*gathered.x,part=mix(1.-f,f,vec2(o));
      float m=(other.g-far-dot(lean,vec2(p)+.5-spot))/slack,w=part.x*part.y/(1.+m*m*m*m);
      sum+=texelFetch(holeMap,p,0)*gathered.x*w;
      open+=other.r*w;
      all_+=w;
    }
  }
  if(all_<.3){sum=vec4(0.);all_=0.;open=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    ivec2 o=ivec2(x,y),p=clamp(at+o,ivec2(0),last);
    vec2 other=texelFetch(nookMap,p,0).rg*gathered.x;
    float m=(other.g-far-dot(lean,vec2(at+o)+.5-spot))/slack,w=1./((1.+m*m*m*m)*(1.+float(x*x+y*y)));
    sum+=texelFetch(holeMap,p,0)*gathered.x*w;
    open+=other.r*w;
    all_+=w;
  }}
  // Even the narrowest gap gets a little light from its own walls.
  open=clamp(open/all_,.10,1.);
  return sum/all_;
}
vec4 probe(vec3 at,float channel){
  vec3 q=clamp((at-probeMin)/probeSpan*(probeCount-1.)+.5,vec3(.5),probeCount-.5);
  return texture(probes,vec3(q.xy/probeCount.xy,(q.z+channel*probeCount.z)/(3.*probeCount.z)));
}
// Irradiance from four numbers without the negative side of plain harmonics.
float fromProbe(vec4 c,vec3 n){
  float size=length(c.yzw),r=clamp(size/max(2.*c.x,1e-6),0.,.95);
  float q=.5+.5*dot(n,c.yzw)/max(size,1e-6),p=1.+2.*r,a=(1.-r)/(1.+r);
  return c.x*(a+(1.-a)*(p+1.)*pow(max(q,1e-4),p));
}
