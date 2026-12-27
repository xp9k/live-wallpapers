// How far the moving fir is from the eye at a point of the picture, metres; 1e4 where it is not. For everything that
// is drawn after layer 30: put it before a shader, the uniforms are in the values that draw() gets.
uniform highp sampler2D firDepth;
uniform vec4 firRect;      // left, top, width, height in points of the picture
uniform vec4 firSpan;      // nearest and farthest distance
float firAway(vec2 p){
  vec2 q=(p-firRect.xy)/firRect.zw;
  if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return 1e4;
  float v=textureLod(firDepth,vec2(q.x,1.-q.y),0.).r;
  return v>=1.?1e4:firSpan.x*firSpan.y/(firSpan.y-v*(firSpan.y-firSpan.x));
}
