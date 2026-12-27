// Snow that the wind drives over the ground, between two distances.
layout(location=0) in vec2 cell;   // share of the strip
uniform vec4 net;                  // width and height of a cell; top and bottom of the strip in points
uniform vec4 blow;                 // speed of the air, -, -, strength
out vec2 at;
out vec4 body;                     // light on it, how much the gust lifts
void main(){
  vec2 q=cell+corner()*net.xy;
  at=vec2(q.x*size.x,mix(net.z,net.w,q.y));
  float far=min(820.*2.3/max(at.y-492.,1.),60.);
  body=vec4(air(snowlight(spot(at,far)),far),smoothstep(2.2,9.5,blow.x*gust(at)));
  gl_Position=place(at);
}
