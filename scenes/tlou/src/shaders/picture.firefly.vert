// Fireflies over the grass behind the window.
layout(location=0) in vec4 seed;
uniform float time,day,pixel;
out float alpha;
out vec2 st;
out float size;
void main(){
  vec4 s=fract(seed*vec4(7.31,3.17,5.43,9.71)+seed.wxyz);
  float t=time;
  vec2 at=vec2(mix(.555,.735,s.x),mix(.05,.7,s.y))
    +vec2(sin(t*(.05+floor(s.z*5.)*.01)+s.w*40.)*.028+sin(t*(.13+floor(s.x*6.)*.01)+s.y*17.)*.01,
      cos(t*(.04+floor(s.w*5.)*.01)+s.z*31.)*.022+sin(t*(.10+floor(s.y*7.)*.01)+s.x*23.)*.009);
  st=at;
  gl_Position=onScreen(at*vec2(3840.,2160.));
  gl_PointSize=(12.+s.z*26.)*pixel;
  size=(12.+s.z*26.)/1080.;
  // Up quickly, a short light, a slow fade and a dark pause, each in its own rhythm.
  float phase=fract(t*(.07+s.w*.07)+s.x*7.);
  alpha=smoothstep(0.,.12,phase)*(1.-smoothstep(.22,.55,phase))*(1.-day)*(.55+.45*s.z);
}
