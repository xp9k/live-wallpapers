// A wave should lie in the same slot all along its crest. xy: two slots of this column that change places, counted from 1.
// Every wave wants the slot that it has some columns to the left. If two want the same one the longer crest gets it.
out vec4 swap;
void main(){
  last=textureSize(surfState,0)-1;
  swap=vec4(0.);
  int x=int(gl_FragCoord.x),want[6],far[6];
  for(int k=0;k<6;k++){
    want[k]=k;far[k]=0;
    if(PUT(x,k).w<=0.||CLOCK(x,k).y<0.)continue;
    for(int i=1;i<=8&&x-i>=0;i++){
      int at=slotAt(x-i,x-i+1,want[k],PUT(x-i+1,want[k]),CLOCK(x-i+1,want[k]).y,surfGrid.x);
      if(at<0)break;
      want[k]=at;far[k]=i;
    }
  }
  int most=0;
  for(int k=0;k<6;k++){
    int to=want[k];
    if(to==k||far[k]<=most||want[to]==to&&far[to]>=far[k])continue;
    most=far[k];swap.xy=vec2(k+1,to+1);
  }
}
