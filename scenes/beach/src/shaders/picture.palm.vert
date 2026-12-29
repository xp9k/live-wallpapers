// The palm in layers: its still heart and ten fronds that turn about the crown.
in vec3 place; // photo pixels, number of the layer
uniform vec4 crop;
uniform vec4 turns[11]; // angle, change of length, flutter, phase
uniform vec2 sway;      // way of the crown, photo pixels
uniform vec3 palmPlace;
out vec2 at;
flat out int layer;
out vec4 move;
void main(){
  at=place.xy;
  layer=int(place.z+.5);
  move=turns[layer];
  vec2 arm=place.xy-vec2(2318.,505.);
  float far=length(arm),soft=smoothstep(30.,520.,far);
  float a=move.x*soft,c=cos(a),s=sin(a);
  arm=mat2(c,s,-s,c)*arm*(1.+move.y*soft);
  // The trunk bends like a mast that is held at its foot.
  float up=clamp((palmPlace.y-place.y)/(palmPlace.y-505.),0.,1.);
  vec2 p=layer<10||place.y<505.?vec2(2318.,505.)+arm+sway:place.xy+sway*up*up*(1.5-.5*up);
#ifdef SHADE
  gl_Position=vec4((p-vec2(1760.,0.))/vec2(960.,1216.)*2.-1.,0.,1.);
#else
  vec2 q=(vec2(p.x+palmPlace.z,p.y)/vec2(2720.,1530.)-crop.xy)/crop.zw;
  gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);
#endif
}
