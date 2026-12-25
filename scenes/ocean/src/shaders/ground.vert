attribute vec4 looks;
varying vec3 at,facing;
varying vec2 bare; // light in the crevices, share of rock
varying vec4 kind; // what grows where: slow noise in space, 0..1
uniform sampler3D noiseMap;
void main(){
  at=position;facing=normal;bare=looks.xy;
  kind=mix(textureLod(noiseMap,at*.034+.5,0.),textureLod(noiseMap,at*.093+.2,0.).yzwx,.42);
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
