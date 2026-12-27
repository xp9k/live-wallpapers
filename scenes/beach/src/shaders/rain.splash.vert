// Where drops land: a tuft of droplets that jumps up and falls back within a fifth of a second.
in vec3 position; // across -1..1, up 0..1
in vec4 spot;     // four numbers of its own
uniform float rainClock,rainShare;
out vec3 at; // place in the card, age
out float seen,own;
float chance(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  float turn=rainClock*(4.+1.5*spot.w)+spot.z*97.,n=floor(turn),age=fract(turn),a=chance(vec2(n,spot.x*911.)),b=chance(vec2(n+.5,spot.y*877.));
  // Even over the ground: the wider the view, the more of them.
  float s=sqrt(mix(4.1*4.1,16.*16.,a));
  vec2 q=vec2((b*2.-1.)*.80*s,-s);
  own=chance(vec2(spot.w*631.,n));
  float size=mix(.022,.060,own*own);
  vec3 p=vec3(q.x,rainGround(q)+.004,q.y),to=normalize(cameraPosition-p),side=normalize(vec3(to.z,0.,-to.x)),up=normalize(cross(to,side));
  p+=to*.03+side*position.x*size+(up.y<0.?-up:up)*position.y*size*1.15;
  at=vec3(position.xy,age);
  seen=(1.-smoothstep(11.,16.,s))*smoothstep(0.,.3,rainShare);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
