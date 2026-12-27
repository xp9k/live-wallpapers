in vec2 at;
in float seen;
uniform vec3 rainLight;
void main(){
  // Drops mirror the whole sky: they are as bright as it, brighter than palm, sea and sand behind them.
  float cover=seen*(1.-at.x*at.x)*smoothstep(0.,.25,at.y)*smoothstep(1.,.6,at.y);
  colour=rainLook(rainLight,cover);
}
