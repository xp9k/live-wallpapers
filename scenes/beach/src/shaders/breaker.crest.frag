// Every wave once at every column of the strips, smooth along its crest and with what makes it uneven.
// Four rows for a wave:
// 0 place of the front, height, share of its own shape in the sea there, clock
// 1 kind, level of the trough, lean, what its unevenness hangs on
// 2 unevenness: long, middle, short, jets of the splash
// 3 how many seconds its white water lives, numbers of the same wave one column to the left and to the right, -1 for none,
//   strength of the white water 0..1 and on top of it four times the turbulence of the bore in fifteenths
layout(location=0) out vec4 line;
uniform vec4 breakerSpan; // left and right end, world x, number of columns, time
float toss(ivec2 at,int seed){
  uvec3 v=uvec3(at.x+4096,at.y+4096,seed)*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;
  return float(v.x)/4294967296.;
}
float noise(vec2 p,int seed){
  ivec2 i=ivec2(floor(p));
  vec2 f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(toss(i,seed),toss(i+ivec2(1,0),seed),f.x),mix(toss(i+ivec2(0,1),seed),toss(i+1,seed),f.x),f.y);
}
int within(int col){return clamp(col,0,textureSize(surfLines,0).x-1);}
// The number in the list that a wave has in another column. Numbers pass from wave to wave, so its place decides. One that
// dies beside it must not draw it away. Where two numbers hold the same wave the lower one counts.
int again(int col,float s,float most){
  int found=-1;
  float best=9.;
  for(int k=0;k<CRESTS;k++){
    vec4 one=texelFetch(surfLines,ivec2(within(col),3*k),0);
    float off=abs(one.x-s),cost=off+.5*(1.-one.w);
    if(one.w>.05&&off<most&&cost<best-.12){best=cost;found=k;}
  }
  return found;
}
// The same for a wave that is missing in just one column: it keeps the number that it has to the left of the gap.
int bridge(int col,float s,float rise,float most){
  int k=again(col,s,most);
  if(k>=0)return k;
  k=again(col-1,s-rise,most);
  return k>=0&&again(col+1,s+rise,most)>=0&&texelFetch(surfLines,ivec2(within(col),3*k),0).w<=.05?k:-1;
}
Crest held(int col,int k){
  Crest c=crestOf(within(col),k);
  if(c.life<=.05){
    c=crestOf(within(col-1),k);
    c.s+=c.lean/(surfColumn(1.)-surfColumn(0.));
  }
  return c;
}
void main(){
  line=vec4(0.);
  int slot=int(gl_FragCoord.y)/4,row=int(gl_FragCoord.y)-4*slot;
  float step_=(breakerSpan.y-breakerSpan.x)/(breakerSpan.z-1.),x=breakerSpan.x+step_*(gl_FragCoord.x-.5),col=surfColumn(x),cell=1./(surfColumn(1.)-surfColumn(0.));
  int here=int(col);
  float f=fract(col)-.5;
  Crest c=held(here,slot);
  if(c.life<=0.||c.s<=0.||bridge(here,c.s,c.lean*cell,.4)!=slot)return;
  vec4 a=vec4(0.),b=vec4(0.);
  float sum=0.,all=0.,torn=1.;
  for(int i=-3;i<=3;i++){
    float d=float(i)-f,w=max(0.,1.-d*d/12.25);
    w*=w;
    all+=w;
    int k=bridge(here+i,c.s+c.lean*float(i)*cell,c.lean*cell,.3+.25*abs(d));
    if(k<0){torn=min(torn,smoothstep(.36,1.,abs(d)/3.5));continue;}
    Crest one=held(here+i,k);
    a+=w*vec4(one.s-one.lean*d*cell,one.height,one.life,one.roller);
    b+=w*vec4(one.kind,one.trough,one.lean,0.);
    sum+=w;
  }
  if(sum<.02)return;
  float s=a.x/sum,life=a.z/all,height=a.y/sum;
  b/=sum;
  // The share has to be nothing where the strip is cut, or the sea would show a hole there: so it goes down before a kink
  // that no link reaches over. The ends run out over some metres into the sea, not like the end of a loaf. And where one part of the crest still
  // waits while the next one falls already, the water between them hangs together.
  float ends=c.life/9.,clock=0.,near=c.life;
  for(int way=-1;way<=1;way+=2){
    vec2 at=vec2(c.s,c.lean);
    float whole=1.; // a kink ends the crest as well, but slowly
    for(int i=1;i<=4;i++){
      float n=float(way*i)-f/6.;
      int k=bridge(here+6*way*i,at.x+at.y*float(6*way)*cell,at.y*cell,.6);
      if(k<0)break;
      Crest one=held(here+6*way*i,k);
      whole*=1.-smoothstep(.15,.42,abs(one.s-at.x-at.y*float(6*way)*cell));
      at=vec2(one.s,one.lean);
      float w=exp(-.22*n*n)*one.life*whole;
      ends+=whole*one.life/9.;
      clock+=w*clamp(one.tau-c.tau,-4.,4.);
      near+=w;
    }
  }
  float tau=c.tau+(near>0.?clock/near:0.);
  // No crest is even. What differs along it belongs to this wave: way stays nearly the same while it runs in, and is
  // another one for the next wave.
  float way=.16*s+.48*breakerSpan.w,big=noise(vec2(x*.83,way),1)-.5,mid=noise(vec2(x*2.3,way*1.7),2)-.5,small=noise(vec2(x*5.3,way*2.6),3)-.5;
  // The white water lives longer in one place than in another, for so many seconds.
  float even=smoothstep(.35,.9,height),strong=smoothstep(.22,.78,mix(.42,.74,even)*noise(vec2(x*.21,way*.6),8)+mix(.58,.26,even)*noise(vec2(x*.55,way*1.1+.03*max(0.,tau)),9)),roller=a.w/sum;
  float lasts=mix(.75,1.7,strong)*mix(.75,1.2,roller)*sqrt(clamp(height/.4,.5,1.6));
  // A wave that still waits looks as the tank has it, and so does a bore whose white water is gone: no strip for them.
  float busy=smoothstep(-5.95,-5.,tau)*(1.-smoothstep(1.5,1.9,max(0.,tau)*sqrt(height/9.81)/lasts));
  if(row==0)line=vec4(s,height*(1.+.22*big+.10*mid),life*torn*busy*smoothstep(.56,.97,ends),tau+(.9*big+.5*mid)*smoothstep(-4.,-1.5,tau));
  else if(row==1)line=vec4(clamp(b.x+.35*big,0.,1.),b.y,b.z,way);
  else if(row==2)line=vec4(big,mid,small,noise(vec2(x*2.1,way),4)*.62+noise(vec2(x*5.2,way*2.),5)*.5);
  else line=vec4(lasts,bridge(int(surfColumn(x-step_)),s-b.z*step_,b.z*cell,.45+.8*step_),bridge(int(surfColumn(x+step_)),s+b.z*step_,b.z*cell,.45+.8*step_),strong+4.*floor(15.*clamp(roller,0.,1.)+.5));
}
