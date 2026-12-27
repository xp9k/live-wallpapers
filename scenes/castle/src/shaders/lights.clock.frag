uniform vec4 hands;      // direction of the hour hand, of the minute hand
uniform float radius;
uniform vec3 middle,right;
in vec2 own;
out vec4 colour;
// A flat hand of old gilded iron: slim, widest at a third, with a short tail. d: along, across.
float hand(vec2 way,float tip,float wide){
  vec2 d=vec2(dot(own,way),abs(dot(own,vec2(way.y,-way.x))));
  float t=clamp(d.x/tip,0.,1.),half_=wide*(t<.32?mix(.55,1.,t/.32):mix(1.,.16,(t-.32)/.68));
  return min(max(d.y-half_,max(-d.x-.16,d.x-tip)),length(d-vec2(-.14,0.))-wide*.95);
}
void main(){
  float grain=820.*radius*pixels/-middle.z;
  float a=hand(hands.xy,.54,.078),b=hand(hands.zw,.84,.052),pin=length(own)-.070,d=min(min(a,b),pin);
  float solid=clamp(.5-d*grain,0.,1.);
  vec3 n=normalize(cross(right,vec3(0.,1.,0.)));
  // The shade of the hands on the dial.
  float under=clamp(.5-(d-.03)*grain,0.,1.)*.45*(1.-solid)*clear(-middle.z);
  // A cut along the middle: one half of each hand is a little brighter.
  vec2 way=a<b?hands.xy:hands.zw;
  float half_=smoothstep(-.5,.5,dot(own,vec2(way.y,-way.x))*grain);
  vec3 c=lit(vec3(.42,.30,.125)*mix(.78,1.12,half_),n,.95,.75,vec3(.46,.29,.115)*mix(.8,1.1,half_));
  colour=vec4(toScreen(air(c,-middle.z))*solid,solid+under);
}
