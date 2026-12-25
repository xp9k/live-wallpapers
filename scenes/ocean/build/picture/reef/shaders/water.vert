uniform sampler2D zones;
varying vec2 st;
varying vec3 world;
void main(){
  st=uv;
  float u=uv.x,v=1.-uv.y;
  vec3 m=textureLod(zones,uv,3.).rgb;
  float bottom=min(23.,1.62/max(.05,v-.49));
  float side=smoothstep(.03,.46,abs(u-.42));
  float reef=mix(13.,4.45,side)-2.4*(v-.5);
  reef+=.22*sin(42.*u+v*13.)+.16*sin(47.*v-9.*u);
  float d=mix(min(bottom,reef),bottom,m.g);
  d=mix(d,26.,m.r);
  vec3 p=vec3((u-.5)*1.5,.5-v,-1.)*d;
  world=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
