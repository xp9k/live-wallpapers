// The sun or the moon seen through the hole of the vault. Depths are metres along the beam.
const float BEAM_RANGE=21.;   // as in light.js
uniform highp sampler2D bodyMap;
uniform highp sampler2D movingMap;
uniform mat4 bodyMatrix;    // world to 0..1 across the beam, z in metres from the lamp
uniform vec4 bodySpan;      // width and height of the map in metres, its texels in 1/px
uniform float bodyDisc;     // tangent of the diameter of the disc, haze around it included
uniform vec4 gap;           // stands in for the vault when it is not built: centre and radius x, 0 = off
uniform float gapDepth;
uniform vec3 body;          // direction to the light
uniform vec3 bodyLight;     // irradiance across the beam, exposed
float grainOf(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float openGap(vec3 at){
  if(gap.w<=0.)return 1.;
  vec2 q=(at+body*((gap.y-at.y)/max(body.y,.01))-gap.xyz).xz/vec2(gap.w,gapDepth);
  return smoothstep(1.03,.97,length(q));
}
// One look without a soft edge, for the air.
float beamThere(vec3 at){
  vec3 p=(bodyMatrix*vec4(at,1.)).xyz;
  if(any(greaterThan(abs(p.xy-.5),vec2(.5))))return 0.;
  return step(p.z,(BEAM_RANGE*textureLod(bodyMap,p.xy,0.).r)+.02)*step(p.z,(BEAM_RANGE*textureLod(movingMap,p.xy,0.).r)+.02)*openGap(at);
}
