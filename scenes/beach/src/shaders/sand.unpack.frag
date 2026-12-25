// Height of the relief from its packed picture: the broad shape above, the rest as a signed root below.
varying vec2 st;
uniform sampler2D packed;
void main(){
  float broad=texture2D(packed,vec2(st.x,st.y*.5)).g,rest=texture2D(packed,vec2(st.x,st.y*.5+.5)).g*2.-1.;
  gl_FragColor=vec4((broad-.5)*.2+sign(rest)*rest*rest*.04);
}
