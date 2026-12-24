// The picture of the hour with haze that drifts in the beam, and grain.
uniform sampler2D picture,drift,cloud;
uniform float time,seed;
in vec2 st,at;
out vec4 colour;
float dice(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 c=texelFetch(picture,p,0).rgb,more=texelFetch(drift,p,0).rgb;
  // The clouds repeat after 64 units of the noise, and so does the time of picture.js.
  vec2 q=st*vec2(1.78,1.);
  float thick=.34*texture(cloud,(q*9.+time*vec2(.05,-.08))/64.).r+.22*texture(cloud,(q*21.+time*vec2(-.06,-.11))/64.).r-.28;
  c+=more*thick*1.2;
  float l=dot(c,vec3(.33)),g=dice(gl_FragCoord.xy)+dice(gl_FragCoord.xy+91.7)-1.;
  colour=vec4(c+g*(1./255.+.010*sqrt(max(l,0.))*(1.-l)),1.);
}
