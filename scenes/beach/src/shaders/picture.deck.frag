// The deck of bad weather, in half the size: it is soft. Rows go down from the top of the picture.
uniform vec4 deckPlace; // size of this picture, share of the screen above the horizon
void main(){
  vec2 at=gl_FragCoord.xy/deckPlace.xy;
  colour=deck(look((crop.xy+vec2(at.x,at.y*deckPlace.z)*crop.zw)*vec2(2720.,1530.)),deckLight,2.*grainOf()/1836.,gl_FragCoord.xy);
}
