// Loose snow that the wind blows off an edge: a flag of white dust behind it.
layout(location=0) in vec4 edge;   // its two ends, points of the picture
layout(location=1) in vec4 own;    // distance, length of the flag and height at the edge in metres, random number
layout(location=2) in vec2 rest;   // strength, how loose the snow is
uniform vec4 blow;                 // speed of the air, -, -, strength
out vec2 at;                       // metres along the wind and up from the first end
flat out vec4 form;                // the second end in metres, length of the flag, height
flat out vec2 seed;
out vec4 body;                     // light on it, density
void main(){
  float scale=820./own.x;
  vec2 b=(edge.zw-edge.xy)/scale*vec2(1.,-1.);
  vec2 low=vec2(-.4,min(0.,b.y)-own.z*2.2),high=vec2(b.x+own.y,max(0.,b.y)+own.z*2.6);
  at=mix(low,high,corner());
  vec2 p=edge.xy+at*scale*vec2(1.,-1.);
  form=vec4(b,own.y,own.z);seed=vec2(own.w,scale);
  float lift=smoothstep(rest.y,rest.y+6.5,blow.x*gust((edge.xy+edge.zw)*.5));
  body=vec4(air(snowlight(spot(p,own.x)),own.x),rest.x*blow.w*lift);
  gl_Position=body.a<.004?vec4(2.,2.,0.,1.):place(p);
}
