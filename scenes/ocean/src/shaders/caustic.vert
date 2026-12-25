// A beam of the net of sea-caustics.js: where it meets the surface and where it meets the sand.
uniform sampler2D waveMap;
uniform vec3 down; // way of the light in the air
uniform float deep;
varying vec2 incoming;
void main(){
  vec2 q=mix(vec2(-RIM),vec2(1.+RIM),position.xy);
  vec2 g=textureLod(waveMap,q,0.).xy;
  vec3 ray=refract(down,normalize(vec3(-g.x,1.,-g.y)),1./1.333),calm=refract(down,vec3(0.,1.,0.),1./1.333);
  vec2 off=(ray.xz/-ray.y-calm.xz/-calm.y)*deep/TILE;
  // The rim of the net has to fill the tile from outside.
  off*=min(1.,.97*RIM/max(length(off),1e-5));
  incoming=q;
  gl_Position=vec4((q+off)*2.-1.,0.,1.);
}
