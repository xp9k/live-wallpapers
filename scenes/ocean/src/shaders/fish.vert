attribute float part;
attribute vec3 swim;
varying vec3 skin,location;
varying vec2 coord;
varying float organ,hue;
vec3 animateFish(vec3 p){
  skin=p;organ=part;coord=uv;hue=swim.z;
  float back=.48-p.x;
  float phase=swim.x-back*4.85;
  p.z+=sin(phase)*(.012+back*back*back*.156)*swim.y;
  p.x+=.028*pow(max(back,0.),3.)*(sin(phase)*sin(phase));
  if(part==3.) p.z+=sign(p.z)*uv.x*.056*sin(swim.x*1.36);
  if(part==2.) p.z+=uv.y*.019*sin(phase+.66);
  location=(instanceMatrix*vec4(p,1.)).xyz;
  return p;
}
