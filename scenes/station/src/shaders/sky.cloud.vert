layout(location=0) in vec4 spot;   // left, top, width, height on the painting
layout(location=1) in vec4 part;   // the same in the sheet, in shares of it
layout(location=2) in vec4 kind;   // how far it is, how much of it is grown, a random number, pixels of the painting for one of its own
out vec2 at,here;
flat out vec4 box,what;
flat out vec2 beam;                // where the light comes from, one way for the whole cloud
uniform vec4 lampAt;
void main(){
  here=corner();
  at=spot.xy+here*spot.zw;
  box=part;
  what=kind;
  // With the lamp behind its middle a cloud has no lit side: the way gets shorter there.
  beam=lampAt.xy-spot.xy-spot.zw*.5;
  beam/=max(length(beam),130.);
  gl_Position=place(at);
}
