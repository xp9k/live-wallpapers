// A map as it is stored -> a texture in the points of the screen. KIND 0: colours, 1: the three
// grey numbers of a form and the distance, 2: four stations of shade.
uniform sampler2D stored,storedFar;
uniform vec4 goal;      // width and height of the target, points of the stored map for one of its points, 0
uniform vec4 rect,held; // what the stored map and the target cover, points of the picture
uniform vec4 gap,fold;  // empty columns that the stored map and the target leave out: begin, width, stretch
out vec4 colour;
// A cubic curve a little narrower than a point of the target. The mean of an area would be softer, stone stays crisp.
const float edge=-1.;
float weight(float x){x=abs(x);return x<1.?1.+x*x*((edge+2.)*x-edge-3.):x<2.?edge*(x*(x*(x-5.)+8.)-4.):0.;}
// uv: the place on the plate; low, share: the part of the stored picture that holds the map.
vec4 look(vec2 uv,vec2 low,vec2 share){
  vec2 all=vec2(textureSize(stored,0)),many=share*all,at=uv*many-.5,first=floor(at+1e-3);
  float wide=max(goal.z*.7,1.);
  int reach=int(ceil(wide*2.));
  vec4 sum=vec4(0.),least=vec4(1.),most=vec4(0.);float part=0.;
  for(int j=1-reach;j<=reach;j++)for(int i=1-reach;i<=reach;i++){
    vec2 q=first+vec2(i,j),d=(q-at)/wide;
    float w=weight(d.x)*weight(d.y);
    vec4 c=texelFetch(stored,ivec2(low*all+clamp(q,vec2(0.),many-1.)),0);
    sum+=c*w;part+=w;
    // No light or dark seam beside an edge: the result stays between its neighbours.
    if(max(abs(d.x),abs(d.y))<=1.01){least=min(least,c);most=max(most,c);}
  }
  return clamp(sum/part,least,most);
}
void main(){
  vec2 uv=gl_FragCoord.xy/goal.xy;
  uv.x/=fold.z;if(uv.x>fold.x)uv.x+=fold.y;
  uv=clamp((held.xy+uv*held.zw-rect.xy)/rect.zw,0.,1.);
  vec2 q=uv;
  q.x=(q.x>gap.x+gap.y?q.x-gap.y:min(q.x,gap.x))*gap.z;
#if KIND==0
  colour=look(q,vec2(0.),vec2(1.));
#elif KIND==1
  const vec2 third=vec2(1.,1./3.);
  colour=vec4(look(q,vec2(0.),third).r,look(q,vec2(0.,1./3.),third).r,look(q,vec2(0.,2./3.),third).r,textureLod(storedFar,uv,0.).r);
#else
  colour=vec4(look(q,vec2(0.),vec2(.5)).r,look(q,vec2(.5,0.),vec2(.5)).r,look(q,vec2(0.,.5),vec2(.5)).r,look(q,vec2(.5),vec2(.5)).r);
#endif
}
