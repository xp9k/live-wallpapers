varying vec3 at;
varying vec4 air;
void main(){
  at=position;
  air=haze(at-cameraPosition);
  gl_Position=remote(projectionMatrix*viewMatrix*vec4(at,1.),projectionMatrix);
}
