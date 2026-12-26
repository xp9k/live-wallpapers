layout(location=0) in vec4 shaft;   // place in the bundle, width, length, strength
uniform vec4 beam;                  // strength of the morning and of the evening, turn of the morning, 1 evening
uniform vec2 sunAt;
out vec3 at;                        // across in pixels, along 0..1, half width
flat out float cover;
void main(){
  vec2 k=corner(),a,b;
  float wa,wb;
  if(beam.w<.5){
    // From the upper left through the crown, a little wider on the way down.
    a=vec2(930.+shaft.x*105.-beam.z*40.,28.);
    b=vec2(1080.+shaft.x*165.+beam.z*42.,556.);
    b=mix(a,b,shaft.z);
    wa=shaft.y*105.;
    wb=shaft.y*175.;
    cover=beam.x*shaft.w*.17;
  }else{
    // A fan from the sun through the edge of the left crown, down to the foot of the forest.
    float turn=mix(.42,2.72,shaft.x)+.02*sin(breeze.y*.11+shaft.x*9.);
    vec2 way=vec2(cos(turn),sin(turn));
    float far=min(330.,(478.-sunAt.y)/max(way.y,.2))*shaft.z;
    a=sunAt+way*26.;
    b=sunAt+way*far;
    wa=shaft.y*26.;
    wb=shaft.y*far;
    cover=beam.y*shaft.w*.34;
  }
  // Leaves move before them: every shaft brightens and pales slowly.
  cover*=.72+.28*sin(breeze.y*floor(21.+shaft.y*90.)*.01+shaft.x*17.)*min(1.,.4+breeze.x);
  vec2 along=normalize(b-a),side=vec2(along.y,-along.x);
  // One pixel more on both sides for the smooth edge.
  float w=mix(wa,wb,k.y),edge=w*.5+1.5/pixels;
  at=vec3((k.x*2.-1.)*edge,k.y,w*.5);
  gl_Position=place(mix(a,b,k.y)+side*(k.x*2.-1.)*edge);
}
