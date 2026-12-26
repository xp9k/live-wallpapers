in vec2 uv;
flat in vec4 how;   // share of the lamp, distance, cover, kind
out vec4 colour;
uniform sampler2D flyersSheet;
void main(){
  // A little finer than the usual choice of the smaller copies: lines stay crisp.
  vec4 c=texture(flyersSheet,uv,-.6);
  if(how.w>.5){
    // The shadow on the ground is the outline of the drawing in one flat tone.
    colour=vec4(toScreen(relight(vec3(.075,.07,.075),1.,.12,how.y)),1.)*smoothstep(.3,.7,c.a)*how.z;
    return;
  }
  // Red: the light that falls on it. Without blue it shines by itself: the eyes of the owl.
  vec3 light=texture(flyersSheet,uv+vec2(0.,.5),-.6).rgb/max(c.a,.004);
  vec3 tone=toLinear(clamp(c.rgb/max(c.a,.004),0.,1.));
  vec3 seen=relight(tone,1.,clamp(light.r,0.,1.)*how.x,how.y);
  colour=vec4(toScreen(mix(seen,max(seen,tone*.7),clamp(light.r-light.b,0.,1.))),1.)*c.a*how.z;
}
