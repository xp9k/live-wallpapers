varying vec2 incoming, outgoing;
uniform vec2 sourceAngle;
void main(){
  vec2 p=position.xy;
  vec3 o; vec2 s; sea(p,o,s);
  vec3 light=normalize(vec3(-sourceAngle.x*.82,.12,-1.));
  vec3 ray=refract(light,normalize(vec3(-s,1.)),1./1.333);
  vec3 flatRay=refract(light,vec3(0.,0.,1.),1./1.333);
  incoming=p+o.xy;
  outgoing=incoming+(ray.xy/-ray.z-flatRay.xy/-flatRay.z)*(1.68+o.z);
  gl_Position=vec4(outgoing*.5,0.,1.);
}
