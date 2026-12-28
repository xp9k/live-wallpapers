// A strip that rides with a crest. Its points come from breaker.form.frag.
uniform highp sampler2D breakerSpots,breakerInner,breakerWaves,breakerLine;
varying vec2 waterAt,waterTilt;
varying vec3 waterPoint;
varying vec4 breakerTurn;  // normal, share of the wave's own shape
varying vec4 breakerIn;    // air, thickness, clock, way along the section
varying vec4 breakerWave;  // height, 0..1 the lip hangs over, how far the halves before and after the blow overlap, splash
varying vec4 breakerRoof;  // z and y of the crest, z and y of the tip of the lip
varying vec3 breakerMark;  // what the unevenness of the wave hangs on, place along the section, 0 before the blow, 1 after it.
                          // A splash: 2, and its height 0..1 instead of the place
#define LINE(one,row_) texelFetch(breakerLine,ivec2((one).x,4*(one).y+(row_)),0)
ivec2 beside(ivec2 one,int way){
  int x=one.x+way;
  if(one.y<0||x<0||x>=textureSize(breakerLine,0).x)return ivec2(x,-1);
  vec4 rest=LINE(one,3);
  int k=int(floor((way<0?rest.y:rest.z)+.5));
  return ivec2(x,k>=0&&LINE(ivec2(x,k),0).z>.02?k:-1);
}
void main(){
  // Every strip is drawn twice, before and after the blow, and its splash comes third. What lies behind has to be drawn first:
  // until the lip strikes that is the hollow, afterwards the back of the wave behind its splash.
  bool splash=position.z>1.5;
  int part=splash?2:gl_InstanceID/CRESTS,first=splash?gl_InstanceID:gl_InstanceID-part*CRESTS,r=int(position.y+.5);
  if(part==1)r=ROWS-1-r;
  breakerIn=breakerTurn=breakerRoof=breakerWave=vec4(0.);
  waterAt=waterTilt=vec2(0.);
  breakerMark=waterPoint=vec3(0.);
  // A place that is no number takes its triangles away.
  gl_Position=vec4(uintBitsToFloat(0x7fc00000u));
  // Between two columns lies a piece of its own: the wave may have another number in the next one.
  ivec2 a=ivec2(int(position.x+.5),first);
  vec4 lineA=LINE(a,0);
  if(lineA.z<=.02)return;
  ivec2 b=beside(a,1);
  if(b.y<0)return;
  float clockB=LINE(b,0).w;
  if(part==0?min(lineA.w,clockB)>0.:max(lineA.w,clockB)<0.)return;
  ivec2 at=mod(position.z,2.)<.5?a:b;
  int side=part==0?0:CRESTS;
  #define PLACE(one,row_) ivec2((one).x,((one).y+side)*ROWS+(row_))
  if(splash){
    // The water that the lip throws up: a thin curtain that stands where it went in, higher here and lower there. It is
    // drawn out as it rises. What it is torn into flies on as drops, see spray.js.
    vec4 own=texelFetch(breakerWaves,PLACE(at,ROW_TIP),0);
    if(max(texelFetch(breakerWaves,PLACE(a,ROW_TIP),0).w,texelFetch(breakerWaves,PLACE(b,ROW_TIP),0).w)<.02)return;
    vec4 foot=texelFetch(breakerSpots,PLACE(at,ROW_TIP),0);
    float v=position.y/12.,wave=LINE(at,1).w,x=foot.x+.7*wave;
    float high=textureLod(surfArt,vec2(x*.17,.13*wave),4.6).z,fine=textureLod(surfArt,vec2(x*.43,.29*wave),4.1).z;
    float h=own.w*clamp(1.5*high+.9*fine-.35,.12,1.6);
    breakerWave=vec4(own.xyz,h);
    breakerIn=vec4(1.,.02,texelFetch(breakerInner,PLACE(at,ROW_TIP),0).z,.42*v+.3*fine);
    breakerTurn=vec4(normalize(vec3(.8*(fine-.5),.45,1.)),1.);
    breakerRoof=foot.zyzy+vec4(-1.,0.,-1.,0.);
    breakerMark=vec3(wave,v,2.);
    waterPoint=foot.xyz+vec3(.5*(fine-.5)*h*v,h*(v-.10),(.15+.55*high)*h*v*v);
    waterAt=waterPoint.xz;
    gl_Position=projectionMatrix*viewMatrix*vec4(waterPoint,1.);
    return;
  }
  vec4 spot=texelFetch(breakerSpots,PLACE(at,r),0);
  breakerWave=texelFetch(breakerWaves,PLACE(at,r),0);
  if(breakerWave.z<=.02)return;
  breakerWave.z=.05+.35*abs(clockB-lineA.w);
  breakerIn=texelFetch(breakerInner,PLACE(at,r),0);
  // The normal from the section itself at this moment, and from the same place in the columns beside.
  #define SPOT(one,row_) texelFetch(breakerSpots,PLACE(one,clamp(row_,0,ROWS-1)),0).xyz
  #define ALIVE(one) ((one).y>=0&&texelFetch(breakerWaves,PLACE(one,r),0).z>.02)
  ivec2 before=beside(at,-1),behind=beside(at,1);
  vec3 left=ALIVE(before)?SPOT(before,r):spot.xyz,right=ALIVE(behind)?SPOT(behind,r):spot.xyz;
  vec3 turn=cross(SPOT(at,r+1)-SPOT(at,r-1),right-left);
  if(dot(turn,turn)<1e-14)turn=vec3(0.,1.,0.);
  breakerTurn=vec4(normalize(turn),spot.w);
  breakerRoof=vec4(texelFetch(breakerSpots,PLACE(at,ROW_CREST),0).zy,texelFetch(breakerSpots,PLACE(at,ROW_TIP),0).zy);
  breakerMark=vec3(LINE(at,1).w,along[r],part);
  waterPoint=spot.xyz;
  waterAt=spot.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(spot.xyz,1.);
}
