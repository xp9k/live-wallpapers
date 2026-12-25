// Adds the wider glare to the narrower one.
varying vec2 st;
uniform sampler2D from,own;
uniform vec2 pixel;
void main(){
  vec3 c=texture2D(from,st).rgb*4.;
  for(int i=0;i<4;i++){
    float a=float(i)*1.5707963;
    c+=texture2D(from,st+vec2(cos(a),sin(a))*pixel).rgb*2.+texture2D(from,st+vec2(cos(a)-sin(a),sin(a)+cos(a))*pixel).rgb;
  }
  gl_FragColor=vec4(mix(texture2D(own,st).rgb,c/16.,.62),1.);
}
