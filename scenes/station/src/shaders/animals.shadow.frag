in vec2 uv;
flat in float now;
out vec4 colour;
uniform sampler2D beasts;
in vec2 at;
flat in float deep;
// How much the plants of the painting hide of an animal that is "deep" in the thicket, 0..1. The map
// (build/picture/thicket.py) holds the hedge at the tree, the tall grass at the shelter and the meadow at the
// lower left; it moves with their paint.
uniform sampler2D thicket,soften;
float plants(vec2 p,float deep){
  if(deep<=0.)return 0.;
  vec3 give=textureLod(soften,p/size,0.).rgb;
  p-=sway(p,give.g,give.b);
  bool tree=p.x>1000.,meadow=p.y>560.;
  vec4 part=tree?vec4(1060.,430.,220.,150.):meadow?vec4(20.,580.,280.,140.):vec4(585.,395.,71.,55.);
  vec2 q=p-part.xy;
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,part.zw)))return 0.;
  q=clamp(q,vec2(.3),part.zw-.3)+vec2(0.,tree?0.:meadow?150.:290.);
  float order=textureLod(thicket,q/vec2(280.,345.),0.).r;
  return smoothstep(order-.014,order+.014,deep);
}
// As the floor in plates.frag: how much of the lamp falls on level ground, and what is left of it in the shade.
float facing(float d){d=max(d,0.);return 1.35*d/(d+.35);}
// The drawing laid on the ground, away from the sun or the moon. The picture below is multiplied by this.
void main(){
  float a=texture(beasts,uv).a;
  a=clamp((a-.5)/max(fwidth(a),.02)+.5,0.,1.)*(1.-plants(at,deep))*(1.-smoothstep(.25,.5,deep));
  vec3 shade=pow((domeTone+lampTone*.08)/(domeTone+lampTone*mix(.08,1.,facing(toLamp.y)*now)),vec3(1./2.3));
  colour=vec4(mix(vec3(1.),shade,a),1.);
}
