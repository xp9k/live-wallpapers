// White air. A net of cells over the picture: gusts and lamplight are smooth enough for its corners.
layout(location=0) in vec2 cell;   // share of the picture
uniform vec4 net;                  // width and height of a cell, share of the picture; distance; how far down it reaches, share of the picture
uniform vec4 blow;                 // speed of the air, of the fall, -, strength
out vec2 at;
out vec4 body;                     // light on it, density of the squall
void main(){
  vec2 q=cell+corner()*net.xy;
  at=q*size*vec2(1.,net.w);
  body=vec4(air(snowlight(spot(at,net.z)),net.z),smoothstep(.45,1.55,airPush(spot(at,net.z))));
  gl_Position=place(at);
}
