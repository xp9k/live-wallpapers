precision highp float;
precision highp sampler2D;
// A small tank of shallow water over the ground of layout.js. Columns run to the right, rows out
// to sea; the cells are wider than long, because the waves come head on.
uniform sampler2D surfWater,surfGround,surfFoam,surfFlow; // depth, flow and collision head; ground; foam; drift
// Half the difference between the upper and the lower flow in xy, sand in the water, seconds since the front in this place broke.
uniform sampler2D surfUnder;
uniform vec4 surfPlace; // left and near edge, width and length, metres
uniform vec2 surfCell;
uniform vec3 surfTime;  // now, length of a step of the water and of the foam
uniform vec2 surfPhase; // turns of the patterns of the foam now and a step ago
uniform sampler2D noiseMap;
const float G=9.81;
const float FALL=.30; // seconds from the breaking of a crest until its lip strikes the water
ivec2 inside(ivec2 c){return clamp(c,ivec2(0),textureSize(surfGround,0)-1);}
vec4 waterAt(ivec2 c){return texelFetch(surfWater,inside(c),0);}
float groundAt(ivec2 c){return texelFetch(surfGround,inside(c),0).r;}
float clockAt(ivec2 c){return texelFetch(surfUnder,inside(c),0).w;}
vec2 speedOf(vec3 u){return u.x>.0015?u.yz/u.x:vec2(0.);}
float noise(vec2 q){
  vec2 f=fract(q);
  return textureLod(noiseMap,(floor(q)+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
