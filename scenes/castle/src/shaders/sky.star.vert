layout(location=0) in vec4 star;   // point, light, how early it comes out in the dusk
layout(location=1) in vec2 kind;   // warmth of its colour, a random number
out vec2 own;
flat out vec3 look;
uniform vec4 moony;
uniform float starlight;
void main(){
  own=corner()*2.-1.;
  float t=breeze.y,e=max(0.,(492.-star.y)/820.);
  // Air makes the low ones faint and restless.
  float calm=.06+.20*exp(-e*5.),shine=1.+calm*sin(t*(2.+floor(kind.y*11.)*.43)+kind.y*60.)*(.6+.4*sin(t*(.7+floor(kind.y*7.)*.21)+kind.y*23.));
  float light=star.z*shine*smoothstep(star.w,star.w+.25,starlight)*(1.-exp(-e*9.));
  light*=mix(1.,smoothstep(moony.w*1.05,moony.w*9.,length(star.xy-moony.xy)),moony.z);
  // A point of light covers about one pixel, a bright one a little more, as in a lens.
  float r=max(.42,.62/pixels)*(1.+.42*min(1.6,light));
  look=vec3(kind.x,light,r);
  own*=r+1./pixels;
  gl_Position=light<.01?vec4(2.,2.,0.,1.):place(star.xy+own);
}
