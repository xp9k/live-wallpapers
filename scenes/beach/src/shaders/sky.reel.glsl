// Clouds between two pictures. They went on since the old one was taken, and they have not come
// to where the new one shows them: each is looked up where its clouds are at that moment.
uniform sampler2D skyOld,skyOldFar,skyNew,skyNewFar;
uniform vec4 skyAge;   // seconds since the old picture and until the new one, share of the new, twinkling of the stars
uniform vec2 skySpeed; // of the clouds, metres in a second
uniform vec2 skyGains; // exposure of now against the old and the new picture
vec2 reelPlace(vec3 way);
vec4 cloudsOf(sampler2D light,sampler2D far,vec3 d,vec2 at,float age){
  return texture(light,reelPlace(d*texture(far,at).r*1e3-vec3(skySpeed.x,0.,skySpeed.y)*age));
}
vec4 reel(vec3 d,vec2 at){
  vec4 a=cloudsOf(skyOld,skyOldFar,d,at,skyAge.x),b=cloudsOf(skyNew,skyNewFar,d,at,-skyAge.y);
  return mix(vec4(a.rgb*skyGains.x,a.a),vec4(b.rgb*skyGains.y,b.a),skyAge.z);
}
