uniform highp sampler2D surfLayers; // five layers, one above another
float surfColumn(float x){return (x-AREA.x)/AREA.z*float(textureSize(surfLines,0).x);}
uniform float surfClock;
vec4 surfLayer(vec2 q,float n){
  float edge=2.5/float(textureSize(surfLayers,0).y);
  return textureLod(surfLayers,vec2((q.x-AREA.x)/AREA.z,(clamp((-q.y-AREA.y)/AREA.w,edge,1.-edge)+n)*.2),0.);
}
// Share of the simulation: 1 at the beach, 0 from its seaward edge on, where the swell of waves.js goes on.
float surfShare(vec2 q){return 1.-smoothstep(34.,46.,-q.y);}
// Height of the water surface above y = 0 (at least the ground), velocity of the upper layer towards +x and +z, depth.
vec4 surfAt(vec2 q){
  float b=bed(q),h=max(b,surfLayer(q,0.).x);
  return vec4(h,surfLayer(q,1.).xy,h-b);
}
// Velocity of the lower layer towards +x and +z: the undertow and the backwash below the foam.
vec2 surfUnder(vec2 q){return surfLayer(q,4.).xy;}
// Sand in suspension 0..1, turbulence 0..1.
vec2 surfStir(vec2 q){return surfLayer(q,2.).zw;}
// How far the two patterns of the foam have gone around, and how much is seen of each. They take turns.
vec2 surfTurns(vec2 q,out vec2 part){
  vec2 turns=surfClock+vec2(0.,.5)+surfTurn(q);
  part=smoothstep(.28,.72,1.-abs(2.*fract(turns)-1.));
  part/=part.x+part.y;
  return turns;
}
const float SURF_TILE=1./3.6;
// Place of a point in one of the patterns. Down a steep front the foam is as long as the front is high.
vec2 surfPattern(vec2 q,vec2 drift,float turn_,int i,out mat2 spin){
  float turned=i==0?.4:2.1,number=floor(turn_)+float(i)*.5;
  spin=mat2(cos(turned),sin(turned),-sin(turned),cos(turned));
  return spin*(q+drift)*SURF_TILE+fract(number*vec2(39.,25.)/64.);
}
// Lumps of a tumbling front, large and small, 0..1. They roll over it towards the beach. at: along the front, through it.
vec2 surfLumps(vec2 at,vec2 lod){
  return vec2(textureLod(surfArt,vec2(at.x*.47,at.y*.55-2.5*surfClock),lod.x).z,textureLod(surfArt,vec2(at.x*1.21+.3,at.y*1.3-5.5*surfClock),lod.y).z);
}
// Amount of foam 0..1, its freshness 0..1, wetness of the sand 0..1, film of water on it that has not drained yet 0..1.
vec4 surfFoam(vec2 q){return vec4(surfLayer(q,1.).zw,surfLayer(q,2.).xy);}
// One pattern of lace: opacity, thickness in metres, brightness. fine: how much of single bubbles is seen.
vec3 surfLace(vec2 at,vec2 across,vec2 along,float cover,float soft,float fine){
  vec3 art=textureGrad(surfArt,at,across,along).xyz;
  // Thin foam falls apart into arcs and dots.
  float left=mix(art.x,art.y,fine*(1.-smoothstep(.1,.6,cover)))-1.+cover;
  float lace=clamp(left/soft+.5,0.,1.)*smoothstep(0.,.12,cover),body=clamp(left*2.2,0.,1.);
  // One sees the water through a single layer of bubbles, and it has no edge that throws a shade.
  return vec3(lace*mix(.42,1.,smoothstep(0.,.35,body)),lace*(.001+.007*body+.0015*art.y),.72+.13*body+.13*art.y+.16*art.z);
}
// Foam as it is seen, bubbles and lace carried by the water: opacity 0..1, brightness of its relief about 1, slope in x and z.
// width: footprint of the pixel in metres, across the view.
vec4 foamAt(vec2 q,float width){
  vec4 top=surfLayer(q,0.);
  float depth=top.x-bed(q);
  // Sample the bubble cover and its drift at the same place. A fixed noise offset
  // would tear the moving front into islands that flash in and out of view.
  vec4 load=surfLayer(q,1.);
  if(load.z<.004)return vec4(0.,1.,0.,0.);
  vec4 drift=surfLayer(q,3.);
  vec2 two,turns=surfTurns(q,two),front=q-vec2(0.,top.x);
  // On the flat water a pixel is much longer than wide, on a front that faces the eye it is not.
  vec2 way=q-cameraPosition.xz;
  float far=length(way);
  way/=far;
  float reach=clamp(sqrt(1.+dot(top.yz,top.yz))*length(vec2(far,cameraPosition.y))/max(cameraPosition.y+far*dot(top.yz,way),.1),1.,7.);
  // Include a short part of the bubble's travel in the texture footprint.
  // Only the moving foam is filtered, without accumulating previous frames.
  vec2 side=vec2(-way.y,way.x),motion=.015*load.xy;
  vec2 across=side*length(vec2(width,dot(motion,side)));
  vec2 along=way*length(vec2(width*reach,dot(motion,way)));
  // How the water has drawn out and squeezed the patterns here. A pattern drawn out too far is given up.
  const float e=.12;
  vec4 dx=(surfLayer(q+vec2(e,0.),3.)-surfLayer(q-vec2(e,0.),3.))/(2.*e),dz=(surfLayer(q+vec2(0.,e),3.)-surfLayer(q-vec2(0.,e),3.))/(2.*e);
  mat2 bend[2]=mat2[2](mat2(1.+dx.x,dx.y-top.y,dz.x,1.+dz.y-top.z),mat2(1.+dx.z,dx.w-top.y,dz.z,1.+dz.w-top.z));
  // What the water leaves on the sand hangs on the grains and bursts in patches.
  float speed=length(load.xy),thin=1.-smoothstep(.003,.02,depth);
  float stays=max(thin*(1.-smoothstep(.1,.5,speed)),(1.-smoothstep(.015,.06,depth))*(1.-smoothstep(-.35,0.,load.y)));
  vec3 part=vec3(two+1e-4,0.);
  float kept=0.;
  for(int i=0;i<2;i++){
    vec4 m=vec4(bend[i][0],bend[i][1]);
    float sum=dot(m,m),turn_=abs(m.x*m.w-m.y*m.z),least=sqrt(max(0.,.5*(sum-sqrt(max(0.,sum*sum-4.*turn_*turn_)))));
    part[i]*=mix(.02,1.,smoothstep(.25,.65,least));
    kept+=two[i]*least;
  }
  // Foam that is drawn out into threads bursts.
  load.z*=mix(.4,1.,max(stays,smoothstep(.1,.5,kept)));
  part/=part.x+part.y;
  part=vec3(part.xy*(1.-stays),stays);
  mat2 spin;
  vec2 at[3];
  for(int i=0;i<2;i++){
    at[i]=surfPattern(front,i==0?drift.xy:drift.zw,turns[i],i,spin);
    bend[i]=spin*bend[i];
  }
  // The water has dragged it down the beach a little.
  const mat2 rest=mat2(2.36,1.61,-.75,1.09);
  at[2]=rest*q*SURF_TILE+.2;
  if(stays>0.)load.z*=mix(1.,.8*smoothstep(.35,.75,textureLod(surfArt,q*.21+.3,4.).z),stays);
  float near=max(.012,1.5*width);
  float fresh=load.w,soft=max(mix(.16,1.,smoothstep(.008,.11,width*sqrt(reach))),.46*fresh);
  float relief=(1.-smoothstep(.009,.02,width))*(1.-.7*fresh);
  vec2 sum=vec2(0.),slope=vec2(0.);
  float bare=1.;
  for(int i=0;i<3;i++){
    if(part[i]<.003)continue;
    // Together the patterns always hide the same share of the water, and no lace is ever a mixture of two.
    float cover=1.-pow(1.-min(load.z,.996),part[i]),fine=(i<2?.45:.7)*(1.-smoothstep(.002,.009,width));
    mat2 to=(i<2?bend[i]:rest)*SURF_TILE;
    vec2 a=to*(i<2?across:side*width),b=to*(i<2?along:way*width*reach);
    vec3 one=surfLace(at[i],a,b,cover,soft,fine);
    // Far away the relief of the lace is too fine to be seen.
    if(relief>0.)slope+=part[i]*(vec2(surfLace(at[i]+to*vec2(near,0.),a,b,cover,soft,fine).y,surfLace(at[i]+to*vec2(0.,near),a,b,cover,soft,fine).y)-one.y)/near;
    sum+=vec2(one.x,one.z*one.x);
    bare*=1.-one.x;
  }
  float seen=1.-bare,light=sum.y/max(sum.x,1e-3);
  return vec4(seen,light,relief*clamp(slope,-.7,.7)-.32*top.yz*fresh);
}
