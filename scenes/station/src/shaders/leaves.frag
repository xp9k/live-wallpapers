// Follows plates.frag, whose main() is called plate() here and paints the place "at": so a leaf has at
// every hour exactly the light that its plate has there.
in vec2 from,inside;
in float number,gleam;
in vec3 shade;
uniform sampler2D leafMap;
uniform float under;
// Pixel of the map: 1 where it belongs to this leaf, and which part of it, see leaves.py.
vec2 mine(vec2 q){
  vec3 n=texelFetch(leafMap,ivec2(clamp(q,vec2(0.),vec2(3839.,2159.))),0).rgb*255.;
  return vec2(step(abs(n.x+n.y*256.-number),.5),n.z/28.);
}
float body(vec2 q){vec2 n=mine(q);return n.x*step(8.5,n.y);}
// How much of this pixel belongs to the leaf: a smooth, sharp edge from the hard one of the map.
float leaf(vec2 p){
  float s=max(1.,3./pixels);
  vec2 q=p*3./s-.5,i=floor(q)+.5,f=q-floor(q);
  return mix(mix(body(i*s),body((i+vec2(1.,0.))*s),f.x),mix(body((i+vec2(0.,1.))*s),body((i+1.)*s),f.x),f.y);
}
void main(){
  float a=1.;
  at=inside;
  if(under>.5){
    // The shade covers the whole painted leaf. Its rim goes on with what is painted beside it, so that
    // no line shows around a leaf at rest. In a notch there is no beside: the painted rim stays.
    vec2 n=mine(from*3.);
    if(n.x<.5)discard;
    if(n.y>8.5){colour=vec4(shade,1.);return;}
    at=from+.9*vec2(cos(n.y*.7854),sin(n.y*.7854));
    if(mine(at*3.).x>.5)discard;
  }else{
    a=leaf(from);
    if(a<=.004)discard;
  }
  plate();
  colour=vec4(min(colour.rgb/max(colour.a,.01)*gleam,1.),1.)*a;
}
