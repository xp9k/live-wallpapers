// What a tank keeps of every wave, slot by slot, see surf.track.frag. Only the passes that follow the waves read it.
uniform sampler2D crestPlace,crestClock,crestForm;
#define PUT(x,k) texelFetch(crestPlace,ivec2(x,k),0)
#define CLOCK(x,k) texelFetch(crestClock,ivec2(x,k),0)
#define FORM(x,k) texelFetch(crestForm,ivec2(x,k),0)
// clock.y holds two things, below 0 for a wave that leaves: how often it has reformed and its rank, the greatest height that
// it has had anywhere along its crest.
float eraOf(float v){return v<0.?-1.-floor(-v/8.):floor(v/8.);}
float rankOf(float v){return mod(abs(v),8.);}
// Two columns see the same wave. far: their distance in metres.
bool joined(vec4 a,vec4 b,float ya,float yb,float far){return a.w>0.&&b.w>0.&&abs(a.x-b.x)<.4+.55*far&&eraOf(ya)==eraOf(yb);}
// The slot in which column n holds wave k of column x, or -1. Slots may change along a crest. Where a crest forks only the
// nearer branch goes on.
int slotAt(int n,int x,int k,vec4 a,float y,float far){
  int at=-1;
  float least=9.;
  for(int m=0;m<6;m++){
    vec4 one=PUT(n,m);
    float gap=abs(one.x-a.x);
    if(gap<least&&joined(a,one,y,CLOCK(n,m).y,far)){least=gap;at=m;}
  }
  if(at<0)return at;
  float s=PUT(n,at).x;
  bool free=true;
  for(int m=0;m<6;m++){
    vec4 one=PUT(x,m);
    if(m!=k&&one.w>0.&&CLOCK(x,m).y>=0.&&abs(one.x-s)<least)free=false;
  }
  return free?at:-1;
}
