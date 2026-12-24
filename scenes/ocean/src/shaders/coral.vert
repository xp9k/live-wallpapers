uniform float t;
attribute vec3 motion;
varying vec3 site;
varying float tip;
vec3 flex(vec3 p){
  vec3 root=instanceMatrix[3].xyz;
  float h=uv.y;
  tip=h;
  float drift=flow(root*2.+vec3(.17*t,.12*t,h));
  float a=t*motion.x+motion.y;
  p.x+=h*h*(drift*.29+.093*sin(a+h*2.));
  p.z+=h*h*.106*cos(.78*a+h);
  p.y+=.028*sin(a)*h;
  p.x+=h*motion.z+.096*sin(h*5.+motion.y)*h;
  site=(instanceMatrix*vec4(p,1.)).xyz;
  return p;
}
