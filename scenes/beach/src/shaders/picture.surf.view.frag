// The surface as the picture needs it: height, its slopes to the right and out to sea, the ground.
// Dry cells take the level of the water beside them, so that the waterline runs smoothly between cells.
out vec4 made;
float level(ivec2 c){
  c=inside(c);
  float h=texelFetch(surfWater,c,0).x,b=groundAt(c);
  if(h>.0015)return h+b;
  float sum=0.,n=0.;
  for(int i=0;i<8;i++){
    int k=i<4?i:i+1;
    ivec2 at=inside(c+ivec2(k%3-1,k/3-1));
    float w=texelFetch(surfWater,at,0).x;
    if(w>.0015){sum+=w+groundAt(at);n++;}
  }
  return n>0.?min(sum/n,b-.004):b-.03;
}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float own=level(c),l=level(c-ivec2(1,0)),r=level(c+ivec2(1,0)),n=level(c-ivec2(0,1)),f=level(c+ivec2(0,1));
  made=vec4(own*.6+(l+r)*.12+(n+f)*.08,(r-l)/(2.*surfCell.x),(f-n)/(2.*surfCell.y),groundAt(c));
}
