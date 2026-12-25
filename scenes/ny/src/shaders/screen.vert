// One triangle over the whole screen.
layout(location=0) in vec2 place;
out vec2 vUV;
void main() {
  vUV = vec2(place.x * .5 + .5, .5 - place.y * .5);
  gl_Position = vec4(place, 0., 1.);
}
