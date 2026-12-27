// Pieces of the ropes between two points of the picture.
layout(location=0) in vec4 ends;
layout(location=1) in vec2 kind;   // width in points, metres to the eye
out float across;                  // points of the screen from its middle
flat out vec2 about;
void main(){
  vec2 d=normalize(ends.zw-ends.xy),n=vec2(-d.y,d.x);
  float half_=kind.x*.5+1./pixels;
  across=(corner().y*2.-1.)*half_*pixels;
  about=kind;
  gl_Position=place(mix(ends.xy,ends.zw,corner().x)+n*(corner().y*2.-1.)*half_);
}
