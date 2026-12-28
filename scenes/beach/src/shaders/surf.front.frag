// The waves as the others read them, see surf.crest.glsl: evened out along the crest, thinning out towards its ends.
// Two more rows hold the blows that strike the water now: place, half width, push in m/s2.
// No loop here is left with break, continue or return: Mesa's processor renderer in MOS 12 would never come back.
out vec4 front;
uniform sampler2D crestLook;
void main(){
  last=textureSize(surfState,0)-1;
  front=vec4(0.);
  int x=int(gl_FragCoord.x),row=int(gl_FragCoord.y);
  float dx=surfGrid.x;
  if(row>=3*CRESTS){
    // The falling lip, the water it throws up and the hollow that shuts press the water away to both sides.
    int found=0;
    for(int k=0;k<CRESTS;k++){
      vec4 a=PUT(x,k),b=CLOCK(x,k),c=FORM(x,k),d=texelFetch(crestLook,ivec2(x,k),0);
      float force=a.w*crestBlow(b.x)*smoothstep(.06,.2,d.y)*mix(.35,1.,c.z);
      if(b.y>=0.&&force>.001){
        float width=max(1.4*dx,.16+.26*d.y);
        if(found==row-3*CRESTS)front=vec4(a.x-crestReach(c.z)*d.y,width,.30*G*d.y*force/width,0.);
        found++;
      }
    }
    return;
  }
  int k=row/3,part=row%3;
  // Where the wave changes its slot along the crest both slots hold it for some columns, if there is room.
  if(PUT(x,k).w<=0.){
    int other=-1;
    for(int i=1;i<=3;i++)if(other<0)for(int side=-1;side<=1;side+=2){
      int n=x+side*i;
      if(n>=0&&n<=last.x&&PUT(n,k).w>0.&&CLOCK(n,k).y>=0.){
        int at=slotAt(x,n,k,PUT(n,k),CLOCK(n,k).y,float(i)*dx);
        if(at>=0)other=at;
      }
    }
    if(other<0)return;
    k=other;
  }
  vec4 a=PUT(x,k),b=CLOCK(x,k);
  // The same wave in the columns around, as far as it holds together.
  float reach=.42,sum=0.,lean=0.,spread=0.;
  vec4 one=vec4(0.),two=vec4(0.);
  float three=0.;
  int most=int(reach/dx),m[2]=int[2](k,k);
  vec4 l=texelFetch(crestLook,ivec2(x,k),0),f=FORM(x,k),p[2]=vec4[2](a,a),q[2]=vec4[2](b,b);
  float life=l.x;
  one=vec4(a.xy,l.yw);two=vec4(0.,f.z,b.zw);three=f.y;sum=1.;
  // Always one from either side: at the end of a crest one side alone would pull it along its slant.
  bool both=true;
  for(int i=1;i<=most;i++){
    float far=float(i)*dx,w=1.-far*far/(reach*reach);
    w*=w;
    for(int e=0;e<2;e++)if(both){
      int n=x+(2*e-1)*i;
      m[e]=n<0||n>last.x?-1:slotAt(n,n-2*e+1,m[e],p[e],q[e].y,dx);
      if(m[e]<0)both=false;
      else{p[e]=PUT(n,m[e]);q[e]=CLOCK(n,m[e]);}
    }
    if(both){
      // The place gives way a little only: a bend of the crest stays a bend.
      float even=a.x+clamp(.5*(p[0].x+p[1].x)-a.x,-.05,.05);
      for(int e=0;e<2;e++){
        ivec2 at=ivec2(x+(2*e-1)*i,m[e]);
        l=texelFetch(crestLook,at,0);f=FORM(at.x,at.y);
        sum+=w;
        one+=w*vec4(even,p[e].y,l.yw);two+=w*vec4(0.,f.z,q[e].zw);three+=w*f.y;
        lean+=w*float(2*e-1)*far*(p[e].x-a.x);spread+=w*far*far;
      }
    }
  }
  one/=sum;two/=sum;three/=sum;
  two.x=b.x; // the clock itself: it never runs backwards
  if(part==0)front=vec4(one.xyz,life*life*(3.-2.*life));
  else if(part==1)front=two;
  else front=vec4(lean/max(spread,1e-6),one.w,three,crestReach(two.y)*one.z);
}
