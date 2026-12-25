// The volume of cover.js: its lowest corner, its size in metres and in cells.
export const low=[-12,-.3,-24],size=[24,5.4,25],cells=[112,28,116]
export const coverField={uniforms:{coverMap:{value:null}},glsl:`
uniform sampler3D coverMap;
// How much open water a place can see. xyz: mean direction of the open part, not normalized, w: share, 1 in the open.
vec4 cover(vec3 p){
  vec4 c=textureLod(coverMap,(p-vec3(${low.map(v=>v.toFixed(2))}))/vec3(${size.map(v=>v.toFixed(2))}),0.);
  return vec4(c.xyz*2.-1.,c.w);
}
`}
