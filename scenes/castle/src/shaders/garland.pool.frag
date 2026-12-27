// It falls with the square of the way through the air, the depth of the fir says how far the needles
// behind this pixel are from the bulb. It multiplies what the fir shows there: dark needles stay dark, and
// snow, bright already, takes only what leaves it below white, so that it keeps the colour of the light.
in vec2 off,spot;
flat in vec4 light;
flat in float reach;
uniform highp sampler2D firColour;
out vec4 colour;
void main(){
  float deep=firAway(spot)-light.w;
  float d=dot(off,off)+deep*deep*1.6,edge=max(0.,1.-d/(reach*reach));
  if(edge<=0.)discard;
  vec2 q=(spot-firRect.xy)/firRect.zw;
  vec3 c=textureLod(firColour,vec2(q.x,1.-q.y),0.).rgb,more=c*light.rgb*(edge*edge/(d+.0075));
  float left=max(.93-max(c.r,max(c.g,c.b)),.004),most=max(more.r,max(more.g,more.b));
  more*=left/sqrt(left*left+most*most);
  colour=vec4(more/(1.-min(c,.93)),0.);   // blended as more light on what is there: 1 - (1 - a)(1 - b)
}
