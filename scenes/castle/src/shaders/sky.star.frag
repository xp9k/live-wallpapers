in vec2 own;
flat in vec3 look;   // warmth, light, radius
out vec4 colour;
void main(){
  float d=length(own)/look.z,a=exp(-d*d*2.4)*(1.-smoothstep(.9,1.5,d));
  vec3 c=look.x<.6?mix(vec3(.74,.85,1.),vec3(1.),look.x/.6):mix(vec3(1.),vec3(1.,.82,.62),(look.x-.6)/.4);
  colour=vec4(toScreen(c*look.y*a),0.);          // light is added
}
