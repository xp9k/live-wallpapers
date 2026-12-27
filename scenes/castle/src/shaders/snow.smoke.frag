in vec2 at;
flat in vec4 form;
flat in vec2 seed;
in vec4 body;
uniform sampler2D snowNoise;
uniform vec4 flow;     // how far the sheets of noise have moved, in their own lengths
out vec4 colour;
void main(){
  float along=clamp(at.x/max(form.x,.01),0.,1.),past=max(0.,at.x-form.x),share=min(1.,past/form.z);
  // Up from the edge; behind its end the snow slowly falls.
  float v=at.y-form.y*along+form.w*1.5*share*share;
  // It comes in puffs: at one place the edge smokes high, beside it hardly at all.
  float puff=texture(snowNoise,vec2(at.x/34.-flow.x+seed.x*7.,seed.x*11.+v*.012)).a;
  float bend=texture(snowNoise,vec2(at.x/30.-flow.x+seed.x,at.y/26.+seed.x*3.)).r-.5;
  v+=bend*form.w*(.25+1.9*share);
  float high=form.w*(.12+1.7*smoothstep(.36,.78,puff)+.8*share),low=mix(.05,form.w*1.1,min(1.,share*2.2));
  // The wind blows across the edge: what sinks behind the roof is hidden, only the flag hangs below.
  float a=v>0.?exp(-pow(v/high,1.25)*1.5):exp(-v*v/(low*low));
  // Shreds lean with the wind as they rise.
  float x=at.x-v*1.7;
  float wisp=texture(snowNoise,vec2(x/21.-flow.y+seed.x*2.,at.y/(10.*form.w)+bend*.10+seed.x)).g;
  float hair=texture(snowNoise,vec2(x/9.-flow.z+seed.x*5.,at.y/(4.*form.w)+wisp*.10)).r;
  float grain=texture(snowNoise,vec2(at.x*seed.y/360.-flow.w,at.y*seed.y/150.)).b;
  a*=1.5*smoothstep(.33,.54,puff)*smoothstep(.34,.66,wisp*.5+hair*.5)*smoothstep(-.4,.8,at.x)*(1.-smoothstep(.1,1.,share))*(.40+1.2*grain);
  a=min(body.a*a,.9);
  colour=vec4(toScreen(body.rgb),1.)*a;
}
