attribute vec3 tint;
varying vec3 place,facing,paint;
void main(){
  place=shellsPlace();
  facing=normal;
  paint=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
}
