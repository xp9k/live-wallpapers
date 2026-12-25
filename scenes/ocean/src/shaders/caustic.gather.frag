// The finished net: the sun is a disc and blurs it by its own size, colours part a little, the mean is 1.
varying vec2 st;
uniform sampler2D thrown;
uniform vec2 shift;
uniform float blur; // radius in shares of the tile
float at(vec2 q){
  float sum=.2*texture2D(thrown,q).r;
  for(int i=0;i<8;i++){
    float a=.3+float(i)*.7853982,r=(i&1)==1?.55:1.;
    sum+=.1*textureLod(thrown,q+blur*r*vec2(cos(a),sin(a)),0.).r;
  }
  return sum;
}
void main(){
  float mean=max(textureLod(thrown,vec2(.5),12.).r,.05);
  gl_FragColor=vec4(min(vec3(at(st+shift),at(st),at(st-shift))/mean,vec3(12.)),1.);
}
