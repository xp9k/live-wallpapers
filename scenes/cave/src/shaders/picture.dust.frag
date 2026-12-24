in vec3 tone;
in float blur;
out vec4 colour;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  colour=vec4(film(tone)*smoothstep(1.,blur*.5,r),1.);
}
