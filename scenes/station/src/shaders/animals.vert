layout(location=0) in vec4 box;    // left, top, width, height in pixels of the painting
layout(location=1) in vec4 sheet;  // the same drawing in the texture
layout(location=2) in vec4 how;    // distance 0..1, share of the lamp at the place, way to the twin in the texture, height over the ground
layout(location=3) in vec4 foot;   // foot in the box, way of the shadow for one pixel of height
layout(location=4) in vec4 grass;  // height of the grass before it, width of a blade, light of the lantern, breadth of a tuft of grass or -(how deep in the thicket, 0..1)
out vec2 uv,at;
flat out vec4 kind,field;
flat out vec2 more;
void main(){
  vec2 q=corner();
  uv=sheet.xy+q*sheet.zw;
  at=box.xy+q*box.zw;
  kind=how;
  field=vec4(grass.xy,box.y+foot.y+how.w,box.x+foot.x);
  more=grass.zw;
  gl_Position=place(at);
}
