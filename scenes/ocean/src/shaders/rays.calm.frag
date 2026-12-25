// The mean of the sixteen neighbours that share the steps of a ray, without those of another object.
uniform sampler2D from;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy),last=textureSize(from,0)-1;
  float s=texelFetch(from,at,0).a,narrow=6./s;
  vec4 sum=vec4(0.);
  for(int j=-1;j<3;j++)for(int i=-1;i<3;i++){
    vec4 c=texelFetch(from,clamp(at+ivec2(i,j),ivec2(0),last),0);
    sum+=vec4(c.rgb,1.)*(exp(-abs(c.a-s)*narrow)+1e-4);
  }
  gl_FragColor=vec4(sum.rgb/sum.a,s);
}
