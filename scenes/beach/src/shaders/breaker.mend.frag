// What breaker.crest.frag found, made whole along every crest. Remains of old waves beside it leave single columns out: those
// are filled. Towards an end the share goes down slowly everywhere, so a strip always reaches farther than the sea is
// hidden under it.
layout(location=0) out vec4 line;
uniform highp sampler2D breakerFound;
const int FAR=12;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  line=texelFetch(breakerFound,at,0);
  int slot=at.y/4;
  if(at.y!=4*slot||line.x<=0.)return;
  float share[2*FAR+1],clock[5];
  for(int i=0;i<=2*FAR;i++)share[i]=-1.;
  for(int i=0;i<5;i++)clock[i]=line.w;
  share[FAR]=line.z;
  for(int way=-1;way<=1;way+=2){
    ivec2 one=ivec2(at.x,slot);
    for(int i=1;i<=FAR;i++){
      vec4 more=texelFetch(breakerFound,ivec2(one.x,4*one.y+3),0);
      int from=one.y;
      one=ivec2(one.x+way,int(floor((way<0?more.y:more.z)+.5)));
      if(one.y<0||one.x<0||one.x>=textureSize(breakerFound,0).x)break;
      // Both columns have to name each other. Where the next one goes on in another wave this one ends, and its share
      // goes down before: a strip that is cut at its full height would stand there like a wall.
      vec4 back=texelFetch(breakerFound,ivec2(one.x,4*one.y+3),0);
      if(int(floor((way<0?back.z:back.y)+.5))!=from)break;
      vec4 next=texelFetch(breakerFound,ivec2(one.x,4*one.y),0);
      if(next.x<=0.)break;
      share[FAR+way*i]=next.z;
      if(i<3)clock[2+way*i]=next.w;
    }
  }
  float most=1.;
  for(int i=2;i<=2*FAR-2;i++){
    // A gap has water on both sides, an end has not.
    float here=share[i]<0.?0.:min(max(share[i],max(share[i-1],share[i-2])),max(share[i],max(share[i+1],share[i+2])));
    most=min(most,here+.1*abs(float(i-FAR)));
  }
  line.z=most;
  for(int i=0;i<4;i++)for(int k=0;k<4-i;k++)if(clock[k]>clock[k+1]){float keep=clock[k];clock[k]=clock[k+1];clock[k+1]=keep;}
  line.w=clock[2];
}
