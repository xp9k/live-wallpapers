// Still water, or the state of a coarser tank with its foam.
layout(location=0) out vec4 first;
layout(location=1) out vec4 second;
uniform sampler2D surfFrom,surfFromMore;
uniform ivec2 surfSize; // of the picture that is filled
uniform int surfFill; // 0 still water, 1 nothing, 2 water of another tank with its ground, 3 two of its other pictures
void main(){
  first=second=vec4(0.);
  if(surfFill==1)return;
  last=textureSize(surfBed,0)-1;
  float z=ground(ivec2(gl_FragCoord.xy));
  if(surfFill==0){first.x=max(0.,-z);return;}
  vec2 at=gl_FragCoord.xy*vec2(textureSize(surfFrom,0))/vec2(surfSize);
  if(surfFill==3){
    first=pick(surfFrom,at);
    second=pick(surfFromMore,at);
    return;
  }
  // The level of the water is what goes on between the cells, not its depth: a still lake stays still.
  ivec2 most=textureSize(surfFrom,0)-1,b=ivec2(floor(at-.5));
  vec2 f=fract(at-.5);
  float wet=0.,level=0.;
  for(int i=0;i<4;i++){
    ivec2 to=ivec2(i&1,i>>1),c=clamp(b+to,ivec2(0),most);
    vec4 one=texelFetch(surfFrom,c,0);
    float w=(to.x==1?f.x:1.-f.x)*(to.y==1?f.y:1.-f.y);
    if(one.x>.0005){
      wet+=w;level+=w*(one.x+texelFetch(surfFromMore,c,0).x);
      first.yzw+=w*one.yzw;
    }
  }
  if(wet>0.)first.x=max(0.,level/wet-z);
  if(first.x==0.)first=vec4(0.);
}
