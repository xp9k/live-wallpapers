// Bulbs of the fir and the shine round the lanterns.
layout(location=0) in vec4 spot;   // point of the picture, size in points, how much of it is seen
layout(location=1) in vec4 kind;   // colour, a number of its own
uniform vec4 shape;                // reach in sizes, metres to the eye (0: they are in shape.z of each), 0, 0
layout(location=2) in float metres_;
out vec2 off;                      // points of the screen from the middle
out vec2 edge;                     // -1..1 over the whole mark
flat out vec4 light;               // colour and strength
flat out float wide;               // size in points of the screen
void main(){
  vec2 p=spot.xy;
#ifdef FIR
  p+=bend(p);
  // Now and then one of them draws less, slowly and by a third at the most.
  float t=breeze.y,own=kind.w*6.283;
  float burn=.86+.10*sin(t*(.6+.1*floor(kind.w*5.))+own)+.10*sin(t*(1.3+.2*floor(kind.w*7.))+own*3.);
#else
  float burn=1.+.012*sin(breeze.y*1.7+p.x*.031)+.010*sin(breeze.y*2.9+p.x*.047+p.y*.023);
#endif
  wide=max(spot.z*pixels,.62);
  float reach=shape.x*spot.z*(1.+1.4*storm)+2.5/pixels;
  edge=corner()*2.-1.;
  off=edge*reach*pixels;
  light=vec4(kind.rgb,burn*spot.w*warm*clear(metres_));
  gl_Position=light.a>.002?place(p+edge*reach):vec4(2.,2.,0.,1.);
}
