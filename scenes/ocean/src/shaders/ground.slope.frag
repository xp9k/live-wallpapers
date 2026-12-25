// Heights to slopes (rg). GRAIN: millimetres, tone and bits of the sand go to b and a. Else the height goes to b, the
// second half of a wide picture to a, and slopes are the rise in heights per 100 points.
varying vec2 st;
uniform sampler2D from;
uniform float parts,steep;
vec4 texel(ivec2 p,ivec2 size,int part){return texelFetch(from,ivec2((p.x+size.x)%size.x+part*size.x,(p.y+size.y)%size.y),0);}
void main(){
  ivec2 size=ivec2(textureSize(from,0).x/int(parts),textureSize(from,0).y),p=ivec2(gl_FragCoord.xy);
  #define h(x,y) texel(p+ivec2(x,y),size,0).r
  float a=h(-1,-1),b=h(0,-1),c=h(1,-1),d=h(-1,0),e=h(1,0),f=h(-1,1),g=h(0,1),i=h(1,1);
  vec2 s=vec2(c+2.*e+i-a-2.*d-f,f+2.*g+i-a-2.*b-c)*.125;
  vec4 own=texel(p,size,0);
#ifdef GRAIN
  gl_FragColor=vec4(clamp(s*steep,-.5,.5)+.5,own.gb);
#else
  gl_FragColor=vec4(clamp(s*steep,-.5,.5)+.5,own.r,parts>1.?texel(p,size,1).r:1.);
#endif
}
