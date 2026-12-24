uniform sampler2D leftCloth,rightCloth;
uniform int layer;
in vec2 st,at,seen;
in float shine;
vec3 linear(vec3 c){return pow(c,vec3(2.2));}
void main(){
  float near=texture(light,st).b;
  if(layer==2){
    colour=vec4(0.,0.,0.,texture(light,st).r*mix(.3,.5,day));
  }else if(layer==1){
    vec4 cloth=texture(rightCloth,at,-.4);
    colour=vec4(tone(cloth.rgb*pow(shine,.45),st,near),cloth.a);
  }else{
    // The lace stands before the still window: what shows through it does not move with it.
    vec4 cloth=texture(leftCloth,at,-.4);
    if(cloth.a<.004)discard;
    vec3 sum=linear(cloth.rgb)*shine*cloth.a+linear(texture(room,seen,-.4).rgb)*(1.-cloth.a);
    colour=vec4(tone(pow(sum,vec3(1./2.2)),st,mix(texture(light,seen).b,near,cloth.a)),1.);
  }
}
