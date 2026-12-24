// Joins air and glow with the picture and develops it: exposure, film curve, vignette, dither.
varying vec2 st;
uniform sampler2D frame,air,halo,depthMap;
uniform mat4 toRoom;
uniform vec3 eye,beamTint,hazeTint;
uniform float exposure;
uniform vec4 phase;
uniform vec2 pixel;
// The air is smooth and small. Samples that belong to another distance are left out, so
// that bars and leaves keep sharp edges.
vec2 scattered(float nearness){
  ivec2 size=textureSize(air,0);
  vec2 at=st*vec2(size)-.5,f=fract(at);
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    ivec2 corner=ivec2(i&1,i>>1);
    vec4 c=texelFetch(air,clamp(ivec2(floor(at))+corner,ivec2(0),size-1),0);
    vec2 w=mix(1.-f,f,vec2(corner));
    sum+=vec3(c.rb,1.)*((w.x*w.y+.01)*exp(-60.*abs(c.g-nearness))+1e-5);
  }
  return sum.xy/sum.z;
}
// A soft negative printed on matt paper: contrast in the shadows, a long shoulder, white
// far below the white of the screen and a trace of olive in the blacks.
vec3 film(vec3 x){
  vec3 v=pow(x*3.75,vec3(1.2));
  return .62*v/(1.+v)+vec3(.0002,.0003,.0002);
}
vec3 air_,glow;
float gain,lantern;
vec3 picture(vec3 c){
  c=mix(c+air_,glow,.025)*gain;
  // By moonlight the eye sees no colours, only cold grey, and half as many in the blue hour.
  // Fireflies keep theirs: over the garden any warm light is one, in front of a leaf only a
  // light far stronger than the moon can make a yellow leaf.
  float warm=c.r-1.3*c.b,glows=mix(smoothstep(.16,.35,warm),smoothstep(.004,.03,warm),lantern);
  c=mix(c,dot(c,vec3(.17,.46,.5))*(vec3(.72,.96,1.36)+phase.z*vec3(-.2,-.05,.5)),(.85*phase.w+.45*phase.z*(1.-phase.y))*(1.-glows));
  return film(max(c,0.));
}
float grey(vec3 c){float l=dot(c,vec3(.25,.65,.1));return l/(l+.3);}
vec3 at(vec2 way){return texture2D(frame,st+way*pixel).rgb;}
// Smooths the steps of an edge along its direction. The samples are developed first:
// a bright sky must not eat thin dark things.
vec3 smooth_(vec3 own){
  // Four samples on the seams between the eight neighbours see all of them.
  vec4 around=vec4(grey(at(vec2(1.,.5))),grey(at(vec2(-.5,1.))),grey(at(vec2(-1.,-.5))),grey(at(vec2(.5,-1.))));
  float low=min(min(around.x,around.y),min(around.z,around.w)),high=max(max(around.x,around.y),max(around.z,around.w)),mid=grey(own);
  if(max(high,mid)-min(low,mid)<max(.03,.12*high))return picture(own);
  // A single bright pixel is the sliver of a face that turns away: it must not sparkle.
  if(mid>high)return picture(own*high*(1.-mid)/(mid*(1.-high)));
  vec2 rise=vec2(around.x-around.z+.5*(around.w-around.y),around.y-around.w+.5*(around.x-around.z)),way=vec2(-rise.y,rise.x);
  way=clamp(way/(min(abs(way.x),abs(way.y))+max(.008,.03*dot(around,vec4(1.)))),-6.,6.);
  vec3 a=at(-way/6.),b=at(way/6.),c=at(-way*.5),d=at(way*.5);
  vec3 near=.5*(picture(a)+picture(b));
  float far=.25*(grey(a)+grey(b)+grey(c)+grey(d));
  return far<low||far>high?near:.5*near+.25*(picture(c)+picture(d));
}
void main(){
  vec4 p=toRoom*vec4(vec3(st,texture2D(depthMap,st).r)*2.-1.,1.);
  vec2 light=scattered(1./distance(p.xyz/p.w,eye)),off=(st-vec2(.62,.45))*vec2(1.,.8);
  air_=light.x*beamTint+light.y*hazeTint;
  glow=texture2D(halo,st).rgb;
  // 1 where the view goes past all leaves into the garden.
  lantern=step(p.z/p.w,-1.2);
  gain=exposure/(1.+1.6*dot(off,off));
  gl_FragColor=vec4(smooth_(texture2D(frame,st).rgb),1.);
  #include <colorspace_fragment>
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor.rgb+=(grain-.5)/255.;
}
