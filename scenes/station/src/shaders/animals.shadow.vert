layout(location=0) in vec4 box;
layout(location=1) in vec4 sheet;
layout(location=2) in vec4 how;
layout(location=3) in vec4 foot;
layout(location=4) in vec4 grass;
out vec2 uv,at;
flat out float deep;
flat out float now;
void main(){
  vec2 q=corner(),p=q*box.zw-foot.xy;
  uv=sheet.xy+q*sheet.zw;
  now=how.y;
  deep=-grass.w;
  at=box.xy+foot.xy+vec2(p.x,how.w)+foot.zw*(how.w-p.y);
  gl_Position=place(at);
}
