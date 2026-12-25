// The finished waves of one square.
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D one,two;
uniform int size,square;
uniform float loud[3];
layout(location=0) out vec4 move;
layout(location=1) out vec4 slope;
layout(location=2) out vec4 fold;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy)+ivec2(square*size,0);
  vec4 a=texelFetch(one,at,0)/loud[square],b=texelFetch(two,at,0)/loud[square];
  // Crests are drawn together and become sharp, troughs wide.
  const float sharp=.85;
  move=vec4(a.y*sharp,a.x,a.z*sharp,0.);
  float x=1.+sharp*b.y,z=1.+sharp*b.z,turn=x*z-sharp*sharp*b.w*b.w;
  vec2 s=vec2(a.w,b.x)/max(vec2(x,z),vec2(.35));
  slope=vec4(s,s*s);
  fold=vec4(b.yzw,turn);
}
