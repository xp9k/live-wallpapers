// The tank of the surf: a staggered grid over the rectangle "area" of layout.js. Rows go from the
// beach out to sea. state: x depth of the water in a cell, y speed through its face towards +x,
// z speed through its face out to sea, w speed at which its surface rises.
uniform sampler2D surfState,surfBed;
uniform vec4 surfGrid; // size of a cell, time step, time, strength of the swell while the tank wakes up
// On a coarse grid: x pressure below a curved surface, y what drives it, z depth, w 1 where the wave breaks.
uniform sampler2D surfPush;
const float G=9.81;
ivec2 last;
vec4 cell(ivec2 c){return texelFetch(surfState,clamp(c,ivec2(0),last),0);}
float ground(ivec2 c){return texelFetch(surfBed,clamp(c,ivec2(0),last),0).r;}
// Depth that passes a face over the higher of its two grounds, from the side the water comes from.
float sill(float v,float a,float b,float z){return max(0.,(v>0.?a:b)-z);}
vec2 place(vec2 at){return vec2(LEFT+at.x*surfGrid.x,-NEAR-at.y*surfGrid.x);} // world xz of a grid point
vec4 pick(sampler2D map,vec2 at){
  ivec2 most=textureSize(map,0)-1,b=ivec2(floor(at-.5));
  vec2 f=fract(at-.5);
  #define P(x,y) texelFetch(map,clamp(b+ivec2(x,y),ivec2(0),most),0)
  return mix(mix(P(0,0),P(1,0),f.x),mix(P(0,1),P(1,1),f.x),f.y);
}
// One round towards the pressure that lets the water through nowhere. push as above, x the old one.
float pressed(ivec2 c,vec4 push){
  ivec2 most=textureSize(surfPush,0)-1;
  float size=surfGrid.x*float(last.x+1)/float(most.x+1),k=1./(size*size),sum=0.;
  for(int i=0;i<4;i++){
    ivec2 to=ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0);
    sum+=texelFetch(surfPush,clamp(c+to,ivec2(0),most),0).x;
  }
  float free=smoothstep(.1,.22,push.z)*(1.-smoothstep(.3,.8,push.w));
  return free*clamp((sum*k+push.y)/(4.*k+4./max(push.z*push.z,.01)),-3.*push.z,3.*push.z);
}
uniform sampler2D surfHeap; // x roller, yz speed, w height lost across a shoreward front in one cell
uniform sampler2D surfFront; // the waves, see surf.crest.glsl. Two more rows below them: blows, see surf.front.frag
int column(float x){return clamp(int((x-LEFT)/surfGrid.x),0,textureSize(surfFront,0).x-1);}
// Push of the falling lips on the water at a distance s from the eye, out to sea, m/s2. It drives the water away to both sides.
float crestPush(int column,float s){
  float sum=0.;
  for(int i=0;i<2;i++){
    vec4 blow=texelFetch(surfFront,ivec2(column,18+i),0);
    if(blow.z<=0.)break;
    float d=(s-blow.x)/blow.y;
    if(abs(d)<3.)sum+=blow.z*d*exp(-d*d);
  }
  return sum;
}
