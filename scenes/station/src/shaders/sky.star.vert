layout(location=0) in vec4 star;   // pixel, radius, how early it comes out in the dusk
layout(location=1) in vec2 kind;   // colour, a random number
out vec2 own;
flat out vec4 look;
uniform vec4 moony;
uniform float starlight;
void main(){
  own=(corner()*2.-1.);
  float r=star.z,t=breeze.y;
  // They twinkle a little, the low ones more.
  float shine=1.+(.16+.24*star.y/345.)*sin(t*(1.3+floor(kind.y*9.)*.37)+kind.y*60.)*sin(t*.71+kind.y*23.);
  float out_=smoothstep(star.w,star.w+.22,starlight)*(1.-smoothstep(230.,338.,star.y));
  float moonless=smoothstep(moony.w+1.,moony.w+46.,length(star.xy-moony.xy));
  shine*=out_*mix(1.,moonless,moony.z);
  // Never smaller than the screen can show: a smaller one is only fainter.
  float least=.62/pixels,size_=max(r,least);
  look=vec4(kind.x,shine*min(1.,r*r/(least*least)),size_,r>.95?1.:0.);
  float reach=size_*(r>.95?5.5:1.)+1.2/pixels;
  own*=reach;
  gl_Position=shine<.02?vec4(2.,2.,0.,1.):place(star.xy+own);
}
