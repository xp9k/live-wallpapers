// A front in a column that no slot follows yet, and the slot that it gets. Crests grow sideways: first comes a wave
// that a neighbour follows already, then the strongest front that nobody knows.
// x place, y its jump in metres, z speed towards shore, w slot. Nothing: y 0.
out vec4 found;
float dx,taken[6];
int wide;
float level(int i){ivec2 c=ivec2(int(gl_FragCoord.x),clamp(i,0,last.y));return cell(c).x+ground(c);}
float jumps(int i){return level(i+wide)-level(i-wide);}
float beside(float s){float near=9.;for(int k=0;k<6;k++)near=min(near,abs(s-taken[k]));return near;}
void main(){
  last=textureSize(surfState,0)-1;
  found=vec4(0.);
  dx=surfGrid.x;wide=int(floor(.7/dx+.5));
  int x=int(gl_FragCoord.x),slot=-1,before=5;
  float coast=shoreline(place(gl_FragCoord.xy).x);
  bool room=false;
  for(int k=0;k<6;k++){
    vec4 one=PUT(x,k);
    taken[k]=one.w>0.?one.x:-99.;
    room=room||one.w<=0.;
  }
  if(!room)return;
  int most=int(ceil(.6/dx));
  for(int i=1;i<=most&&found.y==0.;i++)for(int side=-1;side<=1;side+=2){
    int n=x+side*i;
    if(n<0||n>last.x)continue;
    for(int k=0;k<6;k++){
      vec4 one=PUT(n,k);
      if(one.w<.15||CLOCK(n,k).y<0.||one.x<coast-.5||beside(one.x)<1.1+.5*float(i)*dx)continue;
      float jump=jumps(int((one.x-NEAR)/dx));
      if(jump<.032)continue;
      found=vec4(one.x,jump,one.y,0.);
      slot=taken[k]<0.?k:-1;
    }
  }
  if(found.y==0.){
    float high=.07;
    int best=-1;
    for(int i=max(wide,int((coast-.4-NEAR)/dx));i<=last.y-2*wide;i++){
      float s=NEAR+(float(i)+.5)*dx,jump=jumps(i);
      // On the shoulder of a known wave the jump still grows towards it: that is no wave of its own.
      if(jump>high&&beside(s)>1.6&&jump>=jumps(i-wide)&&jump>=jumps(i+wide)&&cell(ivec2(x,i-1)).x>.012){high=jump;best=i;}
    }
    if(best<0)return;
    found=vec4(NEAR+(float(best)+.5)*dx,high,.9*sqrt(G*max(.03,cell(ivec2(x,best)).x)),0.);
  }
  // Otherwise the slot after that of the wave ahead: so most columns choose the same.
  float ahead=-99.;
  for(int k=0;k<6;k++)if(taken[k]>ahead&&taken[k]<found.x){ahead=taken[k];before=k;}
  for(int i=1;i<=6&&slot<0;i++){int k=(before+i)%6;if(taken[k]<0.)slot=k;}
  found.w=float(slot);
}
