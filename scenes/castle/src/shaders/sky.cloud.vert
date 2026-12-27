layout(location=0) in vec4 box;     // on the sheet: left, top, width, height in shares
layout(location=1) in vec4 where;   // on the painting: left, top, width, height
layout(location=2) in vec4 what;    // share of far air, how much of it is there, a random number, 1 for a mirrored one
out vec2 at,here;
flat out vec4 cell,kind;
void main(){
  here=corner();cell=box;kind=what;
  at=where.xy+here*where.zw;
  if(what.w>.5)here.x=1.-here.x;
  gl_Position=place(at);
}
