// Light that spreads in the lens: a narrow and a wide halo from the small copies of the picture.
varying vec2 st;
uniform sampler2D small;
vec3 even(float lod){
  vec2 size=vec2(textureSize(small,int(lod))),at=st*size-.5,f=fract(at),cell=floor(at)+.5;
  // Four samples of a cubic spline hide the grid of a coarse copy.
  vec2 f2=f*f,f3=f2*f;
  vec2 w1=(4.+3.*f3-6.*f2)/6.,w0=(1.-f)*(1.-f)*(1.-f)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3;
  vec4 p=vec4(cell-1.+w1/a,cell+1.+w3/b)/size.xyxy;
  return a.y*(a.x*textureLod(small,p.xy,lod).rgb+b.x*textureLod(small,p.zy,lod).rgb)
        +b.y*(a.x*textureLod(small,p.xw,lod).rgb+b.x*textureLod(small,p.zw,lod).rgb);
}
void main(){
  gl_FragColor=vec4(.45*even(2.)+.3*even(4.)+.25*even(6.),1.);
}
