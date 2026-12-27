import * as T from '../../../../build/libs/three/three.module.min.js'

// What the sky gives to everything else. skyMap is a panorama of the whole sky with its clouds,
// without the discs of sun and moon: across all azimuths, finest in the middle that looks out to
// sea, and up from the horizon to the zenith, where v is the square root of the share of the
// height. There a texel is a fifth of a degree wide, each lod doubles it.
const plain=(...rgba)=>{const t=new T.DataTexture(new Uint8Array(rgba),1,1);t.needsUpdate=true;return t}
export const skyField={
  uniforms:{skyMap:{value:plain(90,130,190,255)},cloudShade:{value:plain(255,255,255,255)},skyShadeMove:{value:new T.Vector2()},
    skySH:{value:Array.from({length:9},()=>new T.Vector3())}},
  glsl:`
uniform sampler2D skyMap,cloudShade;
uniform vec2 skyShadeMove;
uniform vec3 skySH[9];
vec2 skyPlace(vec3 d){
  float a=atan(d.x,-d.z)/3.14159265;
  return vec2(.5+.9*a/(1.+.8*abs(a)),sqrt(max(0.,asin(clamp(d.y,-1.,1.)))/1.5707963));
}
vec3 skyToward(vec2 place){
  float x=(place.x-.5)/.9,a=3.14159265*x/(1.-.8*abs(x)),e=1.5707963*place.y*place.y;
  return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));
}
// Radiance of the sky in a direction, blurred by lod. Directions below the horizon see its edge.
vec3 skyAt(vec3 d,float lod){
  vec3 c=textureLod(skyMap,skyPlace(d),lod).rgb;
  // The panorama is drawn too seldom for lightning.
  if(weatherFlash.w>0.)c+=rainGlow(d)+flashTint*weatherFlash.w*.35*exp(-70./(1.+lod*lod)*(1.-dot(d,weatherFlash.xyz)))/(1.+.7*lod*lod);
  return c;
}
// Light of the whole sky and of the ground on a white sheet with this normal.
vec3 skyLight(vec3 n){
  return max(vec3(0.),skySH[0]+skySH[1]*n.y+skySH[2]*n.z+skySH[3]*n.x+skySH[4]*(n.x*n.y)+skySH[5]*(n.y*n.z)
    +skySH[6]*(3.*n.z*n.z-1.)+skySH[7]*(n.x*n.z)+skySH[8]*(n.x*n.x-n.y*n.y))+flashLight(n);
}
// The shade map is drawn around the eye and reaches to the horizon: fine near, coarse far.
vec2 skyShadePlace(vec2 q){return .5+.5*q/(length(q)+600.);}
// Share of the lamp that passes the clouds on its way to a point.
float cloudLight(vec3 p){return weather.x>=1.?1.:textureLod(cloudShade,skyShadePlace(p.xz-skyShadeMove),0.).r;}
// Air and rain between the eye and a far point. The sea ends at the horizon, seven kilometres away.
vec3 haze(vec3 colour,vec3 p,vec3 eye){
  vec3 way=p-eye;
  float far=min(length(way),7500.);
  vec3 pass=exp(-far*vec3(1.35e-5,2.1e-5,4.0e-5));
  vec3 rim=skyAt(vec3(way.x,.012*length(way.xz),way.z)/length(way.xz),1.);
  return mix(rim,mix(rim,colour,pass),rainPass(far,vec2(way.x/max(1.,-way.z),-1.)));
}
`}
