// Rays through the open water down to the sand. How much of them is in front of a coral
// or a fish is known at its corners.
uniform vec3 view;
varying vec2 st;
void main(){
  vec2 ray=vec2((st.x-.5)*view.x,(st.y-.5+.5*view.z)*view.y);
  gl_FragColor=vec4(scatter(ray,min(23.,1.62/max(.07,-ray.y))),0.,0.,1.);
}
