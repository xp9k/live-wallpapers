layout(location=0) in vec4 own;
uniform vec4 beam;
out vec2 at;
flat out vec2 cover;   // strength, radius in pixels
void main(){
  float t=breeze.y,late=step(beam.x,beam.y);
  vec4 rate=floor(vec4(5.,7.,11.,40.)+own*vec4(8.,9.,12.,70.))*.01;
  vec2 p=mix(vec2(850.,215.),vec2(190.,330.),late)+own.xy*mix(vec2(310.,320.),vec2(470.,290.),late);
  p+=vec2(26.*sin(t*rate.x+own.z*6.283)+9.*sin(t*rate.z+own.w*6.283),17.*sin(t*rate.y+own.w*6.283)+6.*sin(t*rate.z*2.+own.x*6.283));
  p+=wind(p)*vec2(5.,2.);
  // They flash when they turn to the sun.
  float flash=pow(max(0.,sin(t*rate.w+own.x*6.283)),5.);
  cover=vec2(max(beam.x,beam.y)*flash,.55+.6*own.z);
  vec2 k=corner()*2.-1.;
  at=k*(cover.y+1.);
  gl_Position=cover.x<.02?vec4(2.,2.,0.,1.):place(p+at);
}
