// Every part of the building is a box, drawn a little larger to leave room for its soft edge.
attribute vec3 middle,size,face;
attribute vec4 paint;
varying vec3 at,eye,lampward,center,extent,right,up;
varying vec4 coat,air;
void main(){
  mat3 turn=mat3(modelMatrix);
  eye=(cameraPosition-modelMatrix[3].xyz)*turn;
  lampward=toLamp*turn;
  right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*turn;
  up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*turn;
  center=middle;extent=size;coat=paint;
  // Windows of the walls that look away are hidden by the building.
  float seen=dot(face,face)<.5||dot(eye-middle,face)>0.?1.:0.;
  at=middle+position*2.*(size+blur(distance(eye,middle)))*seen;
  vec4 place=modelMatrix*vec4(at,1.);
  air=haze(place.xyz-cameraPosition);
  gl_Position=remote(projectionMatrix*viewMatrix*place,projectionMatrix);
}
