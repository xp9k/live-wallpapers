in vec2 at;
in vec4 body;
uniform sampler2D snowNoise;
uniform vec4 blow;
uniform vec4 range;    // nearest and farthest distance
uniform vec4 flow;     // how far the sheets of noise have moved, in their own lengths
out vec4 colour;
// Long threads that lie side by side and wind about each other, at a height above the ground.
float threads(float height,float seed){
  float far=820.*(2.3-height)/max(at.y-492.,.5),x=(at.x-640.)*far/820.,w=log(far);
  float edge=smoothstep(range.x*.94,range.x*1.06,far)*(1.-smoothstep(range.y*.82,range.y,far));
  if(edge<=0.)return 0.;
  float bend=texture(snowNoise,vec2(x/88.-flow.x,w*.5+seed)).r-.5;
  float v=texture(snowNoise,vec2(x/61.-flow.y,w*1.25+seed+bend*.42)).g;
  float where=texture(snowNoise,vec2(x/44.-flow.z,w*.8+seed*2.+bend*.2)).a;
  float thin=1.-smoothstep(0.,.085,abs(v-.5)),soft=1.-smoothstep(0.,.30,abs(v-.47));
  return edge*(thin*.75+soft*.32)*smoothstep(.36,.66,where);
}
void main(){
  if(body.a<=0.)discard;
  float low=threads(.02,.13),high=threads(.24,.57);
  // Single grains, drawn out by their speed.
  float grain=texture(snowNoise,vec2((at.x-640.)/max(at.y-492.,6.)*.17-flow.w,at.y/150.)).b;
  float a=blow.w*body.a*(low+high*.55*body.a)*(.45+1.1*grain);
  a=min(a,.85);
  colour=vec4(toScreen(body.rgb),1.)*a;
}
