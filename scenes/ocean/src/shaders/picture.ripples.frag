// The small waves of surface.frag. They repeat after two pi metres. Each half of them
// travels as one, so the pattern never comes back.
varying vec2 st;
vec2 wave(vec2 k,float size,float phase){return size*normalize(k)*cos(6.2831853*dot(k,st)+phase);}
void main(){
  vec2 one=wave(vec2(12.,-21.),.058,0.)+wave(vec2(-7.,37.),.041,1.)+wave(vec2(46.,-22.),.035,2.)+wave(vec2(-38.,55.),.025,3.);
  vec2 two=wave(vec2(26.,13.),.052,4.)+wave(vec2(24.,82.),.021,5.)+wave(vec2(98.,28.),.019,6.)+wave(vec2(-56.,124.),.017,7.)+wave(vec2(152.,-83.),.011,8.);
  gl_FragColor=vec4(one,two)*2.5+.5;
}
