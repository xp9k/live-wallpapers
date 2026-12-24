// The caustics of this moment out of the film. The waves carry the whole pattern along.
uniform sampler2DArray film;
uniform float moment,layers;
uniform vec2 drift;
varying vec2 st;
void main(){
  float k=floor(moment);
  gl_FragColor=mix(texture(film,vec3(st+drift,k)),texture(film,vec3(st+drift,mod(k+1.,layers))),moment-k);
}
