// The development of develop.frag for the 2.5D picture.
vec3 film(vec3 c){
  // AgX (Troy Sobotka), polynomial fit by Benjamin Wrensch.
  const mat3 into=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 back=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=into*c;
  c=clamp((log2(max(c,1e-7))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 x2=c*c,x4=x2*x2;
  c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=pow(max(c,0.),vec3(1.53));
  return clamp(back*(l+(c-l)*.99),0.,1.);
}
// The lens is darker towards the corners. at: 0..1 on the screen.
float corners(vec2 at){return 1.-.62*smoothstep(.12,.75,length((at-.5)*vec2(1.,.62))*1.18);}
