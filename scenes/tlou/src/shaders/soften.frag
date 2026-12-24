// Averages the sixteen starts of beams.frag, only between points at a similar distance.
varying vec2 st;
uniform sampler2D raw;
uniform vec2 airPixel;
void main(){
  vec4 own=texture2D(raw,st),sum=vec4(0.);
  float weight=0.;
  for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){
    vec4 c=texture2D(raw,st+vec2(x,y)*airPixel);
    float w=exp(-60.*abs(c.g-own.g))+1e-4;
    sum+=c*w;weight+=w;
  }
  gl_FragColor=vec4(sum/weight);
  gl_FragColor.g=own.g;
}
