// A lantern smaller than a pea. Out of focus the same light spreads over a wider spot.
attribute vec4 spot;   // place in the room, glow 0..1
attribute vec2 kind;   // radius of the lantern, warmth
varying vec2 disc;
varying vec3 light;
void main(){
  vec4 at=viewMatrix*vec4(spot.xyz,1.);
  float radius=kind.x+.5*blur(-at.z)-.0004*at.z;
  disc=position.xy*2.;
  light=mix(vec3(.72,1.,.1),vec3(1.,.8,.13),kind.y)*spot.w*22.*kind.x*kind.x/(radius*radius);
  at.xy+=disc*radius*14.*step(.002,spot.w);
  gl_Position=projectionMatrix*at;
}
