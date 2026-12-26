layout(location=0) in vec4 pivot;   // place in pixels, axis to the right for a centimetre
layout(location=1) in vec4 upward;  // axis up, share of the lamp, distance
layout(location=2) in vec4 sheet;   // corner of the drawing on the sheet, left bottom right top
layout(location=3) in vec4 box;     // the same corners around the pivot in centimetres
layout(location=4) in vec2 more;    // cover, kind
out vec2 uv;
flat out vec4 how;
void main(){
  vec2 k=corner(),q=mix(box.xy,box.zw,k);
  uv=mix(sheet.xy,sheet.zw,k);
  how=vec4(upward.zw,more);
  gl_Position=place(pivot.xy+pivot.zw*q.x+upward.xy*q.y);
}
