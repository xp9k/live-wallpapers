// The light of one bulb on the needles and the snow round it.
layout(location=0) in vec4 where;   // metres, radius
layout(location=1) in vec4 holdA;   // branch, place along it, twig, place along that
layout(location=2) in vec4 holdB;   // the second twig
layout(location=3) in vec4 kind;    // circuit, place along the string, a random number, 1 for a glass bulb
layout(location=4) in float share;  // how much of the second twig
uniform float festive;
out vec2 spot;                      // point of the picture
out vec2 off;                       // metres from the bulb, y down
flat out vec4 light;                // straight light, metres to the eye
flat out float reach;               // metres
void main(){
  bool big=kind.w>.5;
  vec3 q=hung(where.xyz,holdA,holdB,share),p=seen(q);
  // What is there has the colour of the string already: this light is paler, or it would count twice.
  vec3 c=bulb(kind.x,kind.y,kind.z);
  light=vec4(mix(c,vec3(dot(c,vec3(.45,.45,.10))),.45)*(big?.036:.0085)*(festive-.25)/.75,-q.z);
  reach=big?.52:.26;
  off=(corner()*2.-1.)*reach;
  spot=p.xy+off*p.z;
  gl_Position=festive>.26?place(spot):vec4(2.,2.,0.,1.);
}
