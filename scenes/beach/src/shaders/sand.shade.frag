// Share of the lamp that reaches the sand over the crests between them.
varying vec2 st;
void main(){
  vec2 s=st*sandPlace.zw+sandPlace.xy,q=vec2(s.x,-s.y),way=normalize(toLamp.xz);
  float low=toLamp.y/length(toLamp.xz),own=bed(q)+textureLod(sandMap,st,0.).x+.0008,crest=-1.;
  float t=.007*(1.+.25*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
  for(int i=0;i<27;i++){
    vec2 far=q+way*t,uv=sandUV(far);
    float share=step(0.,uv.y)*step(uv.y,1.);
    crest=max(crest,(bed(far)+share*textureLod(sandMap,uv,log2(max(1.,t*18.))).x-own)/t);
    t*=1.235;
  }
  // The disc of the lamp and the haze around it.
  gl_FragColor=vec4(smoothstep(-.012,.016,low-crest));
}
