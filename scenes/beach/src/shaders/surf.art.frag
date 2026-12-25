// Three grey tiles, one below another, become the channels of one.
varying vec2 st;
uniform sampler2D sheet;
void main(){
  vec2 at=vec2(st.x,st.y/3.);
  gl_FragColor=vec4(texture2D(sheet,at).r,texture2D(sheet,at+vec2(0.,1./3.)).r,texture2D(sheet,at+vec2(0.,2./3.)).r,1.);
}
