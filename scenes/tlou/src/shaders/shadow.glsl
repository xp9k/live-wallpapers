// Shadows of the sun and the moon that are crisp at the caster and soften with distance.
uniform highp sampler2DShadow shadowDepth;
uniform vec3 lampRight,lampUp; // axes of the map, as long as depth grows with its units
uniform vec2 penumbra;  // size of the lamp in the units of the map: growth and least blur
uniform ivec2 taps;     // samples that look for the caster and samples of a medium blur
// How the depth of a surface changes across the map: samples beside a point of a tilted or
// curved leaf compare with its tangent plane, so that it does not shade itself.
vec2 tiltOf(vec3 n,vec3 lamp){
  float c=dot(n,lamp);
  return vec2(dot(n,lampRight),dot(n,lampUp))/(c<0.?min(c,-.2):max(c,.2));
}
float softShadow(sampler2D map,vec3 at,vec2 tilt,float outside){
  if(any(lessThan(at,vec3(0.)))||any(greaterThan(at,vec3(1.))))return outside;
  // The pattern stands still on the screen: nothing crawls. It turns a little from pixel to
  // pixel, enough to hide steps; full turns would weave a fabric into wide soft shadows.
  float grain=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),spin=.6*grain;
  vec2 way=vec2(cos(spin),sin(spin));
  const mat2 turn=mat2(-.7374,.6755,-.6755,-.7374);
  float widest=.25*penumbra.x,gap=0.,found=0.;
  // A texel of the map holds a single depth, on a tilted surface that is wrong by its slope.
  at.z-=.0004+length(tilt)*penumbra.y*.9;
  vec2 seek=vec2(.8,.6);
  for(int i=0;i<taps.x;i++){
    float k=float(i)/float(taps.x),r=k*sqrt(k)*widest;
    float ahead=at.z+dot(tilt,seek)*r-unpackRGBAToDepth(textureLod(map,at.xy+seek*r,0.));
    // Only what stands inside the cone towards the lamp can cover it.
    if(ahead>0.&&ahead*penumbra.x>r*.6){gap+=ahead;found+=1.;}
    seek=turn*seek;
  }
  if(found<.5)return 1.;
  if(found>float(taps.x)-.5)return 0.;
  // Samples count less towards the rim, which leaves no grain.
  float blur=clamp(gap/found*penumbra.x,penumbra.y,widest),sum=0.,all=0.;
  // A wide blur takes more samples, a crisp edge does with fewer.
  int many=int(float(taps.y)*mix(.6,2.6,smoothstep(1.,12.,blur/penumbra.y)));
  for(int i=0;i<many;i++){
    float k=(float(i)+grain)/float(many),r=sqrt(k)*blur,w=1.-.75*k;
    sum+=w*textureGrad(shadowDepth,vec3(at.xy+way*r,at.z+(dot(tilt,way)-.3-length(tilt)*.35)*r),vec2(0.),vec2(0.));
    all+=w;
    way=turn*way;
  }
  return sum/all;
}
