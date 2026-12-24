varying vec2 st;
uniform sampler2D depthMap;
uniform vec2 sun,viewSpan;
void main(){
  float depth=4./(40.-texture2D(depthMap,st).r*39.9);
  // The nearness lets the full size picture pick the samples of the same object.
  gl_FragColor=vec4(.2*scatter((st-sun)*viewSpan+sourceAngle,depth),min(1.,1./depth),0.,1.);
}
