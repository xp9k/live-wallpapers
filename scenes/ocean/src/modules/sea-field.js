import * as T from '../../../../build/libs/three/three.module.min.js'

// How the waves focus the light of the lamp. caustic(p): brightness of the beam at a point, mean 1,
// a little different for the three colours. causticSoft(p): the same without fine lines, for the shafts.
// The net is worked out by sea-caustics.js for the depth of the sand. Higher up the beams have not met yet.
export const seaField={uniforms:{causticMap:{value:null},causticSize:{value:new T.Vector4(.1,.02,.0012,6.4)}},glsl:`
uniform sampler2D causticMap;
uniform vec4 causticSize; // tiles per metre, metres of a texel, angle of a pixel, depth of the sand below the surface
// Where the beam that reaches p has passed the surface.
vec2 beamFoot(vec3 p){return p.xz+toLight.xz/toLight.y*(seaLevel-p.y);}
// The long swell shifts and stretches the net, so that it never repeats, and gathers or spreads the light.
vec3 causticPlace(vec3 p){
  vec2 q=beamFoot(p);
  float t=pulse.y,gain=.15*sin(.52*q.x+.31*q.y+.87*t)+.11*sin(.66*q.y-.37*q.x-1.03*t)+.09*sin(1.13*q.x-.42*q.y+.71*t);
  q+=vec2(.58*sin(.23*q.y+.11*t)+.31*sin(.41*q.y-.17*q.x+.19*t),.55*sin(.27*q.x-.13*t+1.)+.29*sin(.37*q.x+.21*q.y-.16*t));
  return vec3(q*causticSize.x,1.+min(pulse.z,1.4)*gain);
}
vec3 caustic(vec3 p){
  vec3 v=p-cameraPosition,q=causticPlace(p);
  float s=length(v),high=clamp(1.-(seaLevel-p.y)/causticSize.w,0.,1.);
  // Flat ground far away is seen at a narrow angle: a pixel covers more of it.
  float wide=s*causticSize.z/causticSize.y*inversesqrt(clamp(abs(v.y)/s,.06,1.));
  return textureLod(causticMap,q.xy,max(5.*high*(.4+.6*high),log2(max(wide,.01)))).rgb*q.z;
}
float causticSoft(vec3 p){
  vec3 q=causticPlace(p);
  float high=clamp(1.-(seaLevel-p.y)/causticSize.w,0.,1.);
  return max(0.,1.+2.1*(textureLod(causticMap,q.xy,2.8+2.2*high).g*q.z-1.));
}
`}
