// Height, slopes and the share of the sky that a point sees over the crests around it.
varying vec2 st;
uniform sampler2D high;
uniform vec2 cell; // of the picture, in shares of it
const float metres=.006;
float at(vec2 way){return texture2D(high,st+way*cell).r;}
void main(){
  float own=at(vec2(0.));
  vec2 slope=vec2(at(vec2(1.,0.))*2.+at(vec2(1.,1.))+at(vec2(1.,-1.))-at(vec2(-1.,0.))*2.-at(vec2(-1.,1.))-at(vec2(-1.,-1.)),
    at(vec2(0.,1.))*2.+at(vec2(1.,1.))+at(vec2(-1.,1.))-at(vec2(0.,-1.))*2.-at(vec2(1.,-1.))-at(vec2(-1.,-1.)))/(8.*metres);
  float open=0.;
  for(int i=0;i<12;i++){
    float a=(float(i)+.5)*.5235988,rise=dot(slope,vec2(cos(a),sin(a)));
    for(float t=2.;t<48.;t*=1.5)rise=max(rise,(at(vec2(cos(a),sin(a))*t)-own)/(t*metres));
    open+=1.-rise/sqrt(1.+rise*rise);
  }
  gl_FragColor=vec4(own,slope,min(1.,open/12.));
}
