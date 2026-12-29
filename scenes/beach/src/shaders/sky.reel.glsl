// Clouds between two pictures. They went on since the old one was taken, and they have not come
// to where the new one shows them: each is looked up where its clouds are at that moment.
uniform sampler2D skyOld,skyOldFar,skyNew,skyNewFar;
uniform vec4 skyAge;   // seconds since the old picture and until the new one, share of the new, twinkling of the stars
uniform vec3 skySpeed; // horizontal wind and rise inside the cloud, metres per second
uniform vec2 skyGains; // exposure of now against the old and the new picture
vec2 reelPlace(vec3 way);
vec4 cloudsOf(sampler2D light,sampler2D far,vec3 d,vec2 at,float age){
  // Refine the distance at the advected position. At a silhouette the unshifted
  // pixel may have seen a distant bank instead of the cloud crossing in front.
  float km=max(.5,textureLod(far,at,0.).r);
  vec3 shift=skySpeed*age*.001;
  // The condensation level remains almost horizontal as the tops rise.
  shift.y*=smoothstep(.76,1.18,d.y*km);
  vec2 uv=reelPlace(d*km-shift);
  vec2 moved=reelPlace(d*max(.5,textureLod(far,uv,0.).r)-shift);
  return textureLod(light,moved,0.);
}
vec4 reel(vec3 d,vec2 at){
  if(skyCover.y==0.)return vec4(0.,0.,0.,1.);
  vec4 a=cloudsOf(skyOld,skyOldFar,d,at,skyAge.x),b=cloudsOf(skyNew,skyNewFar,d,at,-skyAge.y);
  return mix(vec4(a.rgb*skyGains.x,a.a),vec4(b.rgb*skyGains.y,b.a),skyAge.z);
}
