// Metres -> the frame of the fir, through the lens of the painting: its horizon lies low, walls stay upright.
uniform vec4 onFrame;                 // screen -> frame: scale, shift
uniform vec4 firSpan;                 // nearest and farthest distance
vec4 stand(vec3 q){
  float d=-q.z,n=firSpan.x,f=firSpan.y;
  vec2 s=place(vec2(640.+820.*q.x/d,492.-820.*(q.y-2.3)/d)).xy*onFrame.xy+onFrame.zw;
  return vec4(s*d,((f+n)*d-2.*f*n)/(f-n),d);
}
vec3 spun(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
