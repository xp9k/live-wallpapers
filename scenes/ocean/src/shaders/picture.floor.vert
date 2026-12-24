attribute vec3 place;         // on the view a metre away, distance
uniform float fluxPixel;      // points of the caustics in a pixel a metre away
varying vec2 st;
varying vec3 world;
varying float lod;
void main(){
  st=place.xy/vec2(1.5,1.)+.5;
  world=vec3(place.xy,-1.)*place.z;
  lod=max(.8,log2(fluxPixel*place.z*pow(max(1.,place.z/1.62),.75)));
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  grade();
}
