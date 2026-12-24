// Develops the light of the hour once, so that a frame only has to show it.
uniform sampler2D light,fog,leaf;
uniform float dim;
in vec2 st,at;
layout(location=0) out vec4 picture;
layout(location=1) out vec4 drift;     // what a thicker cloud in the beam adds
layout(location=2) out vec4 leaves;
vec3 eye(vec3 c,vec3 glow){
  c=mix(c,glow,.045);
  float l=dot(c,vec3(.15,.6,.25));
  c=mix(c,l*vec3(.80,.95,1.38),dim*.55*(1.-smoothstep(.0,.6,l)));
  return film(c*corners(at));
}
void main(){
  vec3 glow=vec3(0.);
  float left=1.;
  for(int i=1;i<7;i++){
    float own=i<6?.45:1.,level=float(i);
    vec2 off=exp2(level)*.5/vec2(textureSize(light,0));
    vec3 c=vec3(0.);
    for(int k=0;k<4;k++){vec2 p=at+off*(vec2(k&1,k>>1)*2.-1.);c+=textureLod(light,p,level).rgb+textureLod(fog,p,level).rgb;}
    glow+=c*.25*left*own;left*=1.-own;
  }
  vec3 c=texelFetch(light,ivec2(gl_FragCoord.xy),0).rgb,f=texelFetch(fog,ivec2(gl_FragCoord.xy),0).rgb;
  vec3 plain=eye(c+f,glow);
  picture=vec4(plain,1.);
  drift=vec4((eye(c+f*1.5,glow)-plain)*2.,1.);
  leaves=vec4(eye(texelFetch(leaf,ivec2(gl_FragCoord.xy),0).rgb+f,glow),1.);
}
