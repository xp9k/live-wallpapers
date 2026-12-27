// Fairy lights and glass bulbs on the four strings of the fir.
layout(location=0) in vec4 where;   // metres, radius
layout(location=1) in vec4 holdA;   // branch, place along it, twig, place along that
layout(location=2) in vec4 holdB;   // the second twig
layout(location=3) in vec4 kind;    // circuit, place along the string, a random number, 1 for a glass bulb
layout(location=4) in float share;  // how much of the second twig
uniform float festive;
out vec2 off;                       // points of the screen from the middle, y down
flat out vec4 light;                // straight light, how much of it is seen
flat out vec2 body;                 // radius in points of the screen, 1 for a glass bulb
flat out vec3 stuff;                // colour of its glass
void main(){
  vec3 q=hung(where.xyz,holdA,holdB,share),p=seen(q);
  bool big=kind.w>.5;
  float r=where.w*(big?1.3:1.)*p.z*pixels;
  float free=glimmer(p.xy,-q.z-.03,max(r,1.3)/pixels);
  // By day they burn on, but the eye is used to the sun: small points.
  light=vec4(bulb(kind.x,kind.y,kind.z)*mix(.42,1.,(festive-.25)/.75)*(big?.95:1.25)*clear(-q.z),free);
  body=vec2(big?max(r,.8):max(r,.56),kind.w);
  stuff=mix(glasses[0]*.8,glasses[int(mod(floor(kind.z*4.99),5.))],.75);
  float reach=big?body.x*4.2+2.:body.x*5.+1.5+storm*body.x*3.;
  off=(corner()*2.-1.)*reach;
  gl_Position=free>.03?place(p.xy+off/pixels):vec4(2.,2.,0.,1.);
}
